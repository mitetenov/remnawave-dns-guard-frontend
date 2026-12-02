import type {BridgeObservation,Pool,Target} from './types';
import {TargetChecks} from './TargetChecks';

const reasons:Record<string,string>={
 timeout:'Таймаут',connection_refused:'Соединение отклонено',connection_failed:'Ошибка соединения',
 unexpected_reply:'Неожиданный ответ',control_unhealthy:'Нет контрольной связи',
 agent_update_required:'Нужен агент 1.9+',offline:'Чекер вне сети',
};
const formatTime=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});

function Observation({value}:{value:BridgeObservation}){
 const reason=value.reason&&reasons[value.reason];
 let text=reason||'Ожидает проверки',tone='';
 if(value.fresh&&value.outcome==='success'){text='Доступен';tone='text-green';}
 else if(value.fresh&&value.outcome==='failure'){text=reason||'Сбой';tone='text-red';}
 else if(!value.fresh&&value.checked_at&&!['control_unhealthy','offline','agent_update_required'].includes(value.reason||'')){text='Нет свежих данных';}
 return <div><span className={tone}>{text}</span>{value.checked_at&&<time dateTime={value.checked_at}> · {formatTime.format(new Date(value.checked_at))}</time>}</div>;
}

export function BridgePath({target,pool,disabled,onConfigure}:{target:Target;pool:Pool;disabled:boolean;onConfigure:()=>void}){
 const bridge=target.bridge;
 const endToEnd=target.manual_enabled&&target.probe_fresh;
 const failed=endToEnd&&target.failures>0;
 const paused=!target.manual_enabled||target.dns_pending_action==='replace_ip';
 return <section className="bridge-path" aria-label="Доступность моста">
  <div><h4>Сеть пользователя → мост</h4>
   {bridge?<><small>{target.ip}:{bridge.ingress_port} · {bridge.transport.toUpperCase()}</small>
    {paused?'Проверки приостановлены':bridge.ingress.length?bridge.ingress.map(check=><div key={check.agent_id}><strong>{check.agent_id} · напрямую</strong><Observation value={check}/></div>):'Нет чекеров с прямым маршрутом'}
   </>:'Не настроено'}</div>
  <div><h4>Мост → сервер</h4>
   {bridge?<><small>{bridge.server_ip}:{bridge.server_port} · {bridge.transport.toUpperCase()}</small>
    <strong>{bridge.agent_id}</strong>
    {paused?'Проверки приостановлены':!bridge.observer_online?'Нет связи с агентом моста':!bridge.observer_healthy?'Нет контрольной связи':bridge.upstream?<Observation value={bridge.upstream}/>:'Ожидает проверки'}
   </>:'Не настроено'}</div>
  <div><h4>Сквозная проверка</h4>
   <span className={paused?'':failed?'text-red':endToEnd?'text-green':''}>{paused?'Проверки приостановлены':failed?'Сбой':endToEnd?'Доступен':target.last_checked_at?'Нет свежего результата':'Ожидает проверки'}</span>
   <TargetChecks target={target} pool={pool}/>
  </div>
  <button className="button text" type="button" disabled={disabled} onClick={onConfigure}>Настроить диагностику</button>
 </section>;
}
