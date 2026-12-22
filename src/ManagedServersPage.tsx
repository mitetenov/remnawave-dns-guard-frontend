import {useEffect,useState,type FormEvent} from 'react';
import {CheckCircle2,KeyRound,LoaderCircle,Play,Plus,ScrollText,Server,Trash2,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import {HostKeyResetDialog,ManagedServerForm,type ManagedServer} from './ManagedServerForm';
import {Modal} from './Modal';
import {ManagedServerLog} from './ManagedServerLog';
import {ansibleSettingsHash} from './AnsibleSettings';
import {AnsibleTemplates,type AnsibleTemplate} from './AnsibleTemplates';
import {useServerAvailability,type ServerAvailability} from './serverAvailability';
import './managedServers.css';

type ReportError=(error:unknown)=>string;
export {useManagedServers} from './managedServersData';

function address(server:ManagedServer){
 if(server.port===22)return server.host;
 return server.host.includes(':')?`[${server.host}]:${server.port}`:`${server.host}:${server.port}`;
}

function ServerError({message}:{message:string}){
 return <div className="error-box" role="alert"><TriangleAlert size={17}/><span>{message}</span></div>;
}

interface Playbook {
 name:string;
 groups:string[];
}

type RunMode='playbook'|'role';

function useAnsibleList<T>(path:string,onAuthError:ReportError,onError:(message:string)=>void){
 const [value,setValue]=useState<T[]|null>(null);
 useEffect(()=>{
  const request=new AbortController();
  api<T[]>(path,{signal:request.signal}).then(result=>{if(!request.signal.aborted)setValue(result);})
   .catch(error=>{if(!request.signal.aborted)onError(onAuthError(error));});
  return()=>request.abort();
 },[path,onAuthError,onError]);
 return value;
}

function RunDialog({server,onClose,onStarted,onAuthError}:{server:ManagedServer;onClose:()=>void;onStarted:(server:ManagedServer)=>void;onAuthError:ReportError}){
 const [mode,setMode]=useState<RunMode>('playbook');
 const [playbook,setPlaybook]=useState('');
 const [group,setGroup]=useState('');
 const [role,setRole]=useState('');
 const [templateID,setTemplateID]=useState('');
 const [variables,setVariables]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const playbooks=useAnsibleList<Playbook>('/servers/playbooks',onAuthError,setError);
 const roles=useAnsibleList<string>('/servers/roles',onAuthError,setError);
 const templates=useAnsibleList<AnsibleTemplate>('/ansible/templates',onAuthError,setError);
 const selectedPlaybook=playbooks?.find(item=>item.name===playbook);
 const choices=mode==='playbook'?playbooks:roles;
 const ready=mode==='playbook'?!!selectedPlaybook&&(selectedPlaybook.groups.length===0||!!group):!!role;

 function selectPlaybook(name:string){
  setPlaybook(name);
  const groups=playbooks?.find(item=>item.name===name)?.groups??[];
  setGroup(groups.length===1?groups[0]:'');
 }
 useEffect(()=>{
  if(playbooks?.length!==1)return;
  setPlaybook(playbooks[0].name);
  setGroup(playbooks[0].groups.length===1?playbooks[0].groups[0]:'');
 },[playbooks]);
 useEffect(()=>{if(roles?.length===1)setRole(roles[0]);},[roles]);

 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!ready)return;
  setBusy(true);setError('');
  const common={template_id:templateID||undefined,variables:variables.trim()?variables:undefined};
  try{
   const body=mode==='playbook'?{playbook,group:group||undefined,...common}:{role,...common};
   onStarted(await api<ManagedServer>(`/servers/${encodeURIComponent(server.id)}/ansible`,json('POST',body)));
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 return <Modal title="Запустить Ansible" subtitle={`${server.username}@${address(server)}`} onClose={onClose} busy={busy}>
  <form onSubmit={submit}>
   <div className="modal-body">
    <div className="segmented managed-run-modes" role="group" aria-label="Что запустить">
     <button type="button" aria-pressed={mode==='playbook'} className={mode==='playbook'?'active':''} disabled={busy} onClick={()=>{setMode('playbook');setError('');}}>Плейбук</button>
     <button type="button" aria-pressed={mode==='role'} className={mode==='role'?'active':''} disabled={busy} onClick={()=>{setMode('role');setError('');}}>Отдельная роль</button>
    </div>
    {error&&<ServerError message={error}/>}
    {!choices&&!error&&<p className="loading-label" role="status"><LoaderCircle className="spin" size={17}/>{mode==='playbook'?'Загрузка плейбуков…':'Загрузка ролей…'}</p>}
    {choices&&choices.length===0&&<p className="field-help">{mode==='playbook'?'В репозитории нет плейбуков для запуска.':'В репозитории нет ролей Ansible.'}</p>}
    {mode==='playbook'&&!!playbooks?.length&&<>
     <label className="field"><span>Плейбук</span><select name="playbook" required value={playbook} disabled={busy} onChange={event=>selectPlaybook(event.currentTarget.value)}>
      <option value="">Выберите плейбук</option>
      {playbooks.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}
     </select></label>
     {selectedPlaybook&&selectedPlaybook.groups.length>1&&<label className="field"><span>Группа inventory</span><select name="group" required value={group} disabled={busy} onChange={event=>setGroup(event.currentTarget.value)}>
      <option value="">Выберите группу</option>
      {selectedPlaybook.groups.map(name=><option key={name} value={name}>{name}</option>)}
     </select><small>Сервер войдёт в эту группу и получит её group_vars. Плеи для других групп будут пропущены.</small></label>}
     {selectedPlaybook&&selectedPlaybook.groups.length===1&&<p className="field-help">Группа inventory: <code>{selectedPlaybook.groups[0]}</code>. Сервер получит её group_vars.</p>}
    </>}
    {mode==='role'&&!!roles?.length&&<label className="field"><span>Роль Ansible</span><select name="role" required value={role} disabled={busy} onChange={event=>setRole(event.currentTarget.value)}>
     <option value="">Выберите роль</option>
     {roles.map(name=><option key={name} value={name}>{name}</option>)}
    </select></label>}
    {!!choices?.length&&<>
     <label className="field"><span>Шаблон переменных</span><select name="template" value={templateID} disabled={busy||!templates} onChange={event=>setTemplateID(event.currentTarget.value)}>
      <option value="">{templates?'Без шаблона':'Загрузка шаблонов…'}</option>
      {templates?.map(template=><option key={template.id} value={template.id}>{template.name}</option>)}
     </select></label>
     <label className="field"><span>Переменные YAML</span>
      <textarea name="variables" rows={5} maxLength={65536} spellCheck={false} value={variables} disabled={busy} onChange={event=>setVariables(event.currentTarget.value)}/>
      <small>Необязательно. Значения для этого запуска переопределяют шаблон и общие настройки репозитория.</small>
     </label>
    </>}
   </div>
   <div className="modal-footer">
    <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button>
    <button className="button primary" disabled={!ready||busy}>{busy?<LoaderCircle className="spin" size={16}/>:<Play size={16}/>}{mode==='playbook'?'Запустить плейбук':'Запустить роль'}</button>
   </div>
  </form>
 </Modal>;
}

function DeleteServerDialog({server,onClose,onDeleted,onAuthError}:{server:ManagedServer;onClose:()=>void;onDeleted:()=>void;onAuthError:ReportError}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function execute(){
  setBusy(true);setError('');
  try{await api(`/servers/${encodeURIComponent(server.id)}`,json('DELETE'));onDeleted();}
  catch(error){setError(onAuthError(error));setBusy(false);}
 }
 return <Modal title="Удалить сервер?" subtitle={`${server.username}@${address(server)}`} onClose={onClose} busy={busy}>
  <div className="modal-body">
   {error&&<ServerError message={error}/>}
   <div className="confirm-icon danger"><TriangleAlert size={28}/></div>
   <p className="confirm-description">Сервер, закреплённый ключ SSH-хоста (known_hosts) и журнал запусков будут удалены из DNS Guard. Ключи в <code>authorized_keys</code> на самом сервере останутся.</p>
  </div>
  <div className="modal-footer">
   <button type="button" className="button secondary" onClick={onClose} disabled={busy}>{error?'Закрыть':'Отмена'}</button>
   <button type="button" className="button danger" onClick={()=>void execute()} disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<Trash2 size={16}/>}Удалить сервер</button>
  </div>
 </Modal>;
}

