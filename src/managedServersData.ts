import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from './api';
import type {ManagedServer} from './ManagedServerForm';

type ReportError=(error:unknown)=>string;

export function useManagedServers(active:boolean,onAuthError:ReportError){
 const [servers,setServers]=useState<ManagedServer[]|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const pending=useRef<AbortController|null>(null);
 const reload=useCallback(async (quiet=false)=>{
  if(!active)return;
  pending.current?.abort();
  const request=new AbortController();
  pending.current=request;
  if(!quiet)setLoading(true);
  try{
   const value=await api<ManagedServer[]>('/servers',{signal:request.signal});
   if(!request.signal.aborted){setServers(value);setError('');}
  }catch(error){if(!request.signal.aborted)setError(onAuthError(error));}
  finally{if(!request.signal.aborted){pending.current=null;setLoading(false);}}
 },[active,onAuthError]);

 useEffect(()=>{
  if(active)void reload();
  else{setServers(null);setError('');setLoading(false);}
  return()=>pending.current?.abort();
 },[active,reload]);

 const running=servers?.some(server=>server.run_status==='running');
 useEffect(()=>{
  if(!active||!running)return;
  const timer=window.setInterval(()=>{if(!pending.current&&document.visibilityState==='visible')void reload(true);},2500);
  return()=>window.clearInterval(timer);
 },[active,running,reload]);

 function save(server:ManagedServer){
  pending.current?.abort();
  pending.current=null;
  setServers(previous=>[server,...(previous??[]).filter(item=>item.id!==server.id)]);
  setLoading(false);
 }
 function remove(id:string){
  pending.current?.abort();
  pending.current=null;
  setServers(previous=>(previous??[]).filter(item=>item.id!==id));
  setLoading(false);
 }
 const setPort=useCallback((id:string,port:number)=>setServers(previous=>
  previous?.some(item=>item.id===id&&item.port!==port)?previous.map(item=>item.id===id?{...item,port}:item):previous),[]);
 return {servers,loading,error,reload,save,remove,setPort};
}
