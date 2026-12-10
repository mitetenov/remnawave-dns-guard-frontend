import {Activity,Globe,Info,Settings2,Terminal,TriangleAlert} from 'lucide-react';
import {eventsHash,poolHash} from './navigation';
import {serverText} from './serverText';
import type {GuardEvent,Pool} from './types';
import './events.css';

const eventDate=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const eventTypes={check:'Проверка',dns:'DNS',manual:'Вручную',system:'Система'} as const;
const eventLevels={info:'Информация',warning:'Предупреждение',error:'Ошибка'} as const;

export function EventList({events,pools,compact=false}:{events:GuardEvent[];pools:Pool[];compact?:boolean}){
 if(!events.length)return <div className="empty"><div className="empty-icon"><Terminal size={27}/></div><h3>Пока нет событий</h3><p>Здесь появятся результаты проверок, изменения DNS и действия администратора.</p></div>;
 const poolNames=new Map(pools.map(pool=>[pool.id,pool.name]));
 return <div className={`event-list ${compact?'compact':''}`}>
  {events.map(event=><article className="event" key={event.id}>
   <span className={`event-icon ${event.level}`} aria-hidden="true">
    {event.level==='error'?<TriangleAlert size={17}/>:event.type==='dns'?<Globe size={17}/>:event.type==='check'?<Activity size={17}/>:event.type==='manual'?<Settings2 size={17}/>:<Info size={17}/>}
   </span>
   <div className="event-main">
    <div className="event-message">{serverText(event.message)}</div>
    <div className="event-meta">
     <span className={`level-label ${event.level}`}>{eventLevels[event.level]}</span><span>·</span><span>{eventTypes[event.type]}</span>
     {event.pool_id&&<><span>·</span><span>{poolNames.get(event.pool_id)||'Пул удалён'}</span></>}
     {event.pool_id&&event.target_id&&<><span>·</span><a href={poolHash(event.pool_id,event.target_id)}>Открыть узел</a></>}
     {!compact&&event.target_id&&<><span>·</span><a href={eventsHash(event.pool_id??undefined,event.target_id)}>События узла</a></>}
    </div>
   </div>
   <time dateTime={event.created_at}>{eventDate.format(new Date(event.created_at))}</time>
  </article>)}
 </div>;
}
