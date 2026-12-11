// @vitest-environment jsdom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {api,json} from './api';
import {ManagedServerForm} from './ManagedServerForm';
import {ExtraSSHKeyForm} from './AnsibleSettings';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

const laptopKey={key:'ssh-ed25519 AAAAlaptop me@laptop',fingerprint:'SHA256:laptop'};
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

async function confirmServer(extraKey:typeof laptopKey|null){
 vi.mocked(api).mockImplementation(async path=>{
  if(path==='/settings/ansible')return {extra_ssh_public_key:extraKey} as never;
  if(path==='/servers/host-key')return hostKey as never;
  if(path==='/servers')return {id:'added'} as never;
  throw new Error(`Unexpected request ${path}`);
 });
 const onAdded=vi.fn();
 await act(async()=>root.render(<ManagedServerForm onAdded={onAdded} onClose={()=>{}} onAuthError={String}/>));
 await fill('input[name="address"]','host.example');
 await fill('input[name="password"]','secret');
 await click('Проверить SSH-ключ хоста');
 return onAdded;
}

it('installs the saved personal key next to the DNS Guard key by default',async()=>{
 const onAdded=await confirmServer(laptopKey);
 const checkbox=container.querySelector<HTMLInputElement>('input[name="install_extra_key"]')!;
 expect(checkbox.checked).toBe(true);
 expect(container.textContent).toContain('me@laptop');
 await click('Подтвердить и добавить');
 expect(api).toHaveBeenCalledWith('/servers',json('POST',{address:'host.example',username:'root',password:'secret',host_key:hostKey.key,install_extra_key:true}));
 expect(onAdded).toHaveBeenCalled();
});

it('skips the personal key when the box is cleared',async()=>{
 await confirmServer(laptopKey);
 await act(async()=>container.querySelector<HTMLInputElement>('input[name="install_extra_key"]')!.click());
 await click('Подтвердить и добавить');
 expect(api).toHaveBeenCalledWith('/servers',json('POST',{address:'host.example',username:'root',password:'secret',host_key:hostKey.key}));
});

it('offers no checkbox without a saved personal key',async()=>{
 await confirmServer(null);
 expect(container.querySelector('input[name="install_extra_key"]')).toBeNull();
});

it('saves and removes the personal key in the Ansible settings',async()=>{
 vi.mocked(api).mockResolvedValue({ok:true} as never);
 const onSaved=vi.fn();
 await act(async()=>root.render(<ExtraSSHKeyForm current={null} onSaved={onSaved} onAuthError={String}/>));
 await fill('textarea[name="extra_ssh_public_key"]',`  ${laptopKey.key}\n`);
 await click('Сохранить ключ');
 expect(api).toHaveBeenCalledWith('/settings/ansible',json('PUT',{extra_ssh_public_key:laptopKey.key}));
 await act(async()=>root.render(<ExtraSSHKeyForm current={laptopKey} onSaved={onSaved} onAuthError={String}/>));
 expect(container.textContent).toContain('SHA256:laptop · me@laptop');
 await click('Удалить');
 expect(api).toHaveBeenLastCalledWith('/settings/ansible',json('PUT',{extra_ssh_public_key:''}));
 expect(onSaved).toHaveBeenCalledTimes(2);
});
