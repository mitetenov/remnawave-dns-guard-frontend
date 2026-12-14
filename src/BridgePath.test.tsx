import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {BridgePath} from './BridgePath';
import type {BridgeHealth,Pool,Target} from './types';

const checked_at='2026-12-02T09:00:00Z';
const check={agent_id:'ru-network',fresh:true,outcome:'success',checked_at,reason:'ok'} as const;
const bridge:BridgeHealth={
 agent_id:'edge',transport:'tcp',ingress_port:443,server_ip:'8.8.8.8',server_port:8443,observer_online:true,observer_healthy:true,
 ingress:[check], direct_node:[{...check,outcome:'failure',reason:'connection_refused'}],
 upstream:{...check,agent_id:'edge',outcome:'failure',reason:'timeout'},
};
function render(target:Partial<Target>){
 return renderToStaticMarkup(<BridgePath target={{manual_enabled:true,ip:'1.1.1.1',...target} as Target} pool={{} as Pool} disabled={false} onConfigure={()=>{}}/>);
}
it('distinguishes the three links and the tunnel result',()=>{
 const html=render({bridge,probe_fresh:true,failures:0,status:'excluded'});
 expect(html).toContain('Чекер → мост · Есть связь');
 expect(html).toContain('Мост → нода · Нет связи · Таймаут');
 expect(html).toContain('Чекер → нода напрямую · Нет связи · Соединение отклонено');
 expect(html).toContain('Сквозная проверка через мост');expect(html).toContain('>Доступен<');
});
it('matches direct observations by checker id and supports the older API',()=>{
 const other={...check,agent_id:'other'};
 const html=render({bridge:{...bridge,ingress:[check,other],direct_node:[other]}});
 expect(html).toContain('Сеть чекера');expect(html).toContain('Чекер → нода напрямую · Нет данных');
 expect(render({bridge:{...bridge,direct_node:undefined}})).toContain('connection-line direct_node unknown');
});
it('keeps offline, paused, stale and unsupported connections neutral',()=>{
 expect(render({})).toContain('Диагностика моста не настроена');
 const html=render({bridge:{...bridge,observer_online:false,ingress:[{...check,fresh:false}],direct_node:[{...check,fresh:false,reason:'agent_update_required'}]}});
 expect(html).toContain('Нет свежих данных');expect(html).toContain('Нет связи с агентом моста');expect(html).toContain('Нужен чекер 1.10+');
 expect(html.match(/connection-line \w+ unknown/g)).toHaveLength(3);
 expect(render({bridge,manual_enabled:false}).match(/connection-line \w+ unknown/g)).toHaveLength(3);
});
it('shows the bridge address apart from the target IP',()=>{
 const html=render({ip:'94.249.179.199',bridge:{...bridge,bridge_ip:'5.175.179.128',server_ip:'94.249.179.199'}});
 expect(html).toMatch(/<strong>Мост<\/strong><small>5\.175\.179\.128/);
 // Older backends do not send bridge_ip and probe the target's IP.
 expect(render({bridge})).toMatch(/<strong>Мост<\/strong><small>1\.1\.1\.1/);
});
