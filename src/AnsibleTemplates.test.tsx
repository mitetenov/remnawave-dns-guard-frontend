// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {api,json} from './api';
import {AnsibleTemplates,templateVariableNames} from './AnsibleTemplates';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

it('summarizes top-level variable names without values',()=>{
 expect(templateVariableNames('nginx_node_domain: fi.example.com\nnested:\n  inner: 1\n# comment: 1\nstack_node_secret_key: "a: b"\n')).toEqual(['nginx_node_domain','nested','stack_node_secret_key']);
});

it('creates, edits and deletes variable templates',async()=>{
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const finland={id:'fi',name:'Финляндия',variables:'nginx_node_domain: fi.example.com\n',created_at:'',updated_at:''};
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/ansible/templates'&&!options?.method)return [{...finland,id:'ee',name:'Эстония'}] as never;
  if(path==='/ansible/templates'&&options?.method==='POST')return finland as never;
  if(path==='/ansible/templates/fi'&&options?.method==='PUT')return {...finland,name:'Финляндия 2',variables:'nginx_node_domain: fi2.example.com\nstack_node_secret_key: k\n'} as never;
  if(path==='/ansible/templates/fi'&&options?.method==='DELETE')return {ok:true} as never;
  throw new Error(`Unexpected request ${options?.method} ${path}`);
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
 const names=()=>[...container.querySelectorAll('.managed-server-address strong')].map(item=>item.textContent);
 try{
  await act(async()=>root.render(<AnsibleTemplates onAuthError={String}/>));
  expect(names()).toEqual(['Эстония']);
  await click('Создать шаблон');
  expect(button('Сохранить шаблон')?.disabled).toBe(true);
  await fill('input[name="template-name"]','Финляндия');
  await fill('textarea[name="template-variables"]','nginx_node_domain: fi.example.com\n');
  await click('Сохранить шаблон');
  expect(api).toHaveBeenCalledWith('/ansible/templates',json('POST',{name:'Финляндия',variables:'nginx_node_domain: fi.example.com\n'}));
  expect(names()).toEqual(['Финляндия','Эстония']);
  await act(async()=>container.querySelector<HTMLButtonElement>('button[aria-label="Изменить шаблон Финляндия"]')!.click());
  expect(container.querySelector<HTMLTextAreaElement>('textarea[name="template-variables"]')!.value).toBe('nginx_node_domain: fi.example.com\n');
  await fill('input[name="template-name"]','Финляндия 2');
  await click('Сохранить шаблон');
  expect(vi.mocked(api).mock.calls.at(-1)?.[0]).toBe('/ansible/templates/fi');
  expect(names()).toEqual(['Финляндия 2','Эстония']);
  expect(container.textContent).toContain('nginx_node_domain, stack_node_secret_key');
  await act(async()=>container.querySelector<HTMLButtonElement>('button[aria-label="Изменить шаблон Финляндия 2"]')!.click());
  await click('Удалить');
  expect(vi.mocked(api).mock.calls.some(([,options])=>options?.method==='DELETE')).toBe(false);
  await click('Подтвердить удаление');
  expect(api).toHaveBeenCalledWith('/ansible/templates/fi',json('DELETE'));
  expect(names()).toEqual(['Эстония']);
 }finally{
  await act(async()=>root.unmount());
  container.remove();
  vi.unstubAllGlobals();
 }
});
