import type {Zone} from './types';

export function matchingZone(hostname:string,zones:Zone[]):Zone|undefined {
 const host=hostname.trim().toLowerCase().replace(/\.$/,'');
 let match:Zone|undefined;
 let longest=0;
 for(const zone of zones){
  const name=zone.name.toLowerCase().replace(/\.$/,'');
  if(name.length>longest&&(host===name||host.endsWith(`.${name}`))){
   match=zone;
   longest=name.length;
  }
 }
 return match;
}
