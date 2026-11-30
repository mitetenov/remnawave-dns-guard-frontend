// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {api,json} from './api';
import {ManagedServersPage,useManagedServers} from './ManagedServersPage';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

it('adds a server after fingerprint confirmation and offers current Ansible roles',async()=>{
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const server={id:'added',host:'host.example',port:2222,username:'deploy',role:null,run_status:null};
 const knownKey={key:'ssh-ed25519 host-key',fingerprint:'SHA256:host-fingerprint'};
 const running={...server,role:'role_added_to_image',run_status:'running'};
 const formatError=(error:unknown)=>String(error);
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/servers/host-key')return knownKey as never;
  if(path==='/servers/roles')return ['docker','role_added_to_image'] as never;
  if(path==='/servers/added/ansible')return running as never;
  if(path==='/servers')return (options?.method==='POST'?server:[]) as never;
  throw new Error(`Unexpected request ${path}`);
 });
 const TestPage=()=> <ManagedServersPage {...useManagedServers(true,formatError)} onAuthError={formatError}/>;
 const button=(text:string)=>[...container.querySelectorAll('button')].find(button=>button.textContent?.trim()===text);
 const click=async(text:string)=>{
  const control=button(text);
  expect(control).toBeDefined();
  await act(async()=>control!.click());
 };
 const input=(name:string)=>container.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
 const fill=async(name:string,value:string)=>{
  const field=input(name);
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,value);
   field.dispatchEvent(new Event('input',{bubbles:true}));
  });
 };

 try{
  await act(async()=>root.render(<TestPage/>));
  await click('Добавить сервер');
  expect(input('username').value).toBe('root');
  await fill('address','host.example:2222');
  await fill('username','deploy');
  await fill('password','temporary password');
  await click('Проверить SSH-ключ хоста');
  expect(container.textContent).toContain(knownKey.fingerprint);
  expect(api).toHaveBeenCalledWith('/servers/host-key',json('POST',{address:'host.example:2222'}));
  expect(vi.mocked(api).mock.calls.some(([path,options])=>path==='/servers'&&options?.method==='POST')).toBe(false);
  await click('Подтвердить и добавить');
  expect(api).toHaveBeenCalledWith('/servers',json('POST',{address:'host.example:2222',username:'deploy',password:'temporary password',host_key:knownKey.key}));
  expect(container.textContent).toContain('deploy · SSH по ключу');
  await click('Запустить Ansible');
  const select=container.querySelector('select')!;
  expect([...select.options].map(option=>option.value)).toEqual(['','docker','role_added_to_image']);
  await act(async()=>{select.value='role_added_to_image';select.dispatchEvent(new Event('change',{bubbles:true}));});
  const vars=container.querySelector('textarea[name="variables"]')!;
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(vars,'setup_enabled: true');
   vars.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await click('Запустить роль');
  expect(api).toHaveBeenCalledWith('/servers/added/ansible',json('POST',{role:'role_added_to_image',variables:'setup_enabled: true'}));
  expect(container.textContent).toContain('role_added_to_image · Выполняется');
  expect(button('Запустить Ansible')?.disabled).toBe(true);
 }finally{
  await act(async()=>root.unmount());
  container.remove();
  vi.unstubAllGlobals();
 }
});
