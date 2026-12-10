import {useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {Bell,Check,CheckCircle2,Cloud,Layers,Network,Server,TriangleAlert,Unplug,Zap} from 'lucide-react';
import {api,json} from './api';
import {AnsibleSettings} from './AnsibleSettings';
import {NotificationsSettings} from './NotificationsSettings';
import type {SettingsSection} from './navigation';
import {serverText} from './serverText';
import type {Settings} from './types';
import {Badge,ErrorBox,Field,PanelHeading,Spinner} from './ui';

type Service='cloudflare'|'remnawave';
const serviceNames:Record<Service,string>={cloudflare:'Cloudflare',remnawave:'Remnawave'};

function Disconnect({service,busy,onConfirm}:{service:Service;busy:boolean;onConfirm:()=>void}){
 const [confirming,setConfirming]=useState(false);
 if(!confirming)return <button type="button" className="button text danger-text" onClick={()=>setConfirming(true)} disabled={busy}><Unplug size={15}/>Отключить</button>;
 return <div className="disconnect-confirm" role="group" aria-label={`Отключить ${serviceNames[service]}`}>
  <span>{service==='cloudflare'?'Токен будет удалён. Изменения DNS остановятся до подключения нового токена.':'URL и токен будут удалены. Импорт узлов и управление хостами остановятся.'}</span>
  <button type="button" className="button danger" onClick={()=>{setConfirming(false);onConfirm();}} disabled={busy}>Отключить {serviceNames[service]}</button>
  <button type="button" className="button secondary" onClick={()=>setConfirming(false)} disabled={busy}>Отмена</button>
 </div>;
}

function TestResult({result}:{result:{message:string;ok:boolean}}){
 return <div className={result.ok?'inline-success':'error-box'} role={result.ok?'status':'alert'}>{result.ok?<CheckCircle2 size={17}/>:<TriangleAlert size={17}/>}<span>{result.message}</span></div>;
}

function IntegrationSection({icon,iconClass,title,description,configured,children}:{icon:ReactNode;iconClass:string;title:string;description:string;configured:boolean;children:ReactNode}){
 return <div className="settings-section">
  <div className="settings-section-header"><div className={`integration-icon ${iconClass}`}>{icon}</div><div><h3>{title}</h3><p>{description}</p></div><Badge tone={configured?'green':'muted'}>{configured?'Настроен':'Не настроен'}</Badge></div>
  {children}
 </div>;
}

export default function SettingsView({settings,ansibleRevision,section,onSaved,onAuthError}:{settings:Settings;ansibleRevision:number;section:SettingsSection;onSaved:(message:string)=>Promise<void>;onAuthError:(error:unknown)=>string}){
 const [cfToken,setCfToken]=useState(''),[rwToken,setRwToken]=useState(''),[url,setUrl]=useState(settings.remnawave_url);
 const [busy,setBusy]=useState(''),[error,setError]=useState('');
 const [testResult,setTestResult]=useState<{service:Service;message:string;ok:boolean}|null>(null);
 useEffect(()=>{setUrl(settings.remnawave_url);},[settings.remnawave_url]);

 async function save(event:FormEvent){
  event.preventDefault();setBusy('save');setError('');setTestResult(null);
  try{
   const body:Record<string,string>={};
   if(cfToken.trim())body.cloudflare_api_token=cfToken.trim();
   if(url.trim()!==settings.remnawave_url)body.remnawave_url=url.trim();
   if(rwToken.trim())body.remnawave_api_token=rwToken.trim();
   await api<Settings>('/settings',json('PUT',body));
   setCfToken('');setRwToken('');
   await onSaved('Настройки интеграций сохранены.');
  }catch(err){setError(onAuthError(err));}finally{setBusy('');}
 }
 async function test(service:Service){
  setBusy(service);setError('');setTestResult(null);
  try{
   const result=await api<{ok:boolean;message:string}>(`/integrations/${service}/test`,json('POST'));
   setTestResult({service,message:serverText(result.message),ok:result.ok});
  }catch(err){setTestResult({service,message:onAuthError(err),ok:false});}finally{setBusy('');}
 }
 async function disconnect(service:Service){
  setBusy(service);setError('');setTestResult(null);
  try{
   await api<Settings>(`/integrations/${service}`,json('DELETE'));
   if(service==='cloudflare')setCfToken('');else{setRwToken('');setUrl('');}
   await onSaved(`${serviceNames[service]} отключён.`);
  }catch(err){setError(onAuthError(err));}finally{setBusy('');}
 }
 const testButton=(service:Service,configured:boolean)=><div className="integration-actions">
  <button type="button" className="button secondary" onClick={()=>void test(service)} disabled={!!busy||!configured}>{busy===service?<Spinner label="Проверка…"/>:<><Zap size={15}/>Проверить подключение</>}</button>
  {configured&&<Disconnect service={service} busy={!!busy} onConfirm={()=>void disconnect(service)}/>}
 </div>;

 return <div className="settings-workspace"><nav className="settings-nav" aria-label="Разделы настроек">
  {([{id:'integrations',label:'Интеграции',icon:Layers},{id:'ansible',label:'Ansible',icon:Server},{id:'notifications',label:'Уведомления',icon:Bell}] as const).map(({id,label,icon:Icon})=><a key={id} href={id==='integrations'?'#settings':`#settings/${id}`} aria-current={id===section?'page':undefined}><Icon size={16}/>{label}</a>)}
 </nav>
 <div hidden={section!=='integrations'}><form onSubmit={save}><div className="panel">
  <PanelHeading title="Интеграции" description="Токены не отображаются после сохранения"/>
  {error&&<ErrorBox message={error}/>}
  <IntegrationSection icon={<Cloud size={23}/>} iconClass="orange" title="Cloudflare" description="Управление DNS-only A-записями" configured={settings.cloudflare_configured}>
   <Field label="API Token" help="Нужны права Zone:Read и DNS:Edit для нужных зон. Пустое поле сохраняет текущий токен."><input type="password" autoComplete="new-password" value={cfToken} onChange={e=>setCfToken(e.target.value)} placeholder={settings.cloudflare_configured?'Токен сохранён · введите новый для замены':'Введите Cloudflare API Token'} disabled={!!busy}/></Field>
   <p className="settings-token-help"><a href="https://dash.cloudflare.com/profile/api-tokens" target="_blank" rel="noopener noreferrer" title="Откроется в новой вкладке">Создать API-токен в Cloudflare</a></p>
   {testButton('cloudflare',settings.cloudflare_configured)}
   {testResult?.service==='cloudflare'&&<TestResult result={testResult}/>}
  </IntegrationSection>
  <IntegrationSection icon={<Network size={23}/>} iconClass="brand-green" title="Remnawave" description="Импорт узлов и управление состоянием хостов" configured={settings.remnawave_configured}>
   <Field label="URL панели Remnawave" help="Адрес API вашей панели, например https://panel.example.com"><input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://panel.example.com" disabled={!!busy}/></Field>
   <Field label="API Token" help="Пустое поле сохраняет текущий токен. Для управления хостами нужны права чтения и изменения хостов."><input type="password" autoComplete="new-password" value={rwToken} onChange={e=>setRwToken(e.target.value)} placeholder={settings.remnawave_configured?'Токен сохранён · введите новый для замены':'Введите Remnawave API Token'} disabled={!!busy}/></Field>
   {testButton('remnawave',settings.remnawave_configured)}
   {testResult?.service==='remnawave'&&<TestResult result={testResult}/>}
  </IntegrationSection>
  <div className="settings-save"><span>Сначала сохраните новые токены, затем проверьте подключение.</span><button className="button primary" disabled={!!busy}>{busy==='save'?<Spinner label="Сохранение…"/>:<><Check size={17}/>Сохранить</>}</button></div>
 </div></form></div>
 <div hidden={section!=='ansible'}><AnsibleSettings revision={ansibleRevision} focused={section==='ansible'} onAuthError={onAuthError}/></div>
 <div hidden={section!=='notifications'}><NotificationsSettings onAuthError={onAuthError}/></div>
 </div>;
}
