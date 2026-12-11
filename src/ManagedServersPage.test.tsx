// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {api,json} from './api';
import {ManagedServersPage,useManagedServers} from './ManagedServersPage';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

it('adds a server, runs a playbook with a template and offers current Ansible roles',async()=>{
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const server={id:'added',host:'host.example',port:2222,username:'deploy',role:null,run_status:null};
 const knownKey={key:'ssh-ed25519 host-key',fingerprint:'SHA256:host-fingerprint'};
 const running={...server,role:'role_added_to_image',run_status:'running'};
 const playbookRun={...server,role:null,playbook:'ssl_nodes.yml',inventory_group:'nodes_wl',template_name:'Финляндия',run_status:'complete'};
 const templates=[{id:'fi',name:'Финляндия',variables:'nginx_node_domain: fi.example.com\nstack_node_secret_key: secret\n',created_at:'',updated_at:''}];
 const reinstalledKey={key:'ssh-ed25519 reinstalled-key',fingerprint:'SHA256:reinstalled-fingerprint'};
 let runs=0,scans=0;
 const formatError=(error:unknown)=>String(error);
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/servers/host-key')return (scans++===0?knownKey:reinstalledKey) as never;
  if(path==='/servers/added/host-key')return server as never;
  if(path==='/servers/roles')return ['docker','role_added_to_image'] as never;
  if(path==='/servers/playbooks')return [{name:'nodes.yml',groups:['nodes']},{name:'ssl_nodes.yml',groups:['nodes','nodes_wl']}] as never;
  if(path==='/ansible/templates')return templates as never;
  if(path==='/servers/added/ansible')return (runs++===0?playbookRun:running) as never;
  if(path==='/servers/added/log')return {run_status:'complete',log:'TASK [common : Base packages] ***\nok: [dns-guard-server]\n'} as never;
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
  await click('Сбросить ключ хоста');
  expect(vi.mocked(api).mock.calls.filter(([path])=>path==='/servers/host-key')).toHaveLength(1);
  await click('Получить новый отпечаток');
  expect(container.textContent).toContain(reinstalledKey.fingerprint);
  expect(vi.mocked(api).mock.calls.filter(([path])=>path==='/servers/host-key').at(-1)).toEqual(['/servers/host-key',json('POST',{address:'host.example:2222'})]);
  expect(vi.mocked(api).mock.calls.some(([path])=>path==='/servers/added/host-key')).toBe(false);
  await click('Подтвердить и сохранить');
  expect(api).toHaveBeenCalledWith('/servers/added/host-key',json('PUT',{host_key:reinstalledKey.key}));
  expect(container.textContent).not.toContain(reinstalledKey.fingerprint);
  const choose=async(name:string,value:string)=>{
   const select=container.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
   await act(async()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));});
  };
  const options=(name:string)=>[...container.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!.options].map(option=>option.value);
  const type=async(value:string)=>{
   const vars=container.querySelector('textarea[name="variables"]')!;
   await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(vars,value);
    vars.dispatchEvent(new Event('input',{bubbles:true}));
   });
  };
  await click('Запустить Ansible');
  expect(options('playbook')).toEqual(['','nodes.yml','ssl_nodes.yml']);
  expect(options('template')).toEqual(['','fi']);
  await choose('playbook','nodes.yml');
  expect(container.querySelector('select[name="group"]')).toBeNull();
  expect(container.textContent).toContain('Группа inventory: nodes');
  await choose('playbook','ssl_nodes.yml');
  expect(options('group')).toEqual(['','nodes','nodes_wl']);
  expect(button('Запустить плейбук')?.disabled).toBe(true);
  await choose('group','nodes_wl');
  await choose('template','fi');
  await type('nodes_warp_native: false');
  await click('Запустить плейбук');
  expect(api).toHaveBeenCalledWith('/servers/added/ansible',json('POST',{playbook:'ssl_nodes.yml',group:'nodes_wl',template_id:'fi',variables:'nodes_warp_native: false'}));
  expect(container.textContent).toContain('ssl_nodes.yml → nodes_wl · шаблон «Финляндия» · Выполнена');
  expect(container.textContent).toContain('nginx_node_domain, stack_node_secret_key');
  expect(container.textContent).not.toContain('fi.example.com');
  expect(container.querySelector('.managed-log')?.textContent).toContain('TASK [common : Base packages]');
  await click('Закрыть');
  expect(container.querySelector('.managed-log')).toBeNull();
  await click('Журнал');
  expect(container.querySelector('.managed-log')?.textContent).toContain('ok: [dns-guard-server]');
  await click('Закрыть');
  await click('Запустить Ansible');
  await click('Отдельная роль');
  expect(options('role')).toEqual(['','docker','role_added_to_image']);
  await choose('role','role_added_to_image');
  await type('setup_enabled: true');
  await click('Запустить роль');
  expect(api).toHaveBeenCalledWith('/servers/added/ansible',json('POST',{role:'role_added_to_image',variables:'setup_enabled: true'}));
  expect(container.textContent).toContain('role_added_to_image · Выполняется');
  expect(button('Запустить Ansible')?.disabled).toBe(true);
  expect(button('Сбросить ключ хоста')?.disabled).toBe(true);
  expect(button('Удалить')?.disabled).toBe(true);
 }finally{
  await act(async()=>root.unmount());
  container.remove();
  vi.unstubAllGlobals();
 }
});

it('deletes a server after confirmation and keeps it when the backend refuses',async()=>{
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const servers=[{id:'first',host:'first.example',port:22,username:'root',role:null,run_status:'complete',playbook:'nodes.yml'},{id:'second',host:'2001:db8::1',port:2222,username:'deploy',role:null,run_status:null}];
 let refuse=true;
 const formatError=(error:unknown)=>error instanceof Error?error.message:String(error);
 vi.mocked(api).mockReset();
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/servers')return servers as never;
  if(path==='/servers/first'&&options?.method==='DELETE'){
   if(refuse){refuse=false;throw new Error('на этом сервере выполняется Ansible');}
   return {ok:true} as never;
  }
  throw new Error(`Unexpected request ${path}`);
 });
 const TestPage=()=> <ManagedServersPage {...useManagedServers(true,formatError)} onAuthError={formatError}/>;
 const buttons=(text:string)=>[...container.querySelectorAll('button')].filter(button=>button.textContent?.trim()===text);
 const click=async(control:HTMLButtonElement|undefined)=>{
  expect(control).toBeDefined();
  await act(async()=>control!.click());
 };
 try{
  await act(async()=>root.render(<TestPage/>));
  expect(buttons('Удалить')).toHaveLength(2);
  await click(buttons('Удалить')[0]);
  expect(container.textContent).toContain('Удалить сервер?');
  expect(container.textContent).toContain('root@first.example');
  expect(container.textContent).toContain('known_hosts');
  expect(vi.mocked(api).mock.calls.some(([,options])=>options?.method==='DELETE')).toBe(false);
  await click(buttons('Удалить сервер')[0]);
  expect(api).toHaveBeenCalledWith('/servers/first',json('DELETE'));
  expect(container.textContent).toContain('на этом сервере выполняется Ansible');
  expect(container.textContent).toContain('first.example');
  await click(buttons('Удалить сервер')[0]);
  expect(container.textContent).not.toContain('Удалить сервер?');
  expect(container.textContent).not.toContain('first.example');
  expect(container.textContent).toContain('[2001:db8::1]:2222');
 }finally{
  await act(async()=>root.unmount());
  container.remove();
  vi.unstubAllGlobals();
 }
});
