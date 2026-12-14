// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {api} from './api';
import {BridgeForm} from './BridgeForm';
import type {BridgeAgent,BridgeHealth,Node,Target} from './types';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

const agents:BridgeAgent[]=[
 {id:'nginx-1',address:'1.1.1.1',online:true,healthy:true,last_seen:'2026-12-14T00:00:00Z'},
 {id:'nginx-2',address:'2.2.2.2',online:false,healthy:false,last_seen:null},
];
const nodes:Node[]=[
 {uuid:'n1',name:'Frankfurt',address:'8.8.8.8',is_connected:true},
 {uuid:'n2',name:'Amsterdam',address:'9.9.9.9',is_connected:false},
 {uuid:'n3',name:'By name',address:'node.example.com',is_connected:true},
];

let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 host=document.createElement('div');
 document.body.append(host);
 root=createRoot(host);
 vi.mocked(api).mockReset();
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});

function serve(lists:{agents?:unknown;nodes?:unknown}){
 vi.mocked(api).mockImplementation(async(path:string)=>{
  if(path==='/bridge/agents')return lists.agents??agents;
  if(path==='/remnawave/nodes'){if(lists.nodes instanceof Error)throw lists.nodes;return lists.nodes??nodes;}
  return {ok:true};
 });
}
const select=(label:string)=>host.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
const submit=()=>act(async()=>{host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
const bridgeInput=()=>host.querySelector<HTMLInputElement>('input[placeholder="203.0.113.10"]')!;
async function type(input:HTMLInputElement,value:string){
 await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});
}
async function choose(label:string,value:string){
 await act(async()=>{const element=select(label);element.value=value;element.dispatchEvent(new Event('change',{bubbles:true}));});
}

it('saves and disables diagnostics through their own endpoint',async()=>{
 const bridge:BridgeHealth={agent_id:'nginx-1',server_ip:'8.8.8.8',server_port:8443,ingress_port:443,transport:'udp',observer_online:false,observer_healthy:false,ingress:[],upstream:null};
 const target={id:'t',ip:'1.1.1.1',bridge} as Target;
 const onSaved=vi.fn().mockResolvedValue(undefined);
 serve({});
 await act(async()=>root.render(<BridgeForm target={target} onSaved={onSaved} onClose={()=>{}}/>));
 expect(host.querySelector('select')?.value).toBe('udp');
 expect(select('Агент на мосту').value).toBe('nginx-1');
 expect(select('Конечный сервер').value).toBe('8.8.8.8');
 await submit();
 expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'PUT',body:JSON.stringify({agent_id:'nginx-1',bridge_ip:'1.1.1.1',server_ip:'8.8.8.8',server_port:8443,ingress_port:443,transport:'udp'})});
 await act(async()=>host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click());
 await submit();
 expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'DELETE'});
 expect(onSaved).toHaveBeenCalledTimes(2);
});

it('offers bridge agents with their machine IP and Remnawave nodes as upstreams',async()=>{
 const target={id:'t',ip:'1.1.1.1',bridge_defaults:{port:443,transport:'tcp'}} as Target;
 serve({});
 await act(async()=>root.render(<BridgeForm target={target} onSaved={async()=>{}} onClose={()=>{}}/>));
 const agentOptions=[...select('Агент на мосту').options].map(option=>option.text);
 expect(agentOptions).toContain('nginx-1 · 1.1.1.1 · в сети');
 expect(agentOptions).toContain('nginx-2 · 2.2.2.2 · не в сети');
 // The agent on the target's own machine is suggested for a new diagnostic.
 expect(select('Агент на мосту').value).toBe('nginx-1');
 expect(host.textContent).toContain('IP машины агента: 1.1.1.1');
 expect(bridgeInput().value).toBe('1.1.1.1');
 // Picking a bridge agent moves the probed bridge address to its machine.
 await choose('Агент на мосту','nginx-2');
 expect(bridgeInput().value).toBe('2.2.2.2');
 expect(host.textContent).not.toContain('не совпадает');
 await type(bridgeInput(),'5.175.179.128');
 expect(host.textContent).toContain('IP машины агента: 2.2.2.2 · не совпадает с IP моста 5.175.179.128');
 const nodeOptions=[...select('Конечный сервер').options].map(option=>option.text);
 expect(nodeOptions).toEqual(['Выберите узел Remnawave','Frankfurt · 8.8.8.8','Amsterdam · 9.9.9.9 · не подключён','Другой IPv4 вручную…']);
 await choose('Конечный сервер','9.9.9.9');
 await submit();
 expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'PUT',body:JSON.stringify({agent_id:'nginx-2',bridge_ip:'5.175.179.128',server_ip:'9.9.9.9',server_port:443,ingress_port:443,transport:'tcp'})});
});

it('falls back to manual entry for unknown values and unavailable lists',async()=>{
 const bridge:BridgeHealth={agent_id:'legacy',server_ip:'7.7.7.7',server_port:443,ingress_port:443,transport:'tcp',observer_online:false,observer_healthy:false,ingress:[],upstream:null};
 const target={id:'t',ip:'1.1.1.1',bridge} as Target;
 serve({nodes:new Error('Remnawave недоступен')});
 await act(async()=>root.render(<BridgeForm target={target} onSaved={async()=>{}} onClose={()=>{}}/>));
 expect(select('Агент на мосту').value).toBe('__manual__');
 expect(select('Конечный сервер').value).toBe('__manual__');
 expect(host.querySelector<HTMLInputElement>('input[placeholder="bridge-msk-01"]')?.value).toBe('legacy');
 expect(host.textContent).toContain('Узлы Remnawave загрузить не удалось: Remnawave недоступен');
 await choose('Агент на мосту','nginx-1');
 expect(host.querySelector('input[placeholder="bridge-msk-01"]')).toBeNull();
 await submit();
 expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'PUT',body:JSON.stringify({agent_id:'nginx-1',bridge_ip:'1.1.1.1',server_ip:'7.7.7.7',server_port:443,ingress_port:443,transport:'tcp'})});
});

it('keeps the saved bridge address when the target is the node behind it',async()=>{
 const bridge:BridgeHealth={agent_id:'5.175.179.128',bridge_ip:'5.175.179.128',server_ip:'94.249.179.199',server_port:443,ingress_port:443,transport:'udp',observer_online:true,observer_healthy:true,ingress:[],upstream:null};
 const target={id:'t',ip:'94.249.179.199',bridge} as Target;
 serve({agents:[{id:'5.175.179.128',address:'5.175.179.128',online:true,healthy:true,last_seen:null}]});
 await act(async()=>root.render(<BridgeForm target={target} onSaved={async()=>{}} onClose={()=>{}}/>));
 expect(bridgeInput().value).toBe('5.175.179.128');
 expect(host.textContent).toContain('Порт входа NGINX на мосту');
 expect(host.textContent).not.toContain('не совпадает');
 await type(bridgeInput(),'10.0.0.1');
 await submit();
 expect(host.textContent).toContain('Укажите публичный IPv4 моста.');
 expect(api).not.toHaveBeenCalledWith('/targets/t/bridge',expect.anything());
});
