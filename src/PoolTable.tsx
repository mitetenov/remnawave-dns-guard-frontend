import {useState} from 'react';
import {ChevronDown,ChevronRight,Globe,KeyRound,Network,Pause,Play,Plus,Search,Settings2,Trash2,TriangleAlert} from 'lucide-react';
import type {Pool} from './types';
import {PoolTargetCount} from './PoolTargetCount';

interface CommonProps {
 pools:Pool[];
 onSelect:(pool:Pool)=>void;
 onCreate:()=>void;
}
type PoolTableProps=CommonProps&({compact:true}|{
 compact?:false;
 onEdit:(pool:Pool)=>void;
 onToggle:(pool:Pool)=>void;
 onDelete:(pool:Pool)=>void;
 busy:Set<string>;
});

const overviewLimit=5;

function poolAlert(pool:Pool){
 if(pool.dns_error)return 'Ошибка DNS';
 if(pool.remnawave_error)return 'Ошибка Remnawave';
 if(pool.dns_drift_count>0)return 'Расхождение с DNS';
 switch(pool.target_summary?.status){
  case 'excluded': return 'Нет активных узлов в DNS';
  case 'protected': return 'Защита последней A-записи';
  case 'suspect': return 'Узел под подозрением';
  case 'stale': return 'Нет свежих проверок';
  default: return '';
 }
}

export function PoolTable(props:PoolTableProps){
 const {pools,onSelect,onCreate}=props;
 const [search,setSearch]=useState('');
 if(!pools.length)return <div className="empty"><Network size={26}/><h3>DNS-пулов пока нет</h3>
  <p>Создайте пул для DNS-имени, затем добавьте узлы и профиль проверки.</p>
  <button className="button secondary" onClick={onCreate}><Plus size={16}/>Создать DNS-пул</button></div>;
 const query=props.compact?'':search.trim().toLowerCase();
 const matches=pools.filter(pool=>!query||`${pool.name} ${pool.hostname}`.toLowerCase().includes(query))
  .map(pool=>({pool,alert:poolAlert(pool)}));
 const visible=props.compact
  ? matches.sort((a,b)=>Number(!!b.alert)-Number(!!a.alert)).slice(0,overviewLimit)
  : matches;
 return <>
  {!props.compact&&<div className="pool-search"><label className="search-input"><Search size={16}/><input aria-label="Поиск пулов" placeholder="Название или DNS-имя" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <span>{query?`Найдено: ${visible.length} из ${pools.length}`:`Всего пулов: ${pools.length}`}</span></div>}
  {visible.length?<table className="pool-directory"><thead><tr><th>Пул / DNS-имя</th><th>Активные узлы</th><th>Автоматизация</th>
   {!props.compact&&<th><span className="sr-only">Управление</span></th>}</tr></thead>
   <tbody>{visible.map(({pool,alert})=><tr key={pool.id}>
    <td className="pool-identity"><button className="pool-name" onClick={()=>onSelect(pool)}>
     <span className="pool-symbol"><Globe size={18}/></span><span><strong>{pool.name}</strong><small className="mono">{pool.hostname}</small></span><ChevronRight size={15}/></button>
     {alert&&<span className="pool-alert"><TriangleAlert size={13}/>{alert}</span>}
     {!pool.profile_configured&&<span className="profile-missing"><KeyRound size={12}/>Нет профиля</span>}</td>
    <td data-label="Активные узлы"><PoolTargetCount summary={pool.target_summary}/></td>
    <td data-label="Автоматизация"><span className={`badge ${pool.automation_enabled?'green':'amber'}`}><span className="badge-dot"/>{pool.automation_enabled?'Включена':'На паузе'}</span></td>
    {!props.compact&&<td className="pool-row-menu"><details><summary>Действия<ChevronDown size={14}/></summary>
     <div className="pool-row-buttons"><button onClick={()=>props.onEdit(pool)}><Settings2 size={15}/>Настройки пула</button>
      <button onClick={()=>props.onToggle(pool)} disabled={props.busy.has(pool.id)}>{pool.automation_enabled?<Pause size={15}/>:<Play size={15}/>} {pool.automation_enabled?'Приостановить':'Включить автоматизацию'}</button>
      <button className="danger-hover" aria-label="Удалить пул" onClick={()=>props.onDelete(pool)} disabled={props.busy.has(pool.id)}><Trash2 size={15}/>Удалить пул</button>
     </div></details></td>}
   </tr>)}</tbody></table>:<div className="empty"><h3>Пулы не найдены</h3><button className="button text" onClick={()=>setSearch('')}>Очистить поиск</button></div>}
  {props.compact&&pools.length>overviewLimit&&<div className="pool-list-limit">Показано {overviewLimit} из {pools.length}. Пулы с предупреждениями показаны первыми.</div>}
 </>;
}
