import {useState} from 'react';
import {Cable, Check, Ellipsis, Monitor, Server, X} from 'lucide-react';
import type {BridgeHealth, BridgeObservation, Pool, Target} from './types';
import {TargetChecks} from './TargetChecks';

const reasons: Record<string, string> = {
 timeout: 'Таймаут', connection_refused: 'Соединение отклонено', connection_failed: 'Ошибка соединения',
 unexpected_reply: 'Неожиданный ответ', control_unhealthy: 'Нет контрольной связи', offline: 'Чекер вне сети',
};
const formatTime = new Intl.DateTimeFormat('ru-RU', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'});

type Leg = 'ingress' | 'upstream' | 'direct_node';
const legNames = {ingress:'Чекер → мост', upstream:'Мост → нода', direct_node:'Чекер → нода напрямую'};

function connection(leg: Leg, value?: BridgeObservation | null, unavailable?: string) {
 let tone: 'up' | 'down' | 'unknown' = 'unknown';
 let reason = unavailable || 'Ожидает проверки';
 if (!unavailable && value) {
  if (value.reason === 'agent_update_required') reason = leg === 'direct_node' ? 'Нужен чекер 1.10+' : 'Нужен чекер 1.9+';
  else if (value.reason === 'offline' || value.reason === 'control_unhealthy') reason = reasons[value.reason];
  else if (!value.fresh && value.checked_at) reason = 'Нет свежих данных';
  else if (value.fresh && value.outcome === 'success') { tone = 'up'; reason = 'Есть связь'; }
  else if (value.fresh && value.outcome === 'failure') { tone = 'down'; reason = reasons[value.reason || ''] || 'Нет связи'; }
 }
 const status = tone === 'up' ? 'Есть связь' : tone === 'down' ? 'Нет связи' : 'Нет данных';
 return {leg, tone, status, reason, checkedAt: value?.checked_at};
}

function ConnectionLine({edge}: {edge: ReturnType<typeof connection>}) {
 const Icon = edge.tone === 'up' ? Check : edge.tone === 'down' ? X : Ellipsis;
 const label = [legNames[edge.leg], edge.status, edge.reason === edge.status ? '' : edge.reason].filter(Boolean).join(' · ');
 return <div className={`connection-line ${edge.leg} ${edge.tone}`} role="img" aria-label={label} title={label}>
  <span className="connection-label" aria-hidden="true"><Icon size={13} strokeWidth={2.6}/>
   {edge.leg === 'direct_node' && <span>Напрямую</span>}<span className="connection-status">{edge.status}</span>
  </span>
 </div>;
}

function BridgeDiagram({bridge, ip, paused}: {bridge: BridgeHealth; ip: string; paused: boolean}) {
 const [selected, setSelected] = useState('');
 const checker = bridge.ingress.find(item => item.agent_id === selected) ?? bridge.ingress[0];
 const direct = bridge.direct_node?.find(item => item.agent_id === checker?.agent_id);
 const pause = paused ? 'Проверки приостановлены' : undefined;
 const checkerUnavailable = pause || (!checker ? 'Нет чекеров с прямым маршрутом' : undefined);
 const observerUnavailable = pause || (!bridge.observer_online ? 'Нет связи с агентом моста' : !bridge.observer_healthy ? 'Нет контрольной связи' : undefined);
 const edges = [
  connection('ingress', checker, checkerUnavailable),
  connection('upstream', bridge.upstream, observerUnavailable),
  connection('direct_node', direct, checkerUnavailable),
 ];
 const nodes = [
  {name:'Чекер', icon:Monitor, detail:checker?.agent_id || 'Нет чекеров'},
  {name:'Мост', icon:Cable, detail:bridge.bridge_ip ?? ip, port:bridge.ingress_port, agent:bridge.agent_id},
  {name:'Нода', icon:Server, detail:bridge.server_ip, port:bridge.server_port},
 ];
 return <div className="bridge-diagram">
  <div className="bridge-diagram-heading">
   <h4>Схема соединений <small>{bridge.transport.toUpperCase()}</small></h4>
   {bridge.ingress.length > 1 && <label className="bridge-network">Сеть чекера
    <select value={checker.agent_id} onChange={event => setSelected(event.target.value)}>
     {bridge.ingress.map(item => <option key={item.agent_id} value={item.agent_id}>{item.agent_id}</option>)}
    </select>
   </label>}
  </div>
  <div className="bridge-map">
   {edges.map(edge => <ConnectionLine key={edge.leg} edge={edge}/>)}
   {nodes.map(({name, icon:Icon, detail, port, agent}) => <div className="bridge-node" key={name}>
    <span className="bridge-node-icon"><Icon size={19} aria-hidden="true"/></span>
    <strong>{name}</strong><small>{detail}{port && <><wbr/><span className="bridge-port">:{port}</span></>}</small>{agent && <small>{agent}</small>}
   </div>)}
  </div>
  <details className="bridge-details"><summary>Подробности соединений</summary>
   <dl>{edges.map(edge => <div key={edge.leg}><dt>{legNames[edge.leg]}</dt>
    <dd className={edge.tone}>{edge.reason}{edge.checkedAt && <time dateTime={edge.checkedAt}>{formatTime.format(new Date(edge.checkedAt))}</time>}</dd>
   </div>)}</dl>
  </details>
 </div>;
}

export function BridgePath({target,pool,disabled,onConfigure}:{target:Target;pool:Pool;disabled:boolean;onConfigure:()=>void}) {
 const paused = !target.manual_enabled || target.dns_pending_action === 'replace_ip';
 const fresh = !paused && target.probe_fresh;
 const failed = fresh && target.failures > 0;
 return <section className="bridge-path" aria-label="Доступность моста">
  {target.bridge ? <BridgeDiagram bridge={target.bridge} ip={target.ip} paused={paused}/> : <p>Диагностика моста не настроена</p>}
  <div className="bridge-footer">
   <div><h4>{target.bridge ? 'Сквозная проверка через мост' : 'Сквозная проверка'}</h4>
    <span className={failed ? 'text-red' : fresh ? 'text-green' : ''}>{paused ? 'Проверки приостановлены' : failed ? 'Сбой' : fresh ? 'Доступен' : target.last_checked_at ? 'Нет свежего результата' : 'Ожидает проверки'}</span>
    <TargetChecks target={target} pool={pool}/>
   </div>
   <button className="button text" type="button" disabled={disabled} onClick={onConfigure}>Настроить диагностику</button>
  </div>
 </section>;
}
