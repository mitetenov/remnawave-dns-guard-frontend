import {useEffect,useRef,useState} from 'react';
import {ArrowDown,LoaderCircle,SlidersHorizontal,TriangleAlert,X} from 'lucide-react';
import {api} from './api';
import {eventsHash} from './navigation';
import type {GuardEvent,Pool,Target} from './types';
import {EventList} from './EventList';
import './events.css';

export {EventList};

export interface EventsRefresh {sequence:number;quiet:boolean}
interface EventPage {events:GuardEvent[];next_cursor:string|null}
interface EventJournal extends EventPage {showingHistory:boolean}

const emptyJournal:EventJournal={events:[],next_cursor:null,showingHistory:false};

const searchDelay=400;

// A calendar date from <input type="date"> at local midnight.
function dayStart(value:string){return new Date(`${value}T00:00:00`);}

function scopeFromHash(){
 const hash=window.location.hash;
 const prefix='#events?';
 const params=new URLSearchParams(hash.startsWith(prefix)?hash.slice(prefix.length):'');
 return {poolId:params.get('pool_id')??'',targetId:params.get('target_id')??''};
}

export function EventsPage({pools,onAuthError,refresh}:{pools:Pool[];onAuthError:(error:unknown)=>string;refresh:EventsRefresh}){
 const [scope,setScope]=useState(scopeFromHash);
 const [level,setLevel]=useState(''),[type,setType]=useState('');
 const [search,setSearch]=useState(''),[appliedSearch,setAppliedSearch]=useState('');
 const [from,setFrom]=useState(''),[to,setTo]=useState('');
 const [targets,setTargets]=useState<Target[]>([]);
 const [page,setPage]=useState<EventJournal>(emptyJournal);
 const [loading,setLoading]=useState(true),[loadingMore,setLoadingMore]=useState(false),[error,setError]=useState('');
 const previousPath=useRef('');
 const headRequest=useRef<AbortController|null>(null);
 const moreRequest=useRef<AbortController|null>(null);
 const historyOpened=useRef(false);

 function changeScope(poolId:string,targetId:string){
  setScope({poolId,targetId});
  window.location.hash=eventsHash(poolId,targetId);
 }

 useEffect(()=>{
  function readScope(){
   setScope(scopeFromHash());
  }
  window.addEventListener('hashchange',readScope);
  return()=>window.removeEventListener('hashchange',readScope);
 },[]);
 useEffect(()=>()=>moreRequest.current?.abort(),[]);
 // Search as the user types, without a request per keystroke.
 useEffect(()=>{
  const timer=window.setTimeout(()=>setAppliedSearch(search.trim()),searchDelay);
  return()=>window.clearTimeout(timer);
 },[search]);
 useEffect(()=>{
  setTargets([]);
  if(!scope.poolId)return;
  const controller=new AbortController();
  api<Target[]>(`/pools/${encodeURIComponent(scope.poolId)}/targets`,{signal:controller.signal})
   .then(items=>{if(!controller.signal.aborted)setTargets(items);})
   .catch(()=>{});
  return()=>controller.abort();
 },[scope.poolId]);

 const query=new URLSearchParams({limit:'100',paginated:'1'});
 if(level)query.set('level',level);
 if(type)query.set('type',type);
 if(scope.poolId)query.set('pool_id',scope.poolId);
 if(scope.targetId)query.set('target_id',scope.targetId);
 if(appliedSearch)query.set('q',appliedSearch);
 if(from)query.set('since',dayStart(from).toISOString());
 if(to){const end=dayStart(to);end.setDate(end.getDate()+1);query.set('until',end.toISOString());}
 const path=`/events?${query}`;

 useEffect(()=>{
  const changed=previousPath.current!==path;
  if(!changed&&refresh.quiet&&(historyOpened.current||moreRequest.current))return;
  previousPath.current=path;
  if(changed||!refresh.quiet){
   moreRequest.current?.abort();
   moreRequest.current=null;
   setLoadingMore(false);
   setLoading(true);
   setError('');
  }
  if(changed){
   historyOpened.current=false;
   setPage(emptyJournal);
  }
  const controller=new AbortController();
  headRequest.current=controller;
  api<EventPage>(path,{signal:controller.signal}).then(data=>{
   if(controller.signal.aborted)return;
   historyOpened.current=false;
   setPage({...data,showingHistory:false});
   setError('');
  }).catch(reason=>{
   if(!controller.signal.aborted)setError(onAuthError(reason));
  }).finally(()=>{
   if(headRequest.current===controller)headRequest.current=null;
   if(!controller.signal.aborted)setLoading(false);
  });
  return()=>controller.abort();
 },[path,onAuthError,refresh.sequence,refresh.quiet]);

 async function loadOlder(){
  if(!page.next_cursor||moreRequest.current)return;
  headRequest.current?.abort();
  const controller=new AbortController();
  moreRequest.current=controller;
  setLoadingMore(true);
  setError('');
  try{
   const data=await api<EventPage>(`${path}&cursor=${encodeURIComponent(page.next_cursor)}`,{signal:controller.signal});
   if(controller.signal.aborted)return;
   historyOpened.current=true;
   setPage(current=>{
    const seen=new Set(current.events.map(event=>event.id));
    return {events:[...current.events,...data.events.filter(event=>!seen.has(event.id))],next_cursor:data.next_cursor,showingHistory:true};
   });
  }catch(reason){
   if(!controller.signal.aborted)setError(onAuthError(reason));
  }finally{
   if(moreRequest.current===controller){
    moreRequest.current=null;
    setLoadingMore(false);
   }
  }
 }

 const hasPool=scope.poolId&&pools.some(pool=>pool.id===scope.poolId);

 return <div className="panel">
  <div className="panel-heading"><h2>Журнал</h2></div>
  <div className="filters">
   <SlidersHorizontal size={18} aria-hidden="true"/>
   <label className="sr-only" htmlFor="level-filter">Уровень</label>
   <select id="level-filter" value={level} onChange={e=>setLevel(e.target.value)}>
    <option value="">Все уровни</option>
    <option value="info">Информация</option>
    <option value="warning">Предупреждения</option>
    <option value="error">Ошибки</option>
   </select>
   <label className="sr-only" htmlFor="type-filter">Тип события</label>
   <select id="type-filter" value={type} onChange={e=>setType(e.target.value)}>
    <option value="">Все типы событий</option>
    <option value="check">Проверки</option>
    <option value="dns">DNS</option>
    <option value="manual">Действия пользователя</option>
    <option value="system">Система</option>
   </select>
   <label className="sr-only" htmlFor="pool-filter">Пул</label>
   <select id="pool-filter" value={scope.poolId} onChange={e=>changeScope(e.target.value,'')}>
    <option value="">Все пулы</option>
    {scope.poolId&&!hasPool&&<option value={scope.poolId}>Пул из ссылки</option>}
    {pools.map(pool=><option key={pool.id} value={pool.id}>{pool.name}</option>)}
   </select>
   <label className="sr-only" htmlFor="target-filter">Узел</label>
   <select id="target-filter" value={scope.targetId} disabled={!scope.poolId&&!scope.targetId} onChange={e=>changeScope(scope.poolId,e.target.value)}>
    <option value="">{scope.poolId?'Все узлы':'Сначала выберите пул'}</option>
    {scope.targetId&&!targets.some(target=>target.id===scope.targetId)&&<option value={scope.targetId}>Узел из ссылки</option>}
    {targets.map(target=><option key={target.id} value={target.id}>{target.name} · {target.ip}</option>)}
   </select>
   <label className="sr-only" htmlFor="event-search">Поиск по тексту</label>
   <input id="event-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Агент, IP или имя" title="Поиск по агенту, IP-адресу, имени узла или пула" maxLength={200}/>
   <span className="events-period">
    <label htmlFor="event-from">С</label>
    <input id="event-from" type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/>
    <label htmlFor="event-to">по</label>
    <input id="event-to" type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/>
   </span>
   {(level||type||scope.poolId||scope.targetId||search||from||to)&&<button className="button text" onClick={()=>{setLevel('');setType('');setSearch('');setAppliedSearch('');setFrom('');setTo('');changeScope('','');}}>Сбросить<X size={14}/></button>}
  </div>
  {error&&<div className="error-box" role="alert"><TriangleAlert size={18}/>{error}</div>}
  {!loading&&page.showingHistory&&<p className="events-history-note" role="status">Автообновление приостановлено. «Обновить» вернёт к новым событиям.</p>}
  <div aria-busy={loading||loadingMore}>
   {loading?<div className="panel-loading"><span className="loading-label"><LoaderCircle size={17} className="spin"/>Загрузка событий…</span></div>:
    error&&!page.events.length?null:
    scope.targetId&&!page.events.length?<div className="empty"><h3>Пока нет событий по этому узлу</h3><p>Проверьте выбранные фильтры и период.</p></div>:
    <EventList events={page.events} pools={pools}/>}
   {!loading&&page.next_cursor&&<div className="events-pagination">
    <button type="button" className="button secondary" onClick={()=>void loadOlder()} disabled={loadingMore}>
     {loadingMore?<><LoaderCircle size={16} className="spin"/>Загрузка событий…</>:<><ArrowDown size={16}/>Показать ещё</>}
    </button>
   </div>}
  </div>
 </div>;
}
