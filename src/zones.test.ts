import {describe,expect,it} from 'vitest';
import {matchingZone} from './zones';

const parent={id:'parent',name:'example.org'};
const child={id:'child',name:'ru.example.org'};
describe('Cloudflare zone suggestion',()=>{
 it('selects the most specific complete suffix independent of API order',()=>{
  for(const zones of [[parent,child],[child,parent]]){
   expect(matchingZone(' VPN.RU.Example.Org. ',zones)).toBe(child);
   expect(matchingZone('ru.example.org',zones)).toBe(child);
   expect(matchingZone('example.org',zones)).toBe(parent);
  }
 });
 it.each(['','notexample.org','example.org.test'])('leaves the zone unselected for %s',hostname=>{
  expect(matchingZone(hostname,[parent,child])).toBeUndefined();
 });
});
