import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Check,CheckCircle2,LoaderCircle,TriangleAlert} from 'lucide-react';
import {api,json} from './api';

export const ansibleSettingsHash='#settings/ansible';

type ReportError=(error:unknown)=>string;
interface AnsibleReadiness {
 ansible_vault_password_configured?:boolean;
 ansible_vault_file_configured?:boolean;
 ansible_ssh_key_configured?:boolean;
}

function SettingsError({message}:{message:string}){
 return <div className="error-box" role="alert"><TriangleAlert size={17}/><span>{message}</span></div>;
}

export function AnsibleSettingsForm({readiness,onSaved,onAuthError}:{readiness:AnsibleReadiness;onSaved:()=>void;onAuthError:ReportError}){
 const [password,setPassword]=useState(''),[file,setFile]=useState(''),[sshKey,setSSHKey]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const canSave=!!(password.trim()||file.trim()||sshKey.trim());

 async function submit(event:FormEvent){
  event.preventDefault();
  const vaultFile=file.trim();
  if(busy||!canSave)return;
  setBusy(true);setError('');setSaved(false);
  try{
   await api('/settings/ansible',json('PUT',{
    vault_password:password.trim()?password:undefined,
    vault_file:vaultFile||undefined,
    ssh_private_key:sshKey.trim()||undefined,
   }));
   setPassword('');setFile('');setSSHKey('');setSaved(true);onSaved();
  }catch(error){
   let message=onAuthError(error);
   if(password)message=message.replaceAll(password,'•••');
   if(vaultFile)message=message.replaceAll(vaultFile,'•••');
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
  </label>
  <label className="field">
   <span>Vault-файл с токенами Grafana</span>
   <textarea value={file} rows={3} maxLength={65536} spellCheck={false} disabled={busy}
    onChange={event=>{setFile(event.target.value);setSaved(false);setError('');}}
    placeholder={readiness.ansible_vault_file_configured?'Vault-файл сохранён':'Вставьте содержимое файла, начиная с $ANSIBLE_VAULT'}/>
   <small>Подойдёт файл secrets/grafana.yml с общим токеном common_alloy_grafana_token или файл с отдельными токенами grafana_cloud_prometheus_token и grafana_cloud_loki_token. Вставьте зашифрованное содержимое целиком. Пустые поля сохраняют текущие значения.</small>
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
 </section>;
}
