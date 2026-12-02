import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {BridgePath} from './BridgePath';
import type {BridgeHealth,Pool,Target} from './types';

const checked_at='2026-12-02T09:00:00Z';
const bridge:BridgeHealth={
 agent_id:'edge',transport:'tcp',ingress_port:443,server_ip:'8.8.8.8',server_port:8443,observer_online:true,observer_healthy:true,
 ingress:[{agent_id:'ru-network',fresh:true,outcome:'success',checked_at,reason:'ok'}],
 upstream:{agent_id:'edge',fresh:true,outcome:'failure',checked_at,reason:'timeout'},
};
function render(target:Partial<Target>){
 return renderToStaticMarkup(<BridgePath target={{manual_enabled:true,ip:'1.1.1.1',...target} as Target} pool={{} as Pool} disabled={false} onConfigure={()=>{}}/>);
}
it('keeps tunnel reachability independent of segment and DNS status',()=>{
 const html=render({bridge,probe_fresh:true,failures:0,status:'excluded'});
 expect(html).toContain('ru-network');expect(html).toContain('Таймаут');
 expect(html.match(/>Доступен</g)).toHaveLength(2);
});
it('renders missing, offline and expired measurements without declaring an outage',()=>{
 expect(render({})).toContain('Не настроено');
 const html=render({bridge:{...bridge,observer_online:false,ingress:[{...bridge.ingress[0],fresh:false}]}});
 expect(html).toContain('Нет свежих данных');expect(html).toContain('Нет связи с агентом моста');expect(html).not.toContain('Таймаут');
});
