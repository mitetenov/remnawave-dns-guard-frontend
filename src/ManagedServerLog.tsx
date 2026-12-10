import {useEffect,useRef,useState} from 'react';
import {Copy,LoaderCircle,TriangleAlert} from 'lucide-react';
import {api} from './api';
import {Modal} from './Modal';
import type {ManagedServer} from './ManagedServerForm';

type ReportError=(error:unknown)=>string;

interface RunLog {
 run_status:ManagedServer['run_status'];
 log:string;
}

const failure=/^(fatal|failed): \[|UNREACHABLE!|^ERROR!|^\[ERROR\]: |^DNS Guard: /;
const task=/^(TASK|RUNNING HANDLER) \[/;

/** The first failure, its message and the task that was running when it happened. */
export function runFailure(log:string){
 const lines=log.split('\n');
 const index=lines.findIndex(line=>failure.test(line));
 if(index<0)return null;
 const current=lines.slice(0,index).reverse().find(line=>task.test(line));
 let line=lines[index];
 if(line.endsWith('{')){
  // A multi-line result: show its "msg" instead of the opening brace.
  const end=lines.findIndex((item,position)=>position>index&&item.startsWith('}'));
  const message=lines.slice(index+1,end<0?undefined:end).map(item=>/^\s*"msg": "(.*)",?$/.exec(item)?.[1]).find(Boolean);
  if(message)line=`${line.slice(0,-1).trimEnd()} ${message.replace(/\\"/g,'"')}`;
 }
 return {task:current?.replace(/\s\*+$/,'')??null,line};
}

function lineClass(line:string){
 if(failure.test(line))return 'log-error';
 if(task.test(line)||line.startsWith('PLAY '))return 'log-task';
 if(line.startsWith('changed:'))return 'log-changed';
 if(line.startsWith('ok:'))return 'log-ok';
 if(line.startsWith('skipping:')||line.startsWith('included:'))return 'log-muted';
 return undefined;
}

export function ManagedServerLog({server,title,onClose,onAuthError}:{server:ManagedServer;title:string;onClose:()=>void;onAuthError:ReportError}){
 const [data,setData]=useState<RunLog|null>(null);
 const [error,setError]=useState('');
 const [copied,setCopied]=useState(false);
 const output=useRef<HTMLPreElement>(null);
 const follow=useRef(true);
 const running=(data?.run_status??server.run_status)==='running';

 useEffect(()=>{
  let request=new AbortController();
  const load=()=>{
   request.abort();
   request=new AbortController();
   const current=request;
   api<RunLog>(`/servers/${encodeURIComponent(server.id)}/log`,{signal:current.signal}).then(value=>{
    if(!current.signal.aborted){setData(value);setError('');}
   }).catch(error=>{if(!current.signal.aborted)setError(onAuthError(error));});
  };
  load();
  if(!running)return()=>request.abort();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},2000);
  return()=>{window.clearInterval(timer);request.abort();};
 },[server.id,running,onAuthError]);

 useEffect(()=>{
  const element=output.current;
  if(element&&follow.current)element.scrollTop=element.scrollHeight;
 },[data?.log]);

 const log=data?.log??'';
 const failed=runFailure(log);
 async function copy(){
  try{await navigator.clipboard.writeText(log);setCopied(true);}
  catch{setError('Не удалось скопировать журнал. Выделите текст вручную.');}
 }
 return <Modal title="Журнал Ansible" subtitle={title} onClose={onClose} wide>
  <div className="modal-body managed-log-body">
   {error&&<div className="error-box" role="alert"><TriangleAlert size={17}/><span>{error}</span></div>}
   {failed&&<div className="error-box managed-log-failure" role="alert"><TriangleAlert size={17}/><span>
    {failed.task?<><strong>Ошибка в задаче:</strong> <code>{failed.task}</code><br/></>:null}<code>{failed.line}</code>
   </span></div>}
   {running&&<p className="loading-label managed-log-status" role="status"><LoaderCircle className="spin" size={16}/>Выполняется — журнал обновляется каждые 2 секунды.</p>}
   {!data&&!error&&<p className="loading-label" role="status"><LoaderCircle className="spin" size={16}/>Загрузка журнала…</p>}
   {data&&!log&&<p className="field-help">{running?'Ansible ещё ничего не вывел.':'Журнал этого запуска не сохранён. Он появится после следующего запуска.'}</p>}
   {!!log&&<pre ref={output} className="managed-log" tabIndex={0} aria-label="Вывод Ansible"
    onScroll={event=>{const element=event.currentTarget;follow.current=element.scrollHeight-element.scrollTop-element.clientHeight<40;}}>
    {log.replace(/\n$/,'').split('\n').map((line,index)=><span key={index} className={lineClass(line)}>{line}{'\n'}</span>)}
   </pre>}
  </div>
  <div className="modal-footer">
   {!!log&&<button type="button" className="button secondary" onClick={copy}><Copy size={16}/>{copied?'Скопировано':'Скопировать'}</button>}
   <button type="button" className="button primary" onClick={onClose}>Закрыть</button>
  </div>
 </Modal>;
}
