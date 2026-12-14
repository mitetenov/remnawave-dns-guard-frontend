export interface CheckerProxy {url?:string;draft_test_supported?:boolean;configured:boolean;supported:boolean;endpoint:string;healthy:boolean;checked_at:string|null;latency_ms:number|null;exit_ip:string|null;test:{id:string;status:'pending'|'passed'|'failed'|'timeout';draft?:boolean;endpoint?:string;latency_ms?:number|null;exit_ip?:string|null;checked_at?:string|null}|null}
export interface CheckerRoutes {direct:boolean;socks5:boolean;revision:number;supported:boolean}
export interface Checker {id:string;version:string;last_seen:string;healthy:boolean;status:'online'|'control_unhealthy'|'proxy_unhealthy'|'offline'|'paused';proxy?:CheckerProxy;routes?:CheckerRoutes;direct_healthy?:boolean}
export interface RouteResult {outcome:'success'|'failure'|'skipped';latency_ms?:number;error?:string}
export interface TargetCheck {agent_id:string;fresh:boolean;failures:number;successes:number;last_checked_at:string|null;last_latency_ms:number|null;last_error:string|null;outcome:boolean|null;routes?:{direct?:RouteResult;socks5?:RouteResult}}
export interface Pool {id:string;name:string;hostname:string;zone_id:string;ttl:number;interval_seconds:number;failure_threshold:number;recovery_threshold:number;automation_enabled:boolean;disable_host_when_all_down:boolean;remnawave_host_disabled:boolean|null;remnawave_error:string|null;profile_configured:boolean;created_at:string;dns_checked_at:string|null;dns_error:string|null;dns_drift_count:number;target_summary?:{active:number;total:number;status:TargetStatus}}
export type PoolInput = Pick<Pool,'name'|'hostname'|'zone_id'|'ttl'|'interval_seconds'|'failure_threshold'|'recovery_threshold'|'automation_enabled'|'disable_host_when_all_down'>;
export type TargetStatus = 'unknown'|'healthy'|'suspect'|'excluded'|'recovering'|'disabled'|'protected'|'stale';
export interface BridgeConfig {
 agent_id:string; server_ip:string; server_port:number; ingress_port:number; transport:'tcp'|'udp';
 // Public IPv4 of the bridge whose ingress the checkers probe. Older backends omit it and probe the target's IP.
 bridge_ip?:string;
}
export interface BridgeAgent {
 id:string; address:string|null; online:boolean; healthy:boolean; last_seen:string|null;
}
export interface BridgeObservation {
 agent_id:string; outcome:'success'|'failure'|'unknown'|null; reason:string|null; checked_at:string|null; fresh:boolean;
}
export interface BridgeHealth extends BridgeConfig {
 observer_online:boolean; observer_healthy:boolean; ingress:BridgeObservation[]; direct_node?:BridgeObservation[]; upstream:BridgeObservation|null;
}
export interface Target {bridge?:BridgeHealth;bridge_defaults?:{port:number;transport:'tcp'|'udp'};id:string;pool_id:string;name:string;ip:string;remnawave_uuid:string|null;manual_enabled:boolean;status:TargetStatus;dns_present:boolean;dns_uncertain:boolean;dns_pending_action:string|null;dns_error:string|null;dns_checked_at:string|null;dns_drift:boolean;probe_fresh:boolean;last_status:TargetStatus;failures:number;successes:number;last_checked_at:string|null;last_latency_ms:number|null;last_error:string|null;checks?:TargetCheck[];checkers_active?:number;checkers_checked?:number}
export interface Overview {agents?:Checker[];agents_total?:number;agents_healthy?:number;pools:number;targets:number;healthy:number;excluded:number;agent_last_seen:string|null;agent_healthy:boolean;cloudflare_configured:boolean;remnawave_configured:boolean}
export interface Settings {agents?:Checker[];agents_total?:number;agents_healthy?:number;cloudflare_configured:boolean;remnawave_configured:boolean;remnawave_url:string;agent_last_seen:string|null;agent_healthy:boolean}
export interface GuardEvent {id:string;created_at:string;level:'info'|'warning'|'error';type:'check'|'dns'|'manual'|'system';message:string;pool_id:string|null;target_id:string|null}
export interface Zone {id:string;name:string}
export interface Node {uuid:string;name:string;address:string;is_connected:boolean;config_profile_uuid?:string}
export interface Host {uuid:string;remark:string;address:string;port:number;node_uuids:string[];is_disabled?:boolean|null}
export type HysteriaCongestion = 'bbr'|'reno'|'brutal';
export interface VlessFragment {packets:'tlshello';length:string;delay:string}
export interface ProbeProfile {protocol?:'vless'|'hysteria2';password?:string;obfs?:''|'salamander';obfs_password?:string;pin_sha256?:string;hysteria_congestion?:HysteriaCongestion;port:number;uuid:string;transport:'tcp'|'xhttp'|'udp';security:'reality'|'tls';server_name:string;public_key:string;short_id:string;flow:string;fingerprint:string;path:string;host:string;xhttp_mode:string;xhttp_extra?:Record<string,unknown>;alpn?:string[];vless_fragment?:VlessFragment}
