import {useState} from 'react';
import {ChevronDown,ChevronRight,Globe,KeyRound,Network,Pause,Play,Plus,Search,Settings2,Trash2} from 'lucide-react';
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

export function PoolTable(props:PoolTableProps){
 const {pools,onSelect,onCreate}=props;
 const [search,setSearch]=useState('');
 if(!pools.length)return <div className="empty"><Network size={26}/><h3>DNS-пулов пока нет</h3>
  <p>Создайте пул для DNS-имени, затем добавьте узлы и профиль проверки.</p>
  <button className="button secondary" onClick={onCreate}><Plus size={16}/>Создать DNS-пул</button></div>;
 const query=props.compact?'':search.trim().toLowerCase();
 const visible=pools.filter(pool=>!query||`${pool.name} ${pool.hostname}`.toLowerCase().includes(query));
 return <>
  {!props.compact&&<div className="pool-search"><label className="search-input"><Search size={16}/><input aria-label="Поиск пулов" placeholder="Название или DNS-имя" value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <span>{query?`Найдено: ${visible.length} из ${pools.length}`:`Всего пулов: ${pools.length}`}</span></div>}
  {visible.length?<table className="pool-directory"><thead><tr><th>Пул / DNS-имя</th><th>Активные узлы</th><th>Автоматизация</th>
   {!props.compact&&<th><span className="sr-only">Управление</span></th>}</tr></thead>
   <tbody>{visible.map(pool=><tr key={pool.id}>
    <td className="pool-identity"><button className="pool-name" onClick={()=>onSelect(pool)}>
     <span className="pool-symbol"><Globe size={18}/></span><span><strong>{pool.name}</strong><small className="mono">{pool.hostname}</small></span><ChevronRight size={15}/></button>
     {!pool.profile_configured&&<span className="profile-missing"><KeyRound size={12}/>Нет профиля</span>}</td>
    <td data-label="Активные узлы"><PoolTargetCount summary={pool.target_summary}/></td>
    <td data-label="Автоматизация"><span className={`badge ${pool.automation_enabled?'green':'amber'}`}><span className="badge-dot"/>{pool.automation_enabled?'Включена':'На паузе'}</span></td>
    {!props.compact&&<td className="pool-row-menu"><details><summary>Действия<ChevronDown size={14}/></summary>
     <div className="pool-row-buttons"><button onClick={()=>props.onEdit(pool)}><Settings2 size={15}/>Настройки пула</button>
      <button onClick={()=>props.onToggle(pool)} disabled={props.busy.has(pool.id)}>{pool.automation_enabled?<Pause size={15}/>:<Play size={15}/>} {pool.automation_enabled?'Приостановить':'Включить автоматизацию'}</button>
      <button className="danger-hover" aria-label="Удалить пул" onClick={()=>props.onDelete(pool)} disabled={props.busy.has(pool.id)}><Trash2 size={15}/>Удалить пул</button>
     </div></details></td>}
   </tr>)}</tbody></table>:<div className="empty"><h3>Пулы не найдены</h3><button className="button text" onClick={()=>setSearch('')}>Очистить поиск</button></div>}
 </>;
}
