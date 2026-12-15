"""Check the built nginx UI and its API proxy against a local HTTP fixture."""
import re
import shlex
import subprocess
import sys
import time
import urllib.request
import uuid


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


def main(image):
    assert docker("image", "inspect", image, "--format", "{{.Architecture}}") == "amd64"
    suffix = uuid.uuid4().hex[:12]
    network, upstream, replacement, placeholder, frontend = (
        "guard-smoke-" + suffix + kind for kind in ("-net", "-upstream", "-upstream2", "-placeholder", "-ui"))

    def run_upstream(name, label):
        fixture = '''events {}\nhttp { server { listen 8000; location /api/health {
            default_type application/json; return 200 '{"upstream":"%s"}';
        } } }\n''' % label
        docker("run", "--platform", "linux/amd64", "-d", "--name", name, "--network", network,
               "--network-alias", "backend", "--entrypoint", "sh", image, "-c",
               "printf %s " + shlex.quote(fixture) + " > /tmp/fixture.conf && exec nginx -c /tmp/fixture.conf -g 'daemon off;'")
        return docker("inspect", name, "--format", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}")

    try:
        docker("network", "create", network)
        first_ip = run_upstream(upstream, "fixture")
        docker("run", "--platform", "linux/amd64", "-d", "--name", frontend, "--network", network, "-p", "127.0.0.1::80", image)
        port = docker("port", frontend, "80/tcp").rsplit(":", 1)[1]
        base = "http://127.0.0.1:" + port

        def get(path):
            with urllib.request.urlopen(base + path, timeout=3) as response:
                return response.read(), response.headers

        deadline = time.monotonic() + 45
        while True:
            try:
                html, headers = get("/")
                proxy, proxy_headers = get("/api/health")
                break
            except OSError:
                if time.monotonic() >= deadline:
                    raise RuntimeError("Frontend did not become healthy")
                time.sleep(0.5)
        assert b'<div id="root">' in html
        assert headers["X-Content-Type-Options"] == "nosniff"
        assert headers["X-Frame-Options"] == "DENY"
        assert "default-src 'self'" in headers["Content-Security-Policy"]
        asset = re.search(rb'src="(/assets/[^" ]+\.js)"', html)
        assert asset, "Missing built JavaScript asset"
        body, asset_headers = get(asset.group(1).decode())
        assert len(body) > 1000
        assert "immutable" in ", ".join(asset_headers.get_all("Cache-Control", []))
        assert asset_headers["X-Content-Type-Options"] == "nosniff"
        request = urllib.request.Request(base + asset.group(1).decode(), headers={"Accept-Encoding": "gzip"})
        with urllib.request.urlopen(request, timeout=3) as response:
            compressed = response.read()
            assert response.headers["Content-Encoding"] == "gzip", "JavaScript is served uncompressed"
            assert "Accept-Encoding" in response.headers.get("Vary", "")
        assert len(compressed) < len(body) / 2
        fallback, _ = get("/client-side-route")
        assert fallback == html
        assert proxy == b'{"upstream":"fixture"}'
        assert proxy_headers["Cache-Control"] == "no-store"
        assert proxy_headers["X-Frame-Options"] == "DENY"

        # A recreated backend gets another IP; nginx must follow Docker DNS without a restart.
        docker("rm", "-f", upstream)
        docker("run", "--platform", "linux/amd64", "-d", "--name", placeholder, "--network", network,
               "--entrypoint", "sleep", image, "300")
        assert run_upstream(replacement, "replacement") != first_ip
        deadline = time.monotonic() + 30
        while True:
            try:
                if get("/api/health")[0] == b'{"upstream":"replacement"}':
                    break
            except OSError:
                pass
            if time.monotonic() >= deadline:
                raise RuntimeError("API proxy did not follow the recreated backend")
            time.sleep(0.5)
        print("Frontend image: HTML, assets, gzip, SPA fallback, security headers, API proxy "
              "and backend re-resolution passed")
    except Exception:
        subprocess.run(["docker", "logs", frontend], check=False)
        for name in (upstream, replacement):
            subprocess.run(["docker", "logs", name], check=False)
        raise
    finally:
        for name in (frontend, upstream, replacement, placeholder):
            subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL, check=False)
        subprocess.run(["docker", "network", "rm", network], stdout=subprocess.DEVNULL, check=False)


if __name__ == "__main__":
    main(sys.argv[1])
