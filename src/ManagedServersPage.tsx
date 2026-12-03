import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {CheckCircle2,LoaderCircle,Play,Plus,Server,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import {ManagedServerForm,type ManagedServer} from './ManagedServerForm';
import {Modal} from './Modal';
import {ansibleSettingsHash} from './AnsibleSettings';
import './managedServers.css';

type ReportError=(error:unknown)=>string;

export function useManagedServers(active:boolean,onAuthError:ReportError){
 const [servers,setServers]=useState<ManagedServer[]|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const pending=useRef<AbortController|null>(null);
 const reload=useCallback(async (quiet=false)=>{
  if(!active)return;
  pending.current?.abort();
  const request=new AbortController();
  pending.current=request;
  if(!quiet)setLoading(true);
  try{
   const value=await api<ManagedServer[]>('/servers',{signal:request.signal});
   if(!request.signal.aborted){setServers(value);setError('');}
  }catch(error){if(!request.signal.aborted)setError(onAuthError(error));}
  finally{if(!request.signal.aborted){pending.current=null;setLoading(false);}}
 },[active,onAuthError]);

 useEffect(()=>{
  if(active)void reload();
  else{setServers(null);setError('');setLoading(false);}
  return()=>pending.current?.abort();
 },[active,reload]);

 const running=servers?.some(server=>server.run_status==='running');
 useEffect(()=>{
  if(!active||!running)return;
  const timer=window.setInterval(()=>{if(!pending.current&&document.visibilityState==='visible')void reload(true);},2500);
  return()=>window.clearInterval(timer);
 },[active,running,reload]);

 function save(server:ManagedServer){
  pending.current?.abort();
  pending.current=null;
  setServers(previous=>[server,...(previous??[]).filter(item=>item.id!==server.id)]);
  setLoading(false);
 }
 return {servers,loading,error,reload,save};
}

function address(server:ManagedServer){
 if(server.port===22)return server.host;
 return server.host.includes(':')?`[${server.host}]:${server.port}`:`${server.host}:${server.port}`;
}

function ServerError({message}:{message:string}){
 return <div className="error-box" role="alert"><TriangleAlert size={17}/><span>{message}</span></div>;
}

function RoleDialog({server,onClose,onStarted,onAuthError}:{server:ManagedServer;onClose:()=>void;onStarted:(server:ManagedServer)=>void;onAuthError:ReportError}){
 const [roles,setRoles]=useState<string[]|null>(null);
 const [role,setRole]=useState('');
 const [variables,setVariables]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{
  const request=new AbortController();
  api<string[]>('/servers/roles',{signal:request.signal}).then(value=>{
   if(request.signal.aborted)return;
   setRoles(value);
   if(value.length===1)setRole(value[0]);
  }).catch(error=>{if(!request.signal.aborted)setError(onAuthError(error));});
  return()=>request.abort();
 },[onAuthError]);

 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!role)return;
  setBusy(true);setError('');
  try{
   const current=await api<ManagedServer>(`/servers/${encodeURIComponent(server.id)}/ansible`,json('POST',{role,variables:variables.trim()?variables:undefined}));
   onStarted(current);
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 return <Modal title="Запустить Ansible" subtitle={`${server.username}@${address(server)}`} onClose={onClose} busy={busy}>
  <form onSubmit={submit}>
   <div className="modal-body">
    {error&&<ServerError message={error}/>}
    {!roles&&!error&&<p className="loading-label" role="status"><LoaderCircle className="spin" size={17}/>Загрузка ролей…</p>}
    {roles&&roles.length===0&&<p className="field-help">В репозитории нет ролей Ansible.</p>}
    {!!roles?.length&&<label className="field"><span>Роль Ansible</span><select required value={role} disabled={busy} onChange={event=>setRole(event.currentTarget.value)}>
     <option value="">Выберите роль</option>
     {roles.map(name=><option key={name} value={name}>{name}</option>)}
    </select></label>}
    {!!roles?.length&&<label className="field"><span>Переменные YAML</span>
     <textarea name="variables" rows={5} maxLength={65536} spellCheck={false} value={variables} disabled={busy} onChange={event=>setVariables(event.currentTarget.value)}/>
     <small>Необязательно. Эти значения дополняют общие настройки репозитория для этого запуска.</small>
    </label>}
   </div>
   <div className="modal-footer">
    <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button>
    <button className="button primary" disabled={!role||busy}>{busy?<LoaderCircle className="spin" size={16}/>:<Play size={16}/>}Запустить роль</button>
   </div>
  </form>
 </Modal>;
}

export function ManagedServersPage({servers,loading,error,save,onAuthError}:ReturnType<typeof useManagedServers>&{onAuthError:ReportError}){
 const [adding,setAdding]=useState(false);
 const [target,setTarget]=useState<ManagedServer|null>(null);
 return <section className="panel" aria-labelledby="managed-servers-title" aria-busy={loading}>
  <div className="panel-heading">
   <h2 id="managed-servers-title">Подключённые серверы</h2>
   <div className="managed-server-actions">
    <a className="button secondary" href={ansibleSettingsHash}>Настройки Ansible</a>
    <button className="button primary" onClick={()=>setAdding(true)}><Plus size={17}/>Добавить сервер</button>
   </div>
  </div>
  {error&&<ServerError message={error}/>}
  {loading&&!servers&&<div className="panel-loading" role="status"><span className="loading-label"><LoaderCircle className="spin" size={17}/>Загрузка серверов…</span></div>}
  {servers&&servers.length===0&&<div className="empty"><div className="empty-icon"><Server size={26}/></div><h3>Серверов ещё нет</h3></div>}
  {!!servers?.length&&<ul className="managed-server-list">
   {servers.map(server=><li key={server.id}>
    <div className="managed-server-entry">
     <div className="integration-icon"><Server size={19}/></div>
     <div className="managed-server-address"><strong>{address(server)}</strong><small>{server.username} · SSH по ключу</small></div>
     <button className="button secondary" disabled={server.run_status==='running'} onClick={()=>setTarget(server)}><Play size={16}/>Запустить Ansible</button>
    </div>
    {server.run_status&&<div className="managed-server-run" role="status">
     {server.run_status==='running'?<LoaderCircle className="spin" size={16}/>:server.run_status==='complete'?<CheckCircle2 size={16}/>:<TriangleAlert size={16}/>}
     <span><code>{server.role}</code> · {server.run_status==='running'?'Выполняется':server.run_status==='complete'?'Выполнена':server.run_error||'Ошибка выполнения'}</span>
    </div>}
   </li>)}
  </ul>}
  {adding&&<ManagedServerForm onClose={()=>setAdding(false)} onAdded={server=>{save(server);setAdding(false);}} onAuthError={onAuthError}/>}
  {target&&<RoleDialog key={target.id} server={target} onClose={()=>setTarget(null)} onStarted={server=>{save(server);setTarget(null);}} onAuthError={onAuthError}/>}
 </section>;
}
