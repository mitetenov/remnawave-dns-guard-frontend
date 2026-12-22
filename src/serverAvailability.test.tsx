// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import {api} from './api';
import {ManagedServersPage,useManagedServers} from './ManagedServersPage';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));

it('shows which servers accept SSH and refreshes the state every minute',async()=>{
 vi.useFakeTimers();
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 const servers=['up','down','broken','slow'].map(id=>({id,host:`${id}.example`,port:22,username:'root',role:null,run_status:null}));
 let recovered=false;
 vi.mocked(api).mockImplementation(async path=>{
  if(path==='/servers')return new Promise(resolve=>window.setTimeout(()=>resolve([...servers] as never),50));
  if(path==='/ansible/templates')return [] as never;
  if(path==='/servers/up/ssh')return {available:true,error:null} as never;
  if(path==='/servers/down/ssh')return (recovered?{available:true,error:null,port:22222}:{available:false,error:'нет соединения с сервером'}) as never;
  if(path==='/servers/slow/ssh'&&!recovered)return new Promise<never>(()=>{});
  throw new Error('backend error');
 });
 const formatError=(error:unknown)=>error instanceof Error?error.message:String(error);
 let reload=async()=>{};
 const TestPage=()=>{
  const state=useManagedServers(true,formatError);
  reload=state.reload;
  return <ManagedServersPage {...state} onAuthError={formatError}/>;
 };
 const status=(index:number)=>{
  const element=container.querySelectorAll('.managed-server-ssh')[index];
  return [element.classList[1],element.textContent];
 };
 try{
  await act(async()=>root.render(<TestPage/>));
  await act(async()=>vi.advanceTimersByTimeAsync(50));
  expect(status(0)).toEqual(['online','SSH доступен']);
  expect(status(1)).toEqual(['offline','SSH недоступен: нет соединения с сервером']);
  expect(status(2)).toEqual(['unknown','SSH не проверен: backend error']);
  expect(status(3)).toEqual(['checking','Проверка SSH…']);
  servers.pop();
  await act(async()=>root.render(null));
  await act(async()=>root.render(<TestPage/>));
  await act(async()=>vi.advanceTimersByTimeAsync(50));
  expect(status(1)[0]).toBe('offline');
  recovered=true;
  await act(async()=>vi.advanceTimersByTimeAsync(60_000));
  expect(status(1)).toEqual(['online','SSH доступен']);
  expect(container.textContent).toContain('down.example:22222');
  recovered=false;
  await act(async()=>void reload());
  await act(async()=>vi.advanceTimersByTimeAsync(50));
  expect(status(1)[0]).toBe('offline');
 }finally{
  await act(async()=>root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
 }
});
