import {describe,expect,it} from 'vitest';
import {pageFromHash,routeFromHash} from './navigation';

describe('hash navigation',()=>{
 it.each(['overview','pools','servers','agents','events','settings'] as const)('opens %s',page=>expect(pageFromHash('#'+page)).toBe(page));
 it.each(['ansible','notifications'])('restores the settings section %s from its link',section=>{
  expect(routeFromHash(`#settings/${section}`)).toEqual({page:'settings',settingsSection:section});
 });
 it.each(['#__proto__','#constructor','#toString','#hasOwnProperty','#missing','','#'])('falls back safely for %s',hash=>expect(pageFromHash(hash)).toBe('overview'));
});
