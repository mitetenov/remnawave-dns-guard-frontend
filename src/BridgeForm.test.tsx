// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {api} from './api';
import {BridgeForm} from './BridgeForm';
import type {BridgeHealth,Target} from './types';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

it('saves and disables diagnostics through their own endpoint',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');
 document.body.append(host);
 const root=createRoot(host);
 const bridge:BridgeHealth={agent_id:'nginx-1',server_ip:'8.8.8.8',server_port:8443,ingress_port:443,transport:'udp',observer_online:false,observer_healthy:false,ingress:[],upstream:null};
 const target={id:'t',ip:'1.1.1.1',bridge} as Target;
 const onSaved=vi.fn().mockResolvedValue(undefined);
 vi.mocked(api).mockResolvedValue({ok:true});
 try{
  await act(async()=>root.render(<BridgeForm target={target} onSaved={onSaved} onClose={()=>{}}/>));
  expect(host.querySelector('select')?.value).toBe('udp');
  const submit=()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  await act(async()=>{submit();});
  expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'PUT',body:JSON.stringify({agent_id:'nginx-1',server_ip:'8.8.8.8',server_port:8443,ingress_port:443,transport:'udp'})});
  await act(async()=>host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click());
  await act(async()=>{submit();});
  expect(api).toHaveBeenLastCalledWith('/targets/t/bridge',{method:'DELETE'});
  expect(onSaved).toHaveBeenCalledTimes(2);
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
