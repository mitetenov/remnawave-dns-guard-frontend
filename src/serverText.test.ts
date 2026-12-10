import {expect,it} from 'vitest';
import {probeReason,serverText} from './serverText';

it('translates journal events, including composed messages',()=>{
 expect(serverText('Agent ru-msk-1: control connectivity healthy')).toBe('Агент ru-msk-1: контрольная связь в норме');
 expect(serverText('Agent ru-msk-1: Probe failed: tunnel_unreachable')).toBe('Агент ru-msk-1: проверка не прошла: туннель не пропускает трафик');
 expect(serverText('Checker ru-spb: proxy settings updated')).toBe('Агент ru-spb: настройки прокси обновлены');
 expect(serverText('DNS change pending: Cloudflare rate limit reached (HTTP 429); the operation will be retried')).toBe('Изменение DNS ожидает подтверждения: Превышен лимит запросов Cloudflare (HTTP 429), операция будет повторена');
 expect(serverText('External DNS change detected; actual A record absent')).toBe('Обнаружено внешнее изменение DNS: A-запись удалена');
 expect(serverText('Pool removed: Finland (vpn.example.com); Cloudflare DNS records retained')).toBe('Пул удалён: Finland (vpn.example.com). Записи в Cloudflare сохранены');
 expect(serverText('Integration disconnected: cloudflare')).toBe('Интеграция отключена: Cloudflare');
});

it('translates API errors and keeps Russian guidance appended by the backend',()=>{
 expect(serverText('Configure Cloudflare first')).toBe('Сначала подключите Cloudflare в настройках');
 expect(serverText('Cloudflare rejected the API token (HTTP 403, code 10000); verify Zone:Read and DNS:Edit permissions for this zone')).toBe('Cloudflare отклонил API-токен (HTTP 403, код 10000). Проверьте права Zone:Read и DNS:Edit для этой зоны.');
 expect(serverText('Cloudflare API unavailable: connection failed or timed out. Операция сохранена; DNS ожидает подтверждения.')).toBe('Cloudflare недоступен: нет соединения или истекло время ожидания. Операция сохранена; DNS ожидает подтверждения.');
});

it('leaves unknown and already Russian text unchanged',()=>{
 expect(serverText('Something new from a future backend')).toBe('Something new from a future backend');
 expect(serverText('Telegram отклонил токен бота. Проверьте токен.')).toBe('Telegram отклонил токен бота. Проверьте токен.');
 expect(probeReason('probe_timeout')).toBe('истекло время проверки');
 expect(probeReason('future_reason')).toBe('future_reason');
});
