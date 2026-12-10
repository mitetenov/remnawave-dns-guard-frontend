// @vitest-environment jsdom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {SetupChecklist,setupIncomplete} from './App';
import {api} from './api';
import SettingsView from './SettingsView';
import type {Overview,Settings} from './types';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));
vi.mock('./AnsibleSettings',()=>({AnsibleSettings:()=>null}));
vi.mock('./NotificationsSettings',()=>({NotificationsSettings:()=>null}));

const overview:Overview={pools:0,targets:0,healthy:0,excluded:0,agent_last_seen:null,agent_healthy:false,cloudflare_configured:false,remnawave_configured:false};
let root:Root,container:HTMLDivElement;
beforeEach(()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 container=document.createElement('div');document.body.append(container);root=createRoot(container);
 vi.mocked(api).mockReset();
});
afterEach(async()=>{await act(async()=>root.unmount());container.remove();vi.unstubAllGlobals();});

it('guides first setup in order and blocks pool creation until Cloudflare is connected',()=>{
 const view=renderToStaticMarkup(<SetupChecklist overview={overview} onCreatePool={()=>{}}/>);
 expect(view).toContain('Выполнено 0 из 4');
 expect(view).toContain('href="#settings"');
 expect(view).not.toContain('href="#agents"');
 expect(view).toContain('Станет доступно после подключения Cloudflare');
 const ready={...overview,cloudflare_configured:true,agent_last_seen:'2026-12-10T00:00:00Z'};
 const next=renderToStaticMarkup(<SetupChecklist overview={ready} onCreatePool={()=>{}}/>);
 expect(next).toContain('Выполнено 2 из 4');
 expect(next).toMatch(/<button[^>]*type="button"[^>]*>.*Создать пул/);
 expect(setupIncomplete(overview)).toBe(true);
 expect(setupIncomplete({...ready,pools:1,targets:2})).toBe(false);
});

it('disconnects an integration after an explicit confirmation',async()=>{
 const settings:Settings={cloudflare_configured:true,remnawave_configured:false,remnawave_url:'',agent_last_seen:null,agent_healthy:false};
 const onSaved=vi.fn(async()=>{});
 vi.mocked(api).mockResolvedValue({...settings,cloudflare_configured:false});
 await act(async()=>root.render(<SettingsView settings={settings} ansibleRevision={0} section="integrations" onSaved={onSaved} onAuthError={String}/>));
 const button=(label:string)=>[...container.querySelectorAll('button')].find(item=>item.textContent?.includes(label))!;
 await act(async()=>button('Отключить').click());
 expect(api).not.toHaveBeenCalled();
 expect(container.textContent).toContain('Токен будет удалён');
 await act(async()=>button('Отключить Cloudflare').click());
 expect(api).toHaveBeenCalledWith('/integrations/cloudflare',expect.objectContaining({method:'DELETE'}));
 expect(onSaved).toHaveBeenCalledWith('Cloudflare отключён.');
});
