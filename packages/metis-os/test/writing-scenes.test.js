import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { handleHook } from '../lib/workflow-hooks.js';
import { hashTree, readWritingCatalog } from '../lib/skills.js';

const pkg = fileURLToPath(new URL('../', import.meta.url));
const cli = join(pkg, 'bin/metis-os.js');
function call(...args) {
  const run = spawnSync(process.execPath, [cli, 'skills', ...args], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout;
}
const route = (...args) => JSON.parse(call('route', ...args));
const briefs = [
  ['writing-research', '根据已有结果，写论文结果段。'],
  ['writing-correspondence', '给客户写一封确认邮件，问他能否周五交付。'],
  ['writing-public', '把论文写成科普文章，给有基础的爱好者看。'],
  ['writing-knowledge', '请把这些读书记录整理成概念笔记。'],
  ['writing-formal-report', '根据会上通过的标准，起草提交委员会的验收报告。'],
  ['writing-internal-report', '写一份团队简报，方便同事接手下周的检查。'],
  ['writing-coursework', '请润色这份课程作业，保留论证。'],
  ['writing-narrative', '用这个设定写一段小说。'],
];

test('standard installation exposes the parent and all eight independently invokable entries', t => {
  const root = mkdtempSync(join(tmpdir(), 'metis-writing-install-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  call('install', '--dir', root);
  const index = route('writing');
  assert.equal(index.status, 'choose-scene');
  assert.deepEqual(new Set(index.choices.map(row => row.id)), new Set(briefs.map(([id]) => id)));
  for (const id of ['writing', ...index.choices.map(row => row.id)]) {
    const installed = realpathSync(join(root, id, 'SKILL.md'));
    assert.equal(installed, realpathSync(join(pkg, 'skills', id, 'SKILL.md')));
    assert.ok(readFileSync(installed, 'utf8').includes('name: ' + id + '\n'));
  }
  for (const [id, request] of briefs) {
    const named = route(id, '--lang', 'zh');
    assert.equal(named.skill, id);
    assert.equal(named.status, 'ready');
    assert.equal(basename(named.files[0]), 'SKILL.zh.md');
    assert.equal(route('writing', '--scenario', id).skill, id);
    const fromParent = route('writing', '--request', request, '--lang', 'zh');
    assert.equal(fromParent.skill, id, request);
    assert.equal(fromParent.files[0], named.files[0]);
  }
});

test('public audience selection reads one applicable guide, preserving ambiguity and adjacent operations', () => {
  for (const [audience, phrase] of [['general','面向普通人'],['enthusiast','给有基础的爱好者']]) {
    const result = route('writing', '--request', '把论文改写成科普文章，' + phrase, '--lang', 'zh');
    assert.equal(result.audience, audience);
    assert.deepEqual(result.files.map(p => basename(p)), ['SKILL.zh.md', audience + '.zh.md']);
    assert.match(readFileSync(result.files[1], 'utf8'), audience === 'general' ? /增长速度/ : /采样间隔/);
  }
  assert.equal(route('writing', '--request', '准备一份汇报').status, 'choose-scene');
  assert.equal(route('writing', '--request', '评估这个研究设计是否可行').status, 'choose-scene');
  assert.equal(route('research-question').skill, 'research-question');
  assert.equal(route('coursework-answer').handoff, 'native-coursework');
  assert.equal(route('proofread').skill, 'prose-audit');
  assert.equal(route('writing', '--request', '请准备用于团队简报的草稿。\n\n参考资料：科普文章。').skill, 'writing-internal-report');
  const wrongLevel = spawnSync(process.execPath, [cli, 'skills','route','writing-coursework','--audience','enthusiast']);
  assert.notEqual(wrongLevel.status, 0);
});

test('structured host reader uses deliverable before broad purpose or academic domain and leaves gaps open', () => {
  const script = join(pkg, 'skills/writing/scripts/select_scene.py');
  const cases = [
    [{genre:'email', report_context:'formal'},'writing-correspondence'],
    [{genre:'popular_science', domain:'academic',purpose:'research',reader_level:'enthusiast'},'writing-public','enthusiast'],
    [{genre:'internal_report',domain:'academic'},'writing-internal-report'],
    [{genre:'fiction',purpose:'coursework'},'writing-narrative'],
    [{genre:'academic'},'writing-research'], [{domain:'academic'},'writing-research'],
    [{purpose:'briefing',domain:'academic'},null], [{reality_mode:'factual'},null],
    [{genre:'email',artifact:'internal_report'},null],
    [{writing_scene:'writing-coursework',genre:'manuscript',reader_level:'general'},'writing-coursework'],
  ];
  for (const [intent, scene, audience = null] of cases) {
    const r = spawnSync('python3',['-B',script,JSON.stringify(intent)],{encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    assert.deepEqual(JSON.parse(r.stdout),{scene,audience});
  }
});

test('configured writing hook points to one scenario and opened audience; a non-writing operation stays out', async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'metis-writing-hook-')));
  t.after(() => rmSync(root, {recursive:true,force:true}));
  mkdirSync(join(root,'.metis'));
  writeFileSync(join(root,'.metis/workflows.json'),JSON.stringify({
    schema_version:1, enabled:true, workflow:'writing-review',
  }));
  const invoke = (prompt, id) => handleHook({root,runtime:'codex',payload:{
    cwd:root,session_id:id,turn_id:'one',hook_event_name:'UserPromptSubmit',prompt,
  }});
  for (const [id, brief] of briefs) {
    const msg = (await invoke('[metis:writing-review]\n' + brief, id)).hookSpecificOutput.additionalContext;
    assert.ok(msg.includes('Writing scenario (' + id + ')'), id);
    const entries = readWritingCatalog().scenarios.filter(row => msg.includes('/' + row.id + '/SKILL')).map(row => row.id);
    assert.deepEqual(entries,[id]);
    if (id === 'writing-public') {
      assert.ok(msg.includes('/writing-public/references/enthusiast.zh.md'));
      assert.ok(!msg.includes('/writing-public/references/general.zh.md'));
    }
  }
  assert.ok((await invoke('$writing-internal-report 整理变更给同事。','explicit')).hookSpecificOutput.additionalContext.includes('Writing scenario (writing-internal-report)'));
  assert.deepEqual(await invoke('设计实验以检验两种解释。','design'),{});
});


test('operation groups and purpose can be combined for non-writing workflows', () => {
  const cases = route('--group', 'experiments', '--purpose', 'research');
  assert.deepEqual(cases.map(row => row.id), ['prepare-reproduction', 'execute-experiment', 'audit-run']);
  assert.deepEqual(route('--group', 'experiments', '--purpose', 'creative'), []);
});

test('Python reader imports leave skill integrity stable in a writable installation', t => {
  const root = mkdtempSync(join(tmpdir(), 'metis-writing-cache-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'helper.py'), 'value = 2\n');
  const before = hashTree(root);
  const run = spawnSync('python3', ['-E', '-c', 'import helper'], { cwd: root });
  assert.equal(run.status, 0);
  assert.equal(hashTree(root), before);
  writeFileSync(join(root, 'helper.py'), 'value = 3\n');
  assert.notEqual(hashTree(root), before);
});
