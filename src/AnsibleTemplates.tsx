import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {Check,FileText,LoaderCircle,Pencil,Plus,Trash2,TriangleAlert} from 'lucide-react';
import {api,json} from './api';
import {Modal} from './Modal';

type ReportError=(error:unknown)=>string;

export interface AnsibleTemplate {
 id:string;
 name:string;
 variables:string;
 created_at:string;
 updated_at:string;
}

/** Top-level variable names of a YAML mapping, for a compact summary without values. */
export function templateVariableNames(variables:string){
 return [...variables.matchAll(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map(match=>match[1]);
}

function TemplateError({message}:{message:string}){
 return <div className="error-box" role="alert"><TriangleAlert size={17}/><span>{message}</span></div>;
}

function TemplateDialog({template,onClose,onSaved,onDeleted,onAuthError}:{template:AnsibleTemplate|null;onClose:()=>void;onSaved:(template:AnsibleTemplate)=>void;onDeleted:(id:string)=>void;onAuthError:ReportError}){
 const [name,setName]=useState(template?.name??'');
 const [variables,setVariables]=useState(template?.variables??'');
 const [busy,setBusy]=useState(false);
 const [confirmDelete,setConfirmDelete]=useState(false);
 const [error,setError]=useState('');

 async function submit(event:FormEvent){
  event.preventDefault();
  if(busy||!name.trim()||!variables.trim())return;
  setBusy(true);setError('');
  try{
   const path=template?`/ansible/templates/${encodeURIComponent(template.id)}`:'/ansible/templates';
   onSaved(await api<AnsibleTemplate>(path,json(template?'PUT':'POST',{name,variables})));
  }catch(error){setError(onAuthError(error));}
  finally{setBusy(false);}
 }

 async function remove(){
  if(!template||busy)return;
  if(!confirmDelete){setConfirmDelete(true);return;}
  setBusy(true);setError('');
  try{
   await api(`/ansible/templates/${encodeURIComponent(template.id)}`,json('DELETE'));
   onDeleted(template.id);
  }catch(error){setError(onAuthError(error));setConfirmDelete(false);}
  finally{setBusy(false);}
 }

 return <Modal title={template?'Изменить шаблон':'Новый шаблон переменных'} onClose={onClose} busy={busy}>
  <form onSubmit={submit}>
   <div className="modal-body">
    {error&&<TemplateError message={error}/>}
    <label className="field"><span>Название</span>
     <input name="template-name" required maxLength={100} value={name} disabled={busy} placeholder="Нода в Финляндии" onChange={event=>{setName(event.currentTarget.value);setError('');}}/>
    </label>
    <label className="field"><span>Переменные YAML</span>
     <textarea name="template-variables" required rows={10} maxLength={65536} spellCheck={false} value={variables} disabled={busy}
      placeholder={'nginx_node_domain: fi.example.com\nstack_node_secret_key: …'} onChange={event=>{setVariables(event.currentTarget.value);setError('');}}/>
     <small>YAML-словарь, как в host_vars. Значения переопределяют group_vars репозитория. Jinja и служебные переменные ansible_* не поддерживаются. Шаблон хранится в зашифрованном виде.</small>
    </label>
   </div>
   <div className="modal-footer">
    {template&&<button type="button" className={confirmDelete?'button danger':'button secondary'} onClick={remove} disabled={busy}><Trash2 size={16}/>{confirmDelete?'Подтвердить удаление':'Удалить'}</button>}
    <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button>
    <button className="button primary" disabled={busy||!name.trim()||!variables.trim()}>{busy?<LoaderCircle className="spin" size={16}/>:<Check size={16}/>}Сохранить шаблон</button>
   </div>
  </form>
 </Modal>;
}

export function AnsibleTemplates({onAuthError}:{onAuthError:ReportError}){
 const [templates,setTemplates]=useState<AnsibleTemplate[]|null>(null);
 const [error,setError]=useState('');
 const [editing,setEditing]=useState<AnsibleTemplate|'new'|null>(null);
 useEffect(()=>{
  const request=new AbortController();
  api<AnsibleTemplate[]>('/ansible/templates',{signal:request.signal}).then(value=>{
   if(!request.signal.aborted){setTemplates(value);setError('');}
  }).catch(error=>{if(!request.signal.aborted)setError(onAuthError(error));});
  return()=>request.abort();
 },[onAuthError]);
 const saved=useCallback((template:AnsibleTemplate)=>{
  setTemplates(previous=>[...(previous??[]).filter(item=>item.id!==template.id),template].sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'})));
  setEditing(null);
 },[]);
 const deleted=useCallback((id:string)=>{
  setTemplates(previous=>(previous??[]).filter(item=>item.id!==id));
  setEditing(null);
 },[]);
 return <section className="panel" aria-labelledby="ansible-templates-title">
  <div className="panel-heading">
   <h2 id="ansible-templates-title">Шаблоны переменных</h2>
   <button className="button secondary" onClick={()=>setEditing('new')}><Plus size={17}/>Создать шаблон</button>
  </div>
  <p className="managed-template-help">Сохраните host_vars для типовой ноды, например домен и ключ ноды в Финляндии, и выберите шаблон при запуске плейбука.</p>
  {error&&<TemplateError message={error}/>}
  {!templates&&!error&&<div className="panel-loading" role="status"><span className="loading-label"><LoaderCircle className="spin" size={17}/>Загрузка шаблонов…</span></div>}
  {templates&&templates.length===0&&<p className="managed-template-empty">Шаблонов ещё нет.</p>}
  {!!templates?.length&&<ul className="managed-server-list">
   {templates.map(template=>{
    const names=templateVariableNames(template.variables);
    return <li key={template.id}>
     <div className="managed-server-entry">
      <div className="integration-icon"><FileText size={19}/></div>
      <div className="managed-server-address"><strong>{template.name}</strong><small>{names.length?names.join(', '):'Нет переменных верхнего уровня'}</small></div>
      <button className="button secondary" aria-label={`Изменить шаблон ${template.name}`} onClick={()=>setEditing(template)}><Pencil size={16}/>Изменить</button>
     </div>
    </li>;
   })}
  </ul>}
  {editing&&<TemplateDialog template={editing==='new'?null:editing} onClose={()=>setEditing(null)} onSaved={saved} onDeleted={deleted} onAuthError={onAuthError}/>}
 </section>;
}
