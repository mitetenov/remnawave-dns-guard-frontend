import type {ReactNode} from 'react';
import {LoaderCircle,Network,TriangleAlert} from 'lucide-react';

export function date(value:string|null){return value?new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date(value)):'Ещё не было';}
export function errorMessage(error:unknown){return error instanceof Error?error.message:'Не удалось выполнить действие. Попробуйте ещё раз.';}
export function IconButton({children,label,onClick,disabled=false,className=''}:{children:ReactNode;label:string;onClick:()=>void;disabled?:boolean;className?:string}){return <button className={`icon-button ${className}`} title={label} aria-label={label} onClick={onClick} disabled={disabled}>{children}</button>}
export function Badge({children,tone='muted'}:{children:ReactNode;tone?:string}){return <span className={`badge ${tone}`}><span className="badge-dot"/>{children}</span>}
export function Empty({icon=<Network size={28}/>,title,description,action}:{icon?:ReactNode;title:string;description:string;action?:ReactNode}){return <div className="empty"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{description}</p>{action}</div>}
export function ErrorBox({message}:{message:string}){return <div className="error-box" role="alert"><TriangleAlert size={18}/><span>{message}</span></div>}
export function Spinner({label='Загрузка…'}:{label?:string}){return <span className="loading-label"><LoaderCircle className="spin" size={17}/>{label}</span>}
export function Field({label,help,children}:{label:string;help?:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}{help&&<small>{help}</small>}</label>}
export function PanelHeading({title,description,action}:{title:string;description?:string;action?:ReactNode}){return <div className="panel-heading"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</div>}
