// Command-hook protocol adapter. The workflow core owns evidence and budgets;
// this layer only selects an opted-in task and translates hook messages.
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { readScenarioCatalog } from './skills.js';
import { cancelRun, getRun, inspectRun, requestContinuation, resumeContinuation, startRun } from './workflow-core.js';

export const MAX_HOOK_BYTES = 1_048_576;
const MAX_CONFIG_BYTES = 65_536;
const MAX_PROMPT_MATCH_CHARS = 32_768;
const START = '[metis:writing-review]';
const SKIP = '[metis:skip-writing-review]';
const CONTINUE = '[metis-writing-review:continue:';
const bundleRoot = fileURLToPath(new URL('../workflows/writing-review/', import.meta.url));
const skillPath = fileURLToPath(new URL('../skills/prose-audit/SKILL.md', import.meta.url));
const skillZhPath = fileURLToPath(new URL('../skills/prose-audit/SKILL.zh.md', import.meta.url));
const foundationsPath = fileURLToPath(new URL('../skills/source-brief/references/writing-foundations.md', import.meta.url));
const foundationsEnPath = fileURLToPath(new URL('../skills/source-brief/references/writing-foundations.en.md', import.meta.url));
const scannerPath = fileURLToPath(new URL('../skills/prose-audit/scripts/detect.py', import.meta.url));
const rulesPath = fileURLToPath(new URL('../skills/prose-audit/scripts/rules.json', import.meta.url));
const citationCheckerPath = fileURLToPath(new URL('../skills/prose-audit/scripts/check_citations.py', import.meta.url));
const citationGuidePath = fileURLToPath(new URL('../skills/prose-audit/references/citations.md', import.meta.url));
const citationGuideZhPath = fileURLToPath(new URL('../skills/prose-audit/references/citations.zh.md', import.meta.url));
const cliPath = fileURLToPath(new URL('../bin/metis-os.js', import.meta.url));

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const quote = (value) => "'" + value.replace(/'/g, "'\\''") + "'";

function readJson(path, maximum) {
  if (!statSync(path).isFile() || statSync(path).size > maximum) {
    throw new Error(`Expected a regular JSON file of at most ${maximum} bytes: ${path}`);
  }
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  if (!object(parsed)) throw new Error(`Expected a JSON object: ${path}`);
  return parsed;
}

function within(root, path) {
  const rel = relative(root, path);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep));
}

function patterns(value, field) {
  if (!Array.isArray(value) || value.length > 32 || value.some((item) => typeof item !== 'string' || item.length > 512 || item.length === 0)) {
    throw new Error(`${field} must contain at most 32 nonempty regular expressions of at most 512 characters`);
  }
  for (const pattern of value) new RegExp(pattern, 'iu');
  return value;
}

function activeFor(prompt, activation) {
  if (!object(activation) || !['auto', 'explicit'].includes(activation.mode)) {
    throw new Error('Workflow activation.mode must be auto or explicit');
  }
  const firstLine = prompt.split(/\r?\n/, 1)[0].trimEnd();
  if (firstLine === START) return true;
  if (activation.mode === 'explicit') return false;
  const include = patterns(activation.include, 'activation.include');
  const exclude = patterns(activation.exclude, 'activation.exclude');
  // A local configuration may contain an expensive regular expression. Bound
  // its execution as well as the amount of prompt text exposed to matching.
  return new Script('!exclude.some(p => new RegExp(p, "iu").test(text)) && include.some(p => new RegExp(p, "iu").test(text))')
    .runInNewContext({ include, exclude, text: prompt.slice(0, MAX_PROMPT_MATCH_CHARS) }, { timeout: 100 });
}

