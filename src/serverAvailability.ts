import {useCallback,useEffect,useState} from 'react';
import {api} from './api';
import type {ManagedServer} from './ManagedServerForm';

export interface ServerAvailability {
 // null: the check itself failed, so nothing is known about the server.
 available:boolean|null;
 error:string|null;
 // The port SSH answers on now; the backend follows a playbook that moves it.
 port?:number;
}

const refreshInterval=60_000;
// An unreachable server holds its request until the SSH timeout; the rest of the panel needs free connections.
const parallelChecks=3;

export function useServerAvailability(servers:ManagedServer[]|null,loading:boolean,setPort:(id:string,port:number)=>void,onAuthError:(error:unknown)=>string){
 const [results,setResults]=useState<Readonly<Record<string,ServerAvailability>>>({});
 const [round,setRound]=useState(0);
 const recheck=useCallback(()=>setRound(value=>value+1),[]);
 // Sorted, because saving a server moves it to the top. A finished run may have changed SSH access.
 const checked=(servers??[]).map(server=>`${server.id} ${server.run_status==='running'}`).sort().join('\n');

 useEffect(()=>{
  // The refresh button reloads the list; the checks start again once it has loaded.
  if(!checked||loading)return;
  const ids=checked.split('\n').map(line=>line.split(' ')[0]);
  const request=new AbortController();
  let busy=false;
  async function checkAll(){
   if(busy||document.visibilityState!=='visible')return;
   busy=true;
   const queue=[...ids];
   await Promise.all(Array.from({length:parallelChecks},async()=>{
    for(let id=queue.shift();id!==undefined&&!request.signal.aborted;id=queue.shift()){
     let result:ServerAvailability;
     try{result=await api<ServerAvailability>(`/servers/${encodeURIComponent(id)}/ssh`,{signal:request.signal});}
     catch(error){
      if(request.signal.aborted)return;
      result={available:null,error:onAuthError(error)};
     }
     if(request.signal.aborted)return;
     const key=id;
     if(result.port)setPort(id,result.port);
     setResults(previous=>({...previous,[key]:result}));
    }
   }));
   busy=false;
  }
  const check=()=>void checkAll();
  check();
  const timer=window.setInterval(check,refreshInterval);
  document.addEventListener('visibilitychange',check);
  return()=>{request.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',check);};
 },[checked,loading,round,setPort,onAuthError]);

 return {results,recheck};
}
