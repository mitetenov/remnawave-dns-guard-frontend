// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import {api} from './api';
import {ManagedServerLog,runFailure} from './ManagedServerLog';

vi.mock('./api',async importOriginal=>({...await importOriginal<typeof import('./api')>(),api:vi.fn()}));
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.mocked(api).mockReset();});

it('finds the task that was running when Ansible failed',()=>{
 const log='PLAY [Nodes] ***\nTASK [common : Base packages] ***\nok: [dns-guard-server]\nTASK [common : Alloy config] ***\nfatal: [dns-guard-server]: FAILED! => {"msg": "token"}\nPLAY RECAP ***\n';
 expect(runFailure(log)).toEqual({task:'TASK [common : Alloy config]',line:'fatal: [dns-guard-server]: FAILED! => {"msg": "token"}'});
 expect(runFailure('DNS Guard: не удалось подготовить SSH-ключ Ansible\n')).toEqual({task:null,line:'DNS Guard: не удалось подготовить SSH-ключ Ansible'});
 expect(runFailure('TASK [x] ***\nok: [host]\n')).toBeNull();
 const multiline='TASK [stack_nodes : Validate] ***\nfatal: [dns-guard-server]: FAILED! => {\n    "changed": false,\n    "msg": "No \\"node\\" credentials"\n}\n';
 expect(runFailure(multiline)?.line).toBe('fatal: [dns-guard-server]: FAILED! => No "node" credentials');
 const current='TASK [Validate] ***\n[ERROR]: Task failed: Action failed: No node credentials.\nfatal: [dns-guard-server]: FAILED! => {\n}\n';
 expect(runFailure(current)).toEqual({task:'TASK [Validate]',line:'[ERROR]: Task failed: Action failed: No node credentials.'});
});

it('follows a running playbook and shows where it failed',async()=>{
 vi.useFakeTimers();
 const container=document.createElement('div');
 document.body.append(container);
 const root=createRoot(container);
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const server={id:'node',host:'203.0.113.7',port:22,username:'root',created_at:'',role:null,playbook:'nodes.yml',run_status:'running' as const,run_error:null,run_started_at:null,run_finished_at:null};
 const responses=[
  {run_status:'running',log:'TASK [common : Base packages] ***\n'},
  {run_status:'failed',log:'TASK [common : Base packages] ***\nok: [dns-guard-server]\nTASK [stack_nodes : Validate node credentials source] ***\nfatal: [dns-guard-server]: FAILED! => {"msg": "No node credentials"}\nDNS Guard: плейбук Ansible завершился с ошибкой (код 2)\n'},
 ];
 vi.mocked(api).mockImplementation(async path=>{
  expect(path).toBe('/servers/node/log');
  return (responses.length>1?responses.shift():responses[0]) as never;
 });
 const onClose=vi.fn();
 try{
  await act(async()=>root.render(<ManagedServerLog server={server} title="root@203.0.113.7 · nodes.yml" onClose={onClose} onAuthError={String}/>));
  expect(container.textContent).toContain('Выполняется');
  expect(container.querySelector('.managed-log')?.textContent).toBe('TASK [common : Base packages] ***\n');
  await act(async()=>{await vi.advanceTimersByTimeAsync(2000);});
  expect(container.textContent).not.toContain('Выполняется');
  expect(container.querySelector('.managed-log-failure')?.textContent).toBe('Ошибка в задаче: TASK [stack_nodes : Validate node credentials source]fatal: [dns-guard-server]: FAILED! => {"msg": "No node credentials"}');
  expect([...container.querySelectorAll('.managed-log .log-error')].map(line=>line.textContent?.trim())).toHaveLength(2);
  const calls=vi.mocked(api).mock.calls.length;
  await act(async()=>{await vi.advanceTimersByTimeAsync(6000);});
  expect(vi.mocked(api).mock.calls.length).toBe(calls);
 }finally{
  await act(async()=>root.unmount());
  container.remove();
 }
});