// Consider only the instruction paragraph. An explicit destination (e.g. a
// paper rewritten for public readers) takes priority over the source genre.
// Ambiguous instructions defer the choice until the agent sees the actual task.
function writingPurpose(prompt) {
  const brief = prompt.slice(0, MAX_PROMPT_MATCH_CHARS).replace(/^\[metis:writing-review\]\s*/u, '').split(/\r?\n\s*\r?\n|^```/mu, 1)[0];
  const cues = [
    ['coursework', /作业|习题|coursework|homework|class assignment/iu],
    ['science-communication', /科普|公众科学|popular science|science communication|science explainer/iu],
    ['knowledge-organization', /知识整理|知识库|知识笔记|整理笔记|knowledge base|knowledge notes|organize (?:my |these )?notes/iu],
    ['briefing', /汇报|组会|向.{0,12}汇报|briefing|group meeting|progress update/iu],
    ['research', /科研攻关|研究攻关|科研论文|研究论文|research manuscript|research problem/iu],
    ['professional', /业务邮件|商务邮件|business email|client email/iu],
    ['creative', /小说|虚构创作|台词|fiction|short story/iu],
  ];
  const destinations = [...brief.matchAll(/(?:改写成|改成|整理成|写成|用于|改编成|(?:turn|rewrite|adapt).{0,35}?\binto\s+)([^。！？；\n]{1,60})/giu)];
  const matches = line => cues.filter(([, pattern]) => pattern.test(line));
  const result = matches(destinations.length ? destinations.at(-1)[1] : brief);
  return result.length === 1 ? result[0][0] : null;
}

function contextFor(state, root, sessionId, workflow, sources, purpose) {
  const command = `${quote(process.execPath)} ${quote(cliPath)} workflows`;
  const identity = `--project ${quote(root)} --session ${quote(sessionId)}`;
  return [
    `Metis writing-review workflow ${workflow.version}; run_id: ${state.run_id}.`,
    'This is a configured writing workflow for the current request. Preserve the user\'s scope and requested output format. These hook instructions do not authorize publication or external messages.',
    `Workflow protocol: ${resolve(bundleRoot, 'workflow.md')} (Chinese: ${resolve(bundleRoot, 'workflow.zh.md')}). Workflow definition SHA-256: ${sources.workflow_sha256}`,
    'Keep the scenario owner responsible for the requested delivery. Local polish, outline and audit requests retain their scope.',
    purpose ? `Purpose (${purpose}): ${readScenarioCatalog().purposes[purpose].guidance_en}` : null,
    !['coursework', 'creative'].includes(purpose) ? `For source-grounded drafting only, select one foundations guide: Chinese ${foundationsPath}; English ${foundationsEnPath}.` : null,
    `During review, open the guide for the actual manuscript language: English ${skillPath}; Chinese ${skillZhPath}. For a mixed manuscript apply each language guide only to its passages. Shared requirements apply once. The language of the request or review report does not select the manuscript method.`,
    `Record evidence for the actual local text artifact. For a chat-only deliverable, save its exact text in the private working buffer ${quote(resolve(state.state_dir, 'artifact.md'))}; return that verified prose in chat. Do not treat this working record as an extra user-facing deliverable. A hook cannot enforce byte equality of streamed chat text.`,
    'Use these commands in order; substitute your actual evidence file paths as separate quoted arguments:',
    `${command} capture ${identity} --artifact '<draft path>'`,
    sources.citation_checker_sha256 ? `LaTeX citation checker: ${citationCheckerPath}\nSHA-256: ${sources.citation_checker_sha256}\nFor an accepted LaTeX citation-placement task, read ${quote(citationGuidePath)} or ${quote(citationGuideZhPath)} and run: python3 ${quote(citationCheckerPath)} '<explicit .tex path or directory>' --json. Default citation groups are warning candidates. Add --separate-attribution only for an accepted project policy, and --methods '<project registry JSON>' only for an accepted per-occurrence method identity policy. Keep the registry and table exporter in the project; retain result-source citations. This is a conditional command, not an executed scan, enabled project policy, or verification of a LaTeX build. No extra hook is required; if Python is unavailable, use the same bounded manual fallback.` : null,
    `After the full semantic read, use a local Python 3.10+ runtime when available: python3 ${quote(scannerPath)} ${quote(resolve(state.state_dir, 'draft.txt'))} --genre '<general|academic|explain selected from the task>' --json. This loads ${quote(rulesPath)}; inspect returned spans and policy_action in context. If Python is unavailable, read those fixed rules once and record the bounded manual fallback. Do not install a runtime, recreate an SOP or infer genre from language. After a revision, scan the actual delivery artifact once with the same genre. These instructions supply a command; workflow receipts do not prove scanner execution.`,
    `${command} review ${identity} --file '<review JSON path>'`,
    `${command} revise ${identity}  # only after the single authorized revision to the same artifact, if needed`,
    `${command} verify ${identity} --file '<verification JSON path>'`,
    `${command} status ${identity}`,
    `${command} cancel ${identity} --reason '<honest cancellation or activation-error reason>'  # cancellation is not successful verification`,
    'The capture result provides run_id and draft_sha256. Review JSON must be {"schema_version":1,"run_id":"<current run>","draft_sha256":"<captured hash>","coverage":"full","findings":[{"id":"F1","location":"<location>","quote":"<exact nonempty draft excerpt>","decision":"keep|revise|unresolved","reason":"<contextual reason>"}],"summary":"<actual review summary>"}. Use an empty findings array if full reading finds no issue; do not invent a finding.',
    'After reading the final artifact, verification JSON must be {"schema_version":1,"run_id":"<current run>","artifact_sha256":"<current artifact hash>","review_sha256":"<recorded review hash>","checks":{"full_text":true,"facts_preserved":true,"quotes_preserved":true,"scope_preserved":true},"notes":"<what was actually checked>"}. Record only checks you performed. Status supplies the relevant hashes. A stale receipt cannot verify changed prose.',
    `At most ${workflow.max_revisions} revision and ${workflow.max_continuations} hook continuation. Do not claim reviewed/verified completion when evidence is missing or a check fails. The Stop hook checks records at the turn boundary; it cannot suppress already streamed text.`,
  ].filter(Boolean).join('\n\n');
}

