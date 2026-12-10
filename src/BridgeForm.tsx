import {useState,type FormEvent} from 'react';
import {api,json} from './api';
import {Modal} from './Modal';
import {isPublicIPv4} from './profile';
import type {BridgeConfig,Target} from './types';

export function BridgeForm({target,onClose,onSaved}:{target:Target;onClose:()=>void;onSaved:()=>Promise<void>}){
 const [enabled,setEnabled]=useState(true);
 const [cfg,setCfg]=useState<BridgeConfig>(target.bridge||{agent_id:'',server_ip:'',server_port:target.bridge_defaults?.port||443,ingress_port:target.bridge_defaults?.port||443,transport:target.bridge_defaults?.transport||'tcp'});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 function change<K extends keyof BridgeConfig>(key:K,value:BridgeConfig[K]){setCfg(previous=>({...previous,[key]:value}));}
 async function save(event:FormEvent){
  event.preventDefault();
  const {agent_id,server_ip,server_port,ingress_port,transport}=cfg;
  if(enabled&&!isPublicIPv4(server_ip.trim())){setError('Укажите публичный IPv4 конечного сервера.');return;}
  setBusy(true);setError('');
  try{
   await api(`/targets/${encodeURIComponent(target.id)}/bridge`,enabled?json('PUT',{agent_id:agent_id.trim(),server_ip:server_ip.trim(),server_port,ingress_port,transport}):json('DELETE'));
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
    <label className="field"><span>Порт входа NGINX на {target.ip}</span><input type="number" min="1" max="65535" required disabled={busy} value={cfg.ingress_port||''} onChange={e=>change('ingress_port',Number(e.target.value))}/>{cfg.transport==='udp'&&<small>Настройте локальный ответ NGINX на UDP-пробу. <a href="https://github.com/mitetenov/remnawave-dns-guard-agent#nginx-bridge" target="_blank" rel="noreferrer">Инструкция для рабочего порта</a></small>}</label>
    <label className="field"><span>ID агента на мосту</span><input required maxLength={100} pattern="[A-Za-z0-9_.\-]+" disabled={busy} value={cfg.agent_id} onChange={e=>change('agent_id',e.target.value)} placeholder="bridge-msk-01"/><small>Значение AGENT_ID агента с AGENT_ROLE=bridge на сервере NGINX.</small></label>
    <div className="form-grid"><label className="field"><span>IPv4 конечного сервера</span><input required disabled={busy} value={cfg.server_ip} onChange={e=>change('server_ip',e.target.value)}/></label>
     <label className="field"><span>Порт конечного сервера</span><input type="number" required min="1" max="65535" disabled={busy} value={cfg.server_port||''} onChange={e=>change('server_port',Number(e.target.value))}/></label></div>
   </>}
  </div><div className="modal-footer"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>Отмена</button><button className="button primary" disabled={busy}>Сохранить</button></div></form>
 </Modal>;
}
