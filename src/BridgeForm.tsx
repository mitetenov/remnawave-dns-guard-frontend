import {useEffect,useState,type FormEvent} from 'react';
import {api,json} from './api';
import {Modal} from './Modal';
import {isPublicIPv4} from './profile';
import type {BridgeAgent,BridgeConfig,Node,Target} from './types';
import {errorMessage} from './ui';

const MANUAL='__manual__';

function agentState(agent:BridgeAgent){return agent.online?agent.healthy?'в сети':'нет контрольной связи':'не в сети';}
export function bridgeAgentLabel(agent:BridgeAgent){return `${agent.id} · ${agent.address||'IP неизвестен'} · ${agentState(agent)}`;}

export function BridgeForm({target,onClose,onSaved}:{target:Target;onClose:()=>void;onSaved:()=>Promise<void>}){
 const [enabled,setEnabled]=useState(true);
 const [cfg,setCfg]=useState<BridgeConfig>(target.bridge?{...target.bridge,bridge_ip:target.bridge.bridge_ip??target.ip}:{agent_id:'',bridge_ip:'',server_ip:'',server_port:target.bridge_defaults?.port||443,ingress_port:target.bridge_defaults?.port||443,transport:target.bridge_defaults?.transport||'tcp'});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 const [agents,setAgents]=useState<BridgeAgent[]>([]),[agentsError,setAgentsError]=useState('');
 const [nodes,setNodes]=useState<Node[]>([]),[nodesError,setNodesError]=useState('');
 const [agentManual,setAgentManual]=useState(false),[serverManual,setServerManual]=useState(false);
 function change<K extends keyof BridgeConfig>(key:K,value:BridgeConfig[K]){setCfg(previous=>({...previous,[key]:value}));}
 const [initial]=useState(cfg);
 useEffect(()=>{
  let active=true;
  void Promise.allSettled([api<BridgeAgent[]>('/bridge/agents'),api<Node[]>('/remnawave/nodes')]).then(([agentResult,nodeResult])=>{
   if(!active)return;
   const loadedAgents=agentResult.status==='fulfilled'&&Array.isArray(agentResult.value)?agentResult.value:[];
   const loadedNodes=nodeResult.status==='fulfilled'&&Array.isArray(nodeResult.value)?nodeResult.value:[];
   if(agentResult.status==='rejected')setAgentsError(errorMessage(agentResult.reason));
   if(nodeResult.status==='rejected')setNodesError(errorMessage(nodeResult.reason));
   setAgents(loadedAgents);setNodes(loadedNodes);
   // The agent and server selects stay disabled while loading, so the initial values are still current.
   // A new diagnostic suggests the agent that runs on the bridge itself, at the target's IP.
   const local=!initial.agent_id?loadedAgents.filter(agent=>agent.address===target.ip):[];
   const agentID=local.length===1?local[0].id:initial.agent_id;
   const loadedServers=serverOptions(loadedNodes);
   setAgentManual(!loadedAgents.length||!!agentID&&!loadedAgents.some(agent=>agent.id===agentID));
   setServerManual(!loadedServers.length||!!initial.server_ip&&!loadedServers.some(node=>node.address===initial.server_ip));
   if(agentID!==initial.agent_id)change('agent_id',agentID);
   const address=loadedAgents.find(agent=>agent.id===agentID)?.address;
   if(!initial.bridge_ip&&address&&isPublicIPv4(address))change('bridge_ip',address);
   setLoading(false);
  });
  return()=>{active=false;};
 },[initial,target.ip]);
 const servers=serverOptions(nodes);
 const selectedAgent=agents.find(agent=>agent.id===cfg.agent_id);
 const selectedNode=servers.find(node=>node.address===cfg.server_ip);
 async function save(event:FormEvent){
  event.preventDefault();
  const {agent_id,server_ip,server_port,ingress_port,transport}=cfg,bridge_ip=(cfg.bridge_ip||'').trim();
  if(enabled&&!agent_id.trim()){setError('Выберите агент моста.');return;}
  if(enabled&&!isPublicIPv4(bridge_ip)){setError('Укажите публичный IPv4 моста.');return;}
  if(enabled&&!isPublicIPv4(server_ip.trim())){setError('Укажите публичный IPv4 конечного сервера.');return;}
  setBusy(true);setError('');
  try{
   await api(`/targets/${encodeURIComponent(target.id)}/bridge`,enabled?json('PUT',{agent_id:agent_id.trim(),bridge_ip,server_ip:server_ip.trim(),server_port,ingress_port,transport}):json('DELETE'));
   await onSaved();
  }catch(cause){setError(cause instanceof Error?cause.message:'Не удалось сохранить диагностику.');}
  finally{setBusy(false);}
 }
 return <Modal title="Диагностика моста" subtitle={target.name} onClose={onClose} busy={busy}>
  <form onSubmit={save}><div className="modal-body">
   {error&&<p role="alert" className="text-red">{error}</p>}
   {target.bridge&&<label className="checkbox-field"><input type="checkbox" checked={enabled} disabled={busy} onChange={e=>setEnabled(e.target.checked)}/>Проверять участки маршрута</label>}
   {enabled&&<>
    <label className="field"><span>Транспорт</span><select value={cfg.transport} disabled={busy} onChange={e=>change('transport',e.target.value as BridgeConfig['transport'])}><option value="tcp">TCP · VLESS / XHTTP</option><option value="udp">UDP · Hysteria2</option></select></label>
    <label className="field"><span>Порт входа NGINX на мосту</span><input type="number" min="1" max="65535" required disabled={busy} value={cfg.ingress_port||''} onChange={e=>change('ingress_port',Number(e.target.value))}/>{cfg.transport==='udp'&&<small>Настройте локальный ответ NGINX на UDP-пробу. <a href="https://github.com/mitetenov/remnawave-dns-guard-agent#nginx-bridge" target="_blank" rel="noreferrer">Инструкция для рабочего порта</a></small>}</label>
    <label className="field"><span>Агент на мосту</span>
     <select aria-label="Агент на мосту" required={!agentManual} disabled={busy||loading} value={loading?'':agentManual?MANUAL:cfg.agent_id} onChange={e=>{const manual=e.target.value===MANUAL;setAgentManual(manual);change('agent_id',manual?'':e.target.value);const address=agents.find(agent=>agent.id===e.target.value)?.address;if(address&&isPublicIPv4(address))change('bridge_ip',address);}}>
      <option value="">{loading?'Загрузка агентов…':'Выберите агент моста'}</option>
      {agents.map(agent=><option key={agent.id} value={agent.id}>{bridgeAgentLabel(agent)}</option>)}
      <option value={MANUAL}>Другой ID агента…</option>
     </select>
     {!agentManual&&selectedAgent&&<small>IP машины агента: <span className="mono">{selectedAgent.address||'неизвестен — агент ещё не опрашивал DNS Guard'}</span>{selectedAgent.address&&cfg.bridge_ip&&selectedAgent.address!==cfg.bridge_ip&&` · не совпадает с IP моста ${cfg.bridge_ip}`}</small>}
     {!agentManual&&!selectedAgent&&<small>Агенты с AGENT_ROLE=bridge появляются в списке после первого обращения к DNS Guard.</small>}
     {agentsError&&<small className="text-red">Список агентов загрузить не удалось: {agentsError}</small>}
    </label>
    {agentManual&&<label className="field"><span>ID агента на мосту</span><input required maxLength={100} pattern="[A-Za-z0-9_.\-]+" disabled={busy} value={cfg.agent_id} onChange={e=>change('agent_id',e.target.value)} placeholder="bridge-msk-01"/><small>Значение AGENT_ID агента с AGENT_ROLE=bridge на сервере NGINX.</small></label>}
    <label className="field"><span>IP моста</span><input required disabled={busy} value={cfg.bridge_ip||''} onChange={e=>change('bridge_ip',e.target.value)} placeholder="203.0.113.10"/><small>Публичный IPv4 сервера NGINX. Чекеры проверяют участок «чекер → мост» на этом адресе, а не на IP узла {target.ip}.</small></label>
    <label className="field"><span>Конечный сервер</span>
     <select aria-label="Конечный сервер" required={!serverManual} disabled={busy||loading} value={loading?'':serverManual?MANUAL:cfg.server_ip} onChange={e=>{const manual=e.target.value===MANUAL;setServerManual(manual);change('server_ip',manual?'':e.target.value);}}>
      <option value="">{loading?'Загрузка узлов Remnawave…':'Выберите узел Remnawave'}</option>
      {servers.map(node=><option key={node.address} value={node.address}>{node.name} · {node.address}{node.is_connected?'':' · не подключён'}</option>)}
      <option value={MANUAL}>Другой IPv4 вручную…</option>
     </select>
     {!serverManual&&selectedNode&&<small>IPv4 конечного сервера: <span className="mono">{selectedNode.address}</span></small>}
     {!loading&&!nodesError&&nodes.length>servers.length&&<small>Узлы с hostname или непубличным адресом в списке не показаны: укажите их IPv4 вручную.</small>}
     {nodesError&&<small className="text-red">Узлы Remnawave загрузить не удалось: {nodesError}</small>}
    </label>
    <div className="form-grid">{serverManual&&<label className="field"><span>IPv4 конечного сервера</span><input required disabled={busy} value={cfg.server_ip} onChange={e=>change('server_ip',e.target.value)}/></label>}
     <label className="field"><span>Порт конечного сервера</span><input type="number" required min="1" max="65535" disabled={busy} value={cfg.server_port||''} onChange={e=>change('server_port',Number(e.target.value))}/></label></div>
   </>}
  </div><div className="modal-footer"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Отмена</button><button className="button primary" disabled={busy||enabled&&loading}>Сохранить</button></div></form>
 </Modal>;
}

// Only nodes with a public IPv4 address can be a bridge upstream; one entry per address.
function serverOptions(nodes:Node[]){
 const seen=new Set<string>();
 return nodes.map(node=>({...node,address:node.address.trim()})).filter(node=>{if(!isPublicIPv4(node.address)||seen.has(node.address))return false;seen.add(node.address);return true;});
}
