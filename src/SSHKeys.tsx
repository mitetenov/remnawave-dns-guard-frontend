import {useEffect,useState,type FormEvent} from 'react';
import {CheckCircle2,KeyRound,LoaderCircle,Plus,Trash2,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import './managedServers.css';

type ReportError=(error:unknown)=>string;

// SSHPublicKey is a saved public key, such as a laptop key, that can be installed on new servers.
export interface SSHPublicKey {
 id:string;
 name:string;
 key:string;
 fingerprint:string;
}

// sshKeyComment returns the comment of an OpenSSH public key, such as user@laptop.
export function sshKeyComment(key:string){
 return key.trim().split(/\s+/).slice(2).join(' ');
}

export function SSHKeysSettings({onAuthError}:{onAuthError:ReportError}){
 const [keys,setKeys]=useState<SSHPublicKey[]|null>(null);
 const [name,setName]=useState(''),[key,setKey]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');
 const [confirmDelete,setConfirmDelete]=useState('');

 useEffect(()=>{
  const request=new AbortController();
  api<SSHPublicKey[]>('/settings/ssh-keys',{signal:request.signal}).then(value=>{
   if(!request.signal.aborted)setKeys(value);
  }).catch(error=>{if(!request.signal.aborted)setError(onAuthError(error));});
  return()=>request.abort();
 },[onAuthError]);

 async function add(event:FormEvent){
  event.preventDefault();
  if(busy||!name.trim()||!key.trim())return;
  setBusy(true);setError('');setSaved('');setConfirmDelete('');
  try{
   const added=await api<SSHPublicKey>('/settings/ssh-keys',json('POST',{name:name.trim(),key:key.trim()}));
   setKeys(old=>[...(old??[]),added].sort((a,b)=>a.name.localeCompare(b.name)));
   setName('');setKey('');setSaved(`Ключ «${added.name}» сохранён.`);
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }
 async function remove(item:SSHPublicKey){
  if(confirmDelete!==item.id){setConfirmDelete(item.id);return;}
  setBusy(true);setError('');setSaved('');
  try{
   await api(`/settings/ssh-keys/${encodeURIComponent(item.id)}`,json('DELETE'));
   setKeys(old=>(old??[]).filter(other=>other.id!==item.id));
   setConfirmDelete('');setSaved(`Ключ «${item.name}» удалён.`);
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 return <form onSubmit={add}>
  <h3 className="ssh-keys-title">SSH-ключи для серверов</h3>
  <p className="field-help">Например, ключи ваших компьютеров из ~/.ssh/id_ed25519.pub. При добавлении сервера отмеченные ключи устанавливаются вместе с ключом DNS Guard. Удаление ключа из списка не убирает его с серверов.</p>
  {!keys&&!error&&<div className="panel-loading" role="status">Загрузка SSH-ключей…</div>}
  {keys&&keys.length>0&&<ul className="ssh-key-list">{keys.map(item=><li key={item.id}>
   <KeyRound size={17}/>
   <div><strong>{item.name}</strong><code>{item.fingerprint}{sshKeyComment(item.key)&&` · ${sshKeyComment(item.key)}`}</code></div>
   <button type="button" className={confirmDelete===item.id?'button danger':'button secondary'} disabled={busy} onClick={()=>void remove(item)}>
    <Trash2 size={16}/>{confirmDelete===item.id?'Подтвердить удаление':'Удалить'}
   </button>
  </li>)}</ul>}
  <label className="field">
   <span>Название</span>
   <input name="ssh_key_name" value={name} maxLength={100} autoComplete="off" disabled={busy} placeholder="mac"
    onChange={event=>{setName(event.target.value);setSaved('');setError('');}}/>
  </label>
  <label className="field">
   <span>Публичный SSH-ключ</span>
   <textarea name="ssh_key" value={key} rows={2} maxLength={8192} spellCheck={false} disabled={busy}
    placeholder="ssh-ed25519 AAAA… user@laptop"
    onChange={event=>{setKey(event.target.value);setSaved('');setError('');}}/>
  </label>
  <button className="button secondary" disabled={busy||!name.trim()||!key.trim()}>{busy?<LoaderCircle className="spin" size={16}/>:<Plus size={16}/>}Добавить ключ</button>
  {error&&<div className="error-box" role="alert"><TriangleAlert size={17}/><span>{error}</span></div>}
  {saved&&<p className="inline-success" role="status"><CheckCircle2 size={16}/>{saved}</p>}
 </form>;
}
