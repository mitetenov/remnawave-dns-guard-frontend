import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,CheckCircle2,KeyRound,LoaderCircle,Trash2,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import './managedServers.css';

export const ansibleSettingsHash='#settings/ansible';

type ReportError=(error:unknown)=>string;
export interface ExtraSSHPublicKey {
 key:string;
 fingerprint:string;
}
export interface AnsibleReadiness {
 ansible_vault_password_configured?:boolean;
 ansible_ssh_key_configured?:boolean;
 extra_ssh_public_key?:ExtraSSHPublicKey|null;
}

// sshKeyComment returns the comment of an OpenSSH public key, such as user@laptop.
export function sshKeyComment(key:string){
 return key.trim().split(/\s+/).slice(2).join(' ');
}

function SettingsError({message}:{message:string}){
 return <div className="error-box" role="alert"><TriangleAlert size={17}/><span>{message}</span></div>;
}

export function AnsibleSettingsForm({readiness,onSaved,onAuthError}:{readiness:AnsibleReadiness;onSaved:()=>void;onAuthError:ReportError}){
 const [password,setPassword]=useState(''),[sshKey,setSSHKey]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const canSave=!!(password.trim()||sshKey.trim());

 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!canSave)return;
  setBusy(true);setError('');setSaved(false);
  try{
   await api('/settings/ansible',json('PUT',{
    vault_password:password.trim()?password:undefined,
    ssh_private_key:sshKey.trim()||undefined,
   }));
   setPassword('');setSSHKey('');setSaved(true);onSaved();
  }catch(error){
   let message=onAuthError(error);
   if(password)message=message.replaceAll(password,'•••');
   if(sshKey.trim())message=message.replaceAll(sshKey.trim(),'•••');
   setError(message);
  }finally{
   setBusy(false);
  }
 }

 return <form onSubmit={submit}>
  <label className="field">
   <span>Пароль Ansible Vault</span>
   <input type="password" autoComplete="new-password" value={password} maxLength={4096} disabled={busy}
    onChange={event=>{setPassword(event.target.value);setSaved(false);setError('');}}
    placeholder={readiness.ansible_vault_password_configured?'Пароль сохранён':undefined}/>
   <small>Пароль Vault репозитория Ansible. Им роли расшифровывают токены Grafana и Cloudflare из secrets/. Пустое поле сохраняет текущее значение.</small>
  </label>
  {readiness.ansible_ssh_key_configured===false&&<details>
   <summary>Перенести действующий SSH-ключ</summary>
   <label className="field">
    <span>Приватный SSH-ключ Ansible</span>
    <textarea value={sshKey} rows={3} maxLength={16384} spellCheck={false} disabled={busy}
     onChange={event=>{setSSHKey(event.target.value);setSaved(false);setError('');}}/>
    <small>При обновлении можно перенести ключ, которым DNS Guard уже подключается к нодам. Для новых установок DNS Guard создаст ключ автоматически.</small>
   </label>
  </details>}
  <button className="button secondary" disabled={busy||!canSave}>{busy?<LoaderCircle className="spin" size={16}/>:<Check size={16}/>}Сохранить настройки Ansible</button>
  {error&&<SettingsError message={error}/>}
  {saved&&<p className="inline-success" role="status"><CheckCircle2 size={16}/>Настройки Ansible сохранены.</p>}
 </form>;
}

// ExtraSSHKeyForm saves the user's own public key that can be installed on new servers.
export function ExtraSSHKeyForm({current,onSaved,onAuthError}:{current:ExtraSSHPublicKey|null;onSaved:()=>void;onAuthError:ReportError}){
 const [key,setKey]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');

 async function save(value:string,message:string){
  setBusy(true);setError('');setSaved('');
  try{
   await api('/settings/ansible',json('PUT',{extra_ssh_public_key:value}));
   setKey('');setSaved(message);onSaved();
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }
 function submit(event:FormEvent){
  event.preventDefault();
  if(!busy&&key.trim())void save(key.trim(),'Ключ сохранён.');
 }

 return <form onSubmit={submit}>
  {current&&<div className="extra-ssh-key">
   <p className="managed-server-fingerprint"><KeyRound size={17}/><span><code>{current.fingerprint}</code>{sshKeyComment(current.key)&&<> · {sshKeyComment(current.key)}</>}</span></p>
   <button type="button" className="button secondary" disabled={busy} onClick={()=>void save('','Ключ удалён.')}><Trash2 size={16}/>Удалить</button>
  </div>}
  <label className="field">
   <span>{current?'Заменить мой публичный SSH-ключ':'Мой публичный SSH-ключ'}</span>
   <textarea name="extra_ssh_public_key" value={key} rows={2} maxLength={8192} spellCheck={false} disabled={busy}
    placeholder="ssh-ed25519 AAAA… user@laptop"
    onChange={event=>{setKey(event.target.value);setSaved('');setError('');}}/>
   <small>Например, содержимое ~/.ssh/id_ed25519.pub с вашего ноутбука. При добавлении сервера его можно установить вместе с ключом DNS Guard.</small>
  </label>
  <button className="button secondary" disabled={busy||!key.trim()}>{busy?<LoaderCircle className="spin" size={16}/>:<Check size={16}/>}Сохранить ключ</button>
  {error&&<SettingsError message={error}/>}
  {saved&&<p className="inline-success" role="status"><CheckCircle2 size={16}/>{saved}</p>}
 </form>;
}

export function AnsibleSettings({revision,focused,onAuthError}:{revision:number;focused:boolean;onAuthError:ReportError}){
 const [readiness,setReadiness]=useState<AnsibleReadiness|null>(null);
 const [updates,setUpdates]=useState(0);
 const [error,setError]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  const request=new AbortController();
  api<AnsibleReadiness>('/settings/ansible',{signal:request.signal}).then(value=>{
   if(!request.signal.aborted){setReadiness(value);setError('');}
  }).catch(error=>{if(!request.signal.aborted)setError(onAuthError(error));});
  return()=>request.abort();
 },[revision,updates,onAuthError]);
 useEffect(()=>{
  if(focused){heading.current?.focus({preventScroll:true});heading.current?.scrollIntoView?.({block:'start'});}
 },[focused,readiness]);
 return <section className="panel" aria-labelledby="ansible-settings-title">
  <div className="panel-heading"><h2 id="ansible-settings-title" tabIndex={-1} ref={heading}>Ansible</h2></div>
  {error&&<SettingsError message={error}/>}
  {!readiness&&!error&&<div className="panel-loading" role="status">Загрузка настроек Ansible…</div>}
  {readiness&&<div className="settings-section"><AnsibleSettingsForm readiness={readiness} onSaved={()=>setUpdates(value=>value+1)} onAuthError={onAuthError}/></div>}
  {readiness&&<div className="settings-section"><ExtraSSHKeyForm current={readiness.extra_ssh_public_key??null} onSaved={()=>setUpdates(value=>value+1)} onAuthError={onAuthError}/></div>}
 </section>;
}
