import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readScenarioCatalog } from '../lib/skills.js';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const cli = join(packageRoot, 'bin/metis-os.js');
const bundle = join(packageRoot, 'skills');
function route(...args) {
  const result = spawnSync(process.execPath, [cli, 'skills', 'route', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('every bundled capability has a scenario and resolves to only its own resources in each language', () => {
  const manifest = JSON.parse(readFileSync(join(bundle, 'manifest.json'), 'utf8'));
  const bundled = new Set(manifest.skills.map(row => row.name));
  const catalog = readScenarioCatalog().scenarios;
  const list = route();
  assert.equal(new Set(list.map(s => s.id)).size, list.length);
  assert.deepEqual(new Set(catalog.filter(s => s.skill && (!s.optional || bundled.has(s.skill))).map(s => s.skill)), bundled);
  for (const scene of list) {
    for (const lang of ['en', 'zh']) {
      const selected = route(scene.id, '--lang', lang);
      if (!scene.skill || !bundled.has(scene.skill)) {
        assert.equal(selected.status, scene.skill ? 'unavailable' : 'handoff');
        assert.deepEqual(selected.files, []);
        continue;
      }
      assert.equal(selected.status, scene.skill === 'writing' ? 'choose-scene' : 'ready');
      assert.equal(selected.skill, scene.skill);
      assert.equal(selected.files.length, scene.skill === 'mv-producer' ? 2 : 1);
      for (const file of selected.files) {
        assert.equal(dirname(file), join(bundle, scene.skill));
        assert.ok(existsSync(file));
      }
      const dir = join(bundle, scene.skill);
      const localEntry = lang === 'zh' && existsSync(join(dir, 'SKILL.zh.md')) ? 'SKILL.zh.md' : 'SKILL.md';
      assert.equal(basename(selected.files[0]), localEntry);
    }
  }
});

test('neighboring outputs select distinct owners and the music stage keeps its method separate', () => {
  const expected = {
    'source-article': 'source-brief', 'explain-concept': 'concept-note', proofread: 'prose-audit',
    'fiction-draft': 'writing-narrative', 'research-narrative': 'research-story', 'manuscript-review': 'manuscript-review',
    'prepare-data': 'data-preparation', 'explore-data': 'exploratory-analysis',
    'prepare-reproduction': 'taskbook-reproduce', 'execute-experiment': 'experiment-run', 'audit-run': 'run-review',
    'table-chart': 'table-chart', 'scientific-plot': 'scientific-plot', 'research-diagram': 'research-diagram',
    'read-paper': 'taskbook-interpret', 'annotate-pdf': 'pdf-annotater-researcher',
    'one-paper-slides': 'taskbook-slides', 'source-slides': 'source-slides',
  };
  for (const [id, owner] of Object.entries(expected)) assert.equal(route(id).skill, owner);
  const song = route('song'), video = route('music-video');
  assert.equal(basename(song.files[1]), 'stage-song.md');
  assert.equal(basename(video.files[1]), 'stage-music-video.md');
  const read = result => result.files.map(file => readFileSync(file, 'utf8')).join('\n');
  assert.ok(read(song).includes('S11'));
  assert.ok(!read(song).includes('### 4. Build the deterministic renderer'));
  assert.ok(read(video).includes('### 4. Build the deterministic renderer'));
  assert.ok(!read(video).includes('## Song-stage requirements (S1–S11)'));
});

test('writing foundations link to specialist sections without loading their full methods', () => {
  for (const [foundation, language] of [['writing-foundations.md','zh'], ['writing-foundations.en.md','en']]) {
    const refs = join(bundle, 'source-brief/references');
    const core = readFileSync(join(refs, foundation), 'utf8');
    for (const scenario of ['learning-review','technical-history','explaining-mechanisms']) {
      const name = scenario + '.' + language + '.md';
      assert.ok(core.includes('](' + name + ')'));
      const specialist = readFileSync(join(refs, name), 'utf8');
      assert.ok(specialist.length > 300);
      assert.ok(!core.includes(specialist.split('\n').slice(2).join('\n').trim()));
    }
  }
});

test('purpose filters precede the operation and keep a valid host handoff', () => {
  for (const [purpose, match, other] of [
    ['research', 'execute-experiment', 'fiction-draft'],
    ['coursework', 'coursework-answer', 'manuscript-review'],
    ['science-communication', 'explain-concept', 'fiction-draft'],
    ['knowledge-organization', 'knowledge-file', 'music-video'],
    ['briefing', 'briefing-note', 'prepare-reproduction'],
    ['professional', 'project-plan', 'prepare-reproduction'],
    ['creative', 'fiction-draft', 'research-agreement'],
  ]) {
    const choices = route('--purpose', purpose, '--lang', 'zh');
    assert.ok(choices.some(s => s.id === match));
    assert.ok(!choices.some(s => s.id === other));
    const chosen = route(match, '--purpose', purpose, '--lang', 'zh');
    assert.ok(['ready', 'handoff', 'choose-scene'].includes(chosen.status));
    assert.ok(chosen.guidance);
    const excluded = route(other, '--purpose', purpose);
    assert.equal(excluded.status, 'outside-purpose');
    assert.deepEqual(excluded.files, []);
  }
  assert.equal(route('coursework-answer','--purpose','coursework').handoff, 'native-coursework');
  assert.match(route('briefing-note','--purpose','briefing','--lang','zh').guidance, /听众/);
});
