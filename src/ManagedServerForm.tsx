import {useEffect,useState,type FormEvent} from 'react';
import {KeyRound,LoaderCircle,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import {Modal} from './Modal';
import type {SSHPublicKey} from './SSHKeys';

export interface ManagedServer {
 id:string;
 host:string;
 port:number;
 username:string;
 created_at:string;
 role:string|null;
 playbook?:string|null;
 inventory_group?:string|null;
 template_name?:string|null;
 run_status:'running'|'complete'|'failed'|null;
 run_error:string|null;
 run_started_at:string|null;
 run_finished_at:string|null;
}

interface HostKey {
 key:string;
 fingerprint:string;
}

interface ManagedServerFormProps {
 onAdded:(server:ManagedServer)=>void;
 onClose:()=>void;
 onAuthError:(error:unknown)=>string;
}

export function ManagedServerForm({onAdded,onClose,onAuthError}:ManagedServerFormProps){
 const [address,setAddress]=useState('');
 const [username,setUsername]=useState('root');
 const [password,setPassword]=useState('');
 const [hostKey,setHostKey]=useState<HostKey|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [sshKeys,setSSHKeys]=useState<SSHPublicKey[]>([]);
 // Saved keys are selected by default; the user clears the ones not wanted on this server.
 const [skippedKeys,setSkippedKeys]=useState<ReadonlySet<string>>(new Set());
 const selectedKeys=sshKeys.filter(item=>!skippedKeys.has(item.id));

 useEffect(()=>{
  const request=new AbortController();
  // Without the list the form still adds servers with the DNS Guard key only.
  api<SSHPublicKey[]>('/settings/ssh-keys',{signal:request.signal}).then(value=>{
   if(!request.signal.aborted)setSSHKeys(value);
  }).catch(()=>{});
  return()=>request.abort();
 },[]);
 function toggleKey(id:string,checked:boolean){
  setSkippedKeys(old=>{
   const next=new Set(old);
   if(checked)next.delete(id);else next.add(id);
   return next;
  });
 }

 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!address.trim()||!username.trim()||!password)return;
  setBusy(true);setError('');
  try{
   if(!hostKey){
    const key=await api<HostKey>('/servers/host-key',json('POST',{address:address.trim()}));
    setHostKey(key);
    return;
   }
   const server=await api<ManagedServer>('/servers',json('POST',{
    address:address.trim(),username:username.trim(),password,host_key:hostKey.key,
    ssh_key_ids:selectedKeys.length?selectedKeys.map(item=>item.id):undefined,
   }));
   setPassword('');
   onAdded(server);
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 return <Modal title="Добавить сервер" onClose={onClose} busy={busy}>
  <form onSubmit={submit}>
   <div className="modal-body">
    {error&&<div className="error-box" role="alert"><TriangleAlert size={17}/>{error}</div>}
    {hostKey?<>
     <p className="field-help">Сверьте отпечаток SSH-ключа с отпечатком в консоли сервера {address.trim()}.</p>
     <p className="managed-server-fingerprint"><KeyRound size={17}/><code>{hostKey.fingerprint}</code></p>
     {selectedKeys.length>0&&<p className="field-help">Вместе с ключом DNS Guard будут добавлены SSH-ключи: {selectedKeys.map(item=>item.name).join(', ')}.</p>}
    </>:<>
     <label className="field"><span>Адрес</span><input name="address" required autoComplete="off" spellCheck={false} placeholder="server.example.com:22" maxLength={260} value={address} disabled={busy} onChange={event=>setAddress(event.currentTarget.value)}/></label>
     <label className="field"><span>Логин</span><input name="username" required autoComplete="off" spellCheck={false} maxLength={64} value={username} disabled={busy} onChange={event=>setUsername(event.currentTarget.value)}/></label>
     <label className="field"><span>Пароль</span><input name="password" type="password" required autoComplete="new-password" maxLength={1000} value={password} disabled={busy} onChange={event=>setPassword(event.currentTarget.value)}/><small>Пароль нужен только для установки SSH-ключа.</small></label>
     {sshKeys.length>0&&<fieldset className="ssh-key-choices" disabled={busy}>
      <legend>Добавить SSH-ключи</legend>
      {sshKeys.map(item=><label key={item.id} className="checkbox-field"><input type="checkbox" name="ssh_key_ids" value={item.id} checked={!skippedKeys.has(item.id)} onChange={event=>toggleKey(item.id,event.currentTarget.checked)}/><span>{item.name}</span></label>)}
     </fieldset>}
    </>}
   </div>
   <div className="modal-footer">
    <button type="button" className="button secondary" disabled={busy} onClick={hostKey?()=>{setHostKey(null);setError('');}:onClose}>{hostKey?'Назад':'Отмена'}</button>
    <button className="button primary" disabled={busy||!address.trim()||!username.trim()||!password}>
     {busy&&<LoaderCircle className="spin" size={16}/>} {hostKey?(busy?'Установка SSH-ключа…':'Подтвердить и добавить'):(busy?'Получение отпечатка…':'Проверить SSH-ключ хоста')}
    </button>
   </div>
  </form>
 </Modal>;
}

interface HostKeyResetProps {
 server:ManagedServer;
 address:string;
 onSaved:(server:ManagedServer)=>void;
 onClose:()=>void;
 onAuthError:(error:unknown)=>string;
}

// Replaces the pinned SSH host key, for example after the server was reinstalled.
export function HostKeyResetDialog({server,address,onSaved,onClose,onAuthError}:HostKeyResetProps){
 const [hostKey,setHostKey]=useState<HostKey|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 async function scan(){
  setBusy(true);setError('');
  try{setHostKey(await api<HostKey>('/servers/host-key',json('POST',{address})));}
  catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }
 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy)return;
  if(!hostKey){await scan();return;}
  setBusy(true);setError('');
  try{onSaved(await api<ManagedServer>(`/servers/${encodeURIComponent(server.id)}/host-key`,json('PUT',{host_key:hostKey.key})));}
  catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 return <Modal title="Сбросить ключ хоста" subtitle={`${server.username}@${address}`} onClose={onClose} busy={busy}>
  <form onSubmit={submit}>
   <div className="modal-body">
    {error&&<div className="error-box" role="alert"><TriangleAlert size={17}/>{error}</div>}
    {hostKey?<>
     <p className="field-help">Сверьте новый отпечаток SSH-ключа с отпечатком в консоли сервера {address}.</p>
     <p className="managed-server-fingerprint"><KeyRound size={17}/><code>{hostKey.fingerprint}</code></p>
    </>:<p className="field-help">DNS Guard доверяет только ключу хоста, сохранённому при добавлении сервера. Сбросьте его, если сервер переустановлен или его ключи SSH заменены. Новый ключ сохранится только после успешного входа по SSH-ключу Ansible.</p>}
   </div>
   <div className="modal-footer">
    <button type="button" className="button secondary" disabled={busy} onClick={onClose}>Отмена</button>
    <button className="button primary" disabled={busy}>
     {busy&&<LoaderCircle className="spin" size={16}/>} {hostKey?(busy?'Проверка входа…':'Подтвердить и сохранить'):(busy?'Получение отпечатка…':'Получить новый отпечаток')}
    </button>
   </div>
  </form>
 </Modal>;
}