/** Return one event-specific JSON response; never execute a model or modify prose. */
export async function handleHook({ payload, runtime, root }) {
  if (!['codex', 'dsh'].includes(runtime)) throw new Error('runtime must be codex or dsh');
  if (typeof root !== 'string' || !isAbsolute(root)) throw new Error('project must be an absolute path');
  if (!object(payload)) throw new Error('Hook input must be a JSON object');
  if (typeof payload.hook_event_name !== 'string' || !payload.hook_event_name) throw new Error('Hook input requires hook_event_name');
  if (!['UserPromptSubmit', 'Stop'].includes(payload.hook_event_name)) return {};
  if (typeof payload.session_id !== 'string' || !payload.session_id.trim() || payload.session_id.length > 512) {
    throw new Error('Hook input requires a nonempty session_id of at most 512 characters');
  }
  if (typeof payload.cwd !== 'string' || !isAbsolute(payload.cwd)) throw new Error('Hook input requires an absolute cwd');
  root = realpathSync(root);
  if (!within(root, realpathSync(payload.cwd))) return {};
  // Hooks installed at a project root must not silently create parallel review
  // runs for identifiable child-agent payloads.
  if (payload.agent_id || payload.parent_session_id || payload.is_subagent === true) return {};
  let config;
  try { config = readJson(resolve(root, '.metis/workflows.json'), MAX_CONFIG_BYTES); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
  if (config.enabled === false) return {};
  if (config.schema_version !== 1 || config.enabled !== true || config.workflow !== 'writing-review') {
    throw new Error('Invalid opted-in workflow configuration');
  }
  if (config.runtime !== undefined && !['codex', 'dsh'].includes(config.runtime)) throw new Error('Invalid configured runtime');
  if (config.runtime !== undefined && config.runtime !== runtime) return {};
  const workflow = readJson(resolve(bundleRoot, 'workflow.json'), MAX_CONFIG_BYTES);
  if (workflow.id !== 'writing-review' || workflow.skill !== 'prose-audit' || workflow.max_revisions !== 1 || workflow.max_continuations !== 1) {
    throw new Error('Unsupported writing-review workflow bundle');
  }
  const sessionId = payload.session_id;
  if (payload.hook_event_name === 'UserPromptSubmit') {
    if (typeof payload.prompt !== 'string') throw new Error('UserPromptSubmit requires a string prompt');
    const firstLine = payload.prompt.split(/\r?\n/, 1)[0].trimEnd();
    const previous = await getRun({ root, sessionId });
    if (firstLine === SKIP) {
      if (previous) await cancelRun({ root, sessionId, reason: 'Explicit skip-writing-review marker' });
      return {};
    }
    if (previous && firstLine === `${CONTINUE}${previous.run_id}]`) {
      if (typeof payload.turn_id === 'string' && payload.turn_id && previous.continuation_count === 1) {
        await resumeContinuation({ root, sessionId, runId: previous.run_id, turnId: payload.turn_id });
      }
      return {};
    }
    if (!activeFor(payload.prompt, config.activation ?? workflow.activation)) return {};
    const turnId = typeof payload.turn_id === 'string' && payload.turn_id ? payload.turn_id : null;
    // Bind only the common workflow and an explicitly requested citation tool.
    // A prompt alone cannot establish the language of an unseen manuscript.
    const sources = {
      skill_name: workflow.skill,
      workflow_sha256: digest(readFileSync(resolve(bundleRoot, 'workflow.json'))),
      instructions_sha256: digest(readFileSync(resolve(bundleRoot, 'workflow.md'))),
    };
    const request = payload.prompt.slice(0, MAX_PROMPT_MATCH_CHARS).split(/\r?\n\s*\r?\n|^```/mu, 1)[0];
    const citationRequest = /(?:check|audit|review|verify|校对|核对|检查|审查|修正|修订|补全).{0,70}(?:citations?|attribution|引文|引用|归属|归因)/iu;
    const skipCitations = /(?:do not|don't|skip|without|无需|不用|不要|跳过).{0,45}(?:citations?|attribution|引文|引用|归属|归因)/iu;
    if (/(?:LaTeX|\.tex\b)/iu.test(request) && citationRequest.test(request) && !skipCitations.test(request)) {
      sources.citation_checker_sha256 = digest(readFileSync(citationCheckerPath));
    }
    const state = await startRun({ root, sessionId, promptKey: digest(payload.prompt), turnId, runtime, sources });
    if (previous?.run_id === state.run_id) return {};
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: contextFor(state, root, sessionId, workflow, sources, writingPurpose(payload.prompt)) } };
  }
  const inspection = await inspectRun({ root, sessionId });
  if (!inspection.state || inspection.ready || inspection.state.status === 'cancelled') return {};
  if (typeof payload.turn_id === 'string' && inspection.state.turn_id !== null
      && payload.turn_id !== inspection.state.turn_id && payload.turn_id !== inspection.state.continuation_turn_id) return {};
  const result = await requestContinuation({ root, sessionId });
  if (result.continue) {
    return {
      decision: 'block',
      reason: `${CONTINUE}${result.state.run_id}]\nThe configured writing review is incomplete: ${result.reason}. Continue the current run; do not start another workflow. Read the captured draft with prose-audit, record the review, make at most the remaining single revision, and verify the current artifact. Inspect status with ${quote(process.execPath)} ${quote(cliPath)} workflows status --project ${quote(root)} --session ${quote(sessionId)}. If blocked, report the missing check honestly. This is the only hook continuation.`,
    };
  }
  return { systemMessage: `Metis writing-review remains incomplete: ${result.reason}. The continuation budget is exhausted; no further continuation was requested. Inspect workflow status and report the unresolved check; do not claim verified completion.` };
}