function runText(server:ManagedServer){
 const target=server.playbook?server.playbook+(server.inventory_group?` → ${server.inventory_group}`:''):server.role??'';
 return server.template_name?`${target} · шаблон «${server.template_name}»`:target;
}

function runLabel(server:ManagedServer){
 const target=server.playbook?server.playbook+(server.inventory_group?` → ${server.inventory_group}`:''):server.role;
 return <><code>{target}</code>{server.template_name&&<> · шаблон «{server.template_name}»</>}</>;
}

function SSHStatus({result}:{result?:ServerAvailability}){
 const [state,label]=!result?['checking','Проверка SSH…']
  :result.available===null?['unknown','SSH не проверен']
  :result.available?['online','SSH доступен']:['offline','SSH недоступен'];
 return <span className={`managed-server-ssh ${state}`}><i aria-hidden="true"/><span>{label}{result?.error&&`: ${result.error}`}</span></span>;
}

export function ManagedServersPage({servers,loading,error,save,remove,setPort,onAuthError}:ReturnType<typeof import('./managedServersData').useManagedServers>&{onAuthError:ReportError}){
 const [adding,setAdding]=useState(false);
 const [target,setTarget]=useState<ManagedServer|null>(null);
 const [logServer,setLogServer]=useState<ManagedServer|null>(null);
 const [keyServer,setKeyServer]=useState<ManagedServer|null>(null);
 const [deleteServer,setDeleteServer]=useState<ManagedServer|null>(null);
 const {results,recheck}=useServerAvailability(servers,loading,setPort,onAuthError);
 return <><section className="panel" aria-labelledby="managed-servers-title" aria-busy={loading}>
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
     <div className="managed-server-address"><strong>{address(server)}</strong><small>{server.username} · SSH по ключу</small><SSHStatus result={results[server.id]}/></div>
     <div className="managed-server-buttons">
      {server.run_status&&<button className="button secondary" onClick={()=>setLogServer(server)}><ScrollText size={16}/>Журнал</button>}
      <button className="button secondary" disabled={server.run_status==='running'} onClick={()=>setKeyServer(server)}><KeyRound size={16}/>Сбросить ключ хоста</button>
      <button className="button secondary" disabled={server.run_status==='running'} onClick={()=>setTarget(server)}><Play size={16}/>Запустить Ansible</button>
      <button className="button secondary danger-hover" disabled={server.run_status==='running'} onClick={()=>setDeleteServer(server)}><Trash2 size={16}/>Удалить</button>
     </div>
    </div>
    {server.run_status&&<div className="managed-server-run" role="status">
     {server.run_status==='running'?<LoaderCircle className="spin" size={16}/>:server.run_status==='complete'?<CheckCircle2 size={16}/>:<TriangleAlert size={16}/>}
     <span>{runLabel(server)} · {server.run_status==='running'?'Выполняется':server.run_status==='complete'?'Выполнена':server.run_error||'Ошибка выполнения'}</span>
    </div>}
   </li>)}
  </ul>}
  {adding&&<ManagedServerForm onClose={()=>setAdding(false)} onAdded={server=>{save(server);setAdding(false);}} onAuthError={onAuthError}/>}
  {keyServer&&<HostKeyResetDialog key={keyServer.id} server={keyServer} address={address(keyServer)} onClose={()=>setKeyServer(null)} onSaved={server=>{save(server);setKeyServer(null);recheck();}} onAuthError={onAuthError}/>}
  {deleteServer&&<DeleteServerDialog key={deleteServer.id} server={deleteServer} onClose={()=>setDeleteServer(null)} onDeleted={()=>{remove(deleteServer.id);if(logServer?.id===deleteServer.id)setLogServer(null);setDeleteServer(null);}} onAuthError={onAuthError}/>}
  {target&&<RunDialog key={target.id} server={target} onClose={()=>setTarget(null)} onStarted={server=>{save(server);setTarget(null);setLogServer(server);}} onAuthError={onAuthError}/>}
  {logServer&&<ManagedServerLog key={logServer.id} server={servers?.find(item=>item.id===logServer.id)??logServer} title={`${logServer.username}@${address(logServer)} · ${runText(servers?.find(item=>item.id===logServer.id)??logServer)}`} onClose={()=>setLogServer(null)} onAuthError={onAuthError}/>}
 </section>
 <AnsibleTemplates onAuthError={onAuthError}/>
 </>;
}
