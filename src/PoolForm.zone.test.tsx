// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {PoolForm} from './App';
import {api} from './api';

vi.mock('./api',async original=>({...await original<typeof import('./api')>(),api:vi.fn()}));

it('submits the detected zone and DNS name, and respects an explicit parent zone',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const zones=[{id:'parent',name:'example.org'},{id:'child',name:'ru.example.org'}];
 vi.mocked(api).mockImplementation(async path=>(path==='/cloudflare/zones'?zones:{id:'pool'}) as never);
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 const saved=vi.fn(async()=>{});
 try{
  await act(async()=>root.render(<PoolForm onClose={()=>{}} onSaved={saved}/>));
  const host=container.querySelector<HTMLInputElement>('[name="hostname"]')!;
  const zone=container.querySelector<HTMLSelectElement>('[name="zone_id"]')!;
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(host,'VPN.RU.EXAMPLE.ORG');
   host.dispatchEvent(new Event('input',{bubbles:true}));
  });
  expect(zone.selectedOptions[0].textContent).toContain('ru.example.org');
  expect(container.querySelector('form')!.checkValidity()).toBe(true);
  async function submit(){
   await act(async()=>container.querySelector('form')!.requestSubmit());
   const create=vi.mocked(api).mock.calls.filter(([path])=>path==='/pools').at(-1)!;
   return JSON.parse(String(create[1]?.body));
  }
  expect(await submit()).toMatchObject({name:'vpn.ru.example.org',hostname:'vpn.ru.example.org',zone_id:'child',automation_enabled:false});
  await act(async()=>{zone.value='parent';zone.dispatchEvent(new Event('change',{bubbles:true}));});
  expect(await submit()).toMatchObject({zone_id:'parent'});
  expect(saved).toHaveBeenCalledTimes(2);
 }finally{
  await act(async()=>root.unmount());container.remove();vi.unstubAllGlobals();
 }
});
