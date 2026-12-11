// @vitest-environment jsdom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {api,json} from './api';
import {ManagedServerForm} from './ManagedServerForm';
import {SSHKeysSettings} from './SSHKeys';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

const mac={id:'mac',name:'mac',key:'ssh-ed25519 AAAAmac me@laptop',fingerprint:'SHA256:mac'};
const work={id:'work',name:'work',key:'ssh-ed25519 AAAAwork',fingerprint:'SHA256:work'};
const hostKey={key:'ssh-ed25519 host-key',fingerprint:'SHA256:host'};
let container:HTMLDivElement,root:Root;

beforeEach(()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 container=document.createElement('div');
 document.body.append(container);
 root=createRoot(container);
});
afterEach(()=>{
 act(()=>root.unmount());
 container.remove();
 vi.mocked(api).mockReset();
});

const button=(text:string)=>[...container.querySelectorAll('button')].find(button=>button.textContent?.trim()===text);
const click=async(text:string)=>{
 const control=button(text);
 expect(control).toBeDefined();
 await act(async()=>control!.click());
};
const fill=async(selector:string,value:string)=>{
 const field=container.querySelector<HTMLInputElement|HTMLTextAreaElement>(selector)!;
 const prototype=field instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
 await act(async()=>{
  Object.getOwnPropertyDescriptor(prototype,'value')!.set!.call(field,value);
  field.dispatchEvent(new Event('input',{bubbles:true}));
 });
};

async function fillServer(keys:typeof mac[]){
 vi.mocked(api).mockImplementation(async path=>{
  if(path==='/settings/ssh-keys')return keys as never;
  if(path==='/servers/host-key')return hostKey as never;
  if(path==='/servers')return {id:'added'} as never;
  throw new Error(`Unexpected request ${path}`);
 });
 const onAdded=vi.fn();
 await act(async()=>root.render(<ManagedServerForm onAdded={onAdded} onClose={()=>{}} onAuthError={String}/>));
 await fill('input[name="address"]','host.example');
 await fill('input[name="password"]','secret');
 return onAdded;
}
const keyBox=(id:string)=>container.querySelector<HTMLInputElement>(`input[name="ssh_key_ids"][value="${id}"]`)!;
const server={address:'host.example',username:'root',password:'secret',host_key:hostKey.key};

it('installs every saved SSH key by default',async()=>{
 const onAdded=await fillServer([mac,work]);
 expect(container.textContent).toContain('Добавить SSH-ключи');
 expect(keyBox('mac').checked).toBe(true);
 expect(keyBox('work').checked).toBe(true);
 await click('Проверить SSH-ключ хоста');
 expect(container.textContent).toContain('будут добавлены SSH-ключи: mac, work');
 await click('Подтвердить и добавить');
 expect(api).toHaveBeenCalledWith('/servers',json('POST',{...server,ssh_key_ids:['mac','work']}));
 expect(onAdded).toHaveBeenCalled();
});

it('skips the SSH keys whose boxes are cleared',async()=>{
 await fillServer([mac,work]);
 await act(async()=>keyBox('work').click());
 await click('Проверить SSH-ключ хоста');
 await click('Назад');
 expect(keyBox('work').checked).toBe(false);
 await click('Проверить SSH-ключ хоста');
 await click('Подтвердить и добавить');
 expect(api).toHaveBeenCalledWith('/servers',json('POST',{...server,ssh_key_ids:['mac']}));
});

it('sends no keys when every box is cleared or none are saved',async()=>{
 await fillServer([mac]);
 await act(async()=>keyBox('mac').click());
 await click('Проверить SSH-ключ хоста');
 expect(container.textContent).not.toContain('будут добавлены');
 await click('Подтвердить и добавить');
 expect(api).toHaveBeenCalledWith('/servers',json('POST',server));
 act(()=>root.unmount());
 root=createRoot(container);
 vi.mocked(api).mockClear();
 await fillServer([]);
 expect(container.textContent).not.toContain('Добавить SSH-ключи');
});

it('adds and removes named SSH keys in the settings',async()=>{
 let saved=[work];
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/settings/ssh-keys'&&options?.method==='POST')return mac as never;
  if(path==='/settings/ssh-keys')return saved as never;
  if(path==='/settings/ssh-keys/work'){saved=[];return {ok:true} as never;}
  throw new Error(`Unexpected request ${path}`);
 });
 await act(async()=>root.render(<SSHKeysSettings onAuthError={String}/>));
 expect(container.textContent).toContain('work');
 await fill('input[name="ssh_key_name"]',' mac ');
 await fill('textarea[name="ssh_key"]',`  ${mac.key}\n`);
 await click('Добавить ключ');
 expect(api).toHaveBeenCalledWith('/settings/ssh-keys',json('POST',{name:'mac',key:mac.key}));
 expect(container.textContent).toContain('SHA256:mac · me@laptop');
 expect([...container.querySelectorAll('.ssh-key-list strong')].map(item=>item.textContent)).toEqual(['mac','work']);
 const removeWork=()=>container.querySelectorAll<HTMLButtonElement>('.ssh-key-list button')[1];
 await act(async()=>removeWork().click());
 expect(vi.mocked(api).mock.calls.some(([path])=>path==='/settings/ssh-keys/work')).toBe(false);
 await click('Подтвердить удаление');
 expect(api).toHaveBeenCalledWith('/settings/ssh-keys/work',json('DELETE'));
 expect([...container.querySelectorAll('.ssh-key-list strong')].map(item=>item.textContent)).toEqual(['mac']);
});
