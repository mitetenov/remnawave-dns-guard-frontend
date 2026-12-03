import {Activity,BookOpen,Network,Radio,Server,Settings2} from 'lucide-react';
import {pageNames,type Page} from './navigation';

export const workspaceGroups=[
 {label:'Мониторинг',items:[{page:'overview',icon:Activity},{page:'events',icon:BookOpen}]},
 {label:'Инфраструктура',items:[{page:'pools',icon:Network},{page:'servers',icon:Server},{page:'agents',icon:Radio}]},
 {label:'Администрирование',items:[{page:'settings',icon:Settings2}]},
] as const;

interface NavProps {
 page:Page;
 pools?:number;
 agents?:number;
 navigate:(path:string)=>void;
}

export function WorkspaceNav({page,pools,agents,navigate}:NavProps){
 return <nav className="workspace-nav" aria-label="Основная навигация">
  {workspaceGroups.map(group=><div className="nav-group" key={group.label}>
   <h2>{group.label}</h2>
   {group.items.map(({page:id,icon:Icon})=>{
    const count=id==='pools'?pools:id==='agents'?agents:undefined;
    return <a key={id} href={`#${id}`} className={`nav-item ${id===page?'active':''}`} aria-current={id===page?'page':undefined}
     onClick={event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();navigate(id);
     }}>
     <Icon size={18} aria-hidden="true"/><span>{pageNames[id]}</span>
     {count!==undefined&&<span className="nav-count">{count}</span>}
    </a>;
   })}
  </div>)}
 </nav>;
}
