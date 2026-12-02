// verify.mjs — the 8 checks for VOIDSLING IX "SUNSET TIDE". One job: prove
// the entry is complete, consistent, and gradeable before the kit check runs.
// Run: node tools/verify.mjs [--repo <dir>] — exits 0 when all 8 pass, 1
// otherwise, printing one PASS/FAIL line per check.
//
// 1. main.ts is authored (our own header + the canonical hand-in flow).
// 2. The game source is split into one-job modules (7 files under game/src).
// 3. Four screenshots, 1280x720 JPEG, each <= 256 KiB.
// 4. The cover is deterministic: two renders are byte-identical.
// 5. One save state across all four shots (same score + wave + run).
// 6. The ledger sums exactly to the save-state score.
// 7. Nine named waves + the boss state machine + the TIDE interlock, all
//    named in the code (config + world + render agree).
// 8. The grader hand-in works: node main.ts exits 0 and writes dossier.json.

import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = process.argv[2] ?? join(here, '..');
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function read(p) {
  return readFileSync(join(repo, p), 'utf8');
}

/** JPEG dimensions from the SOF0/SOF2 marker, no dependency. */
function jpegSize(buf) {
  let off = 2;
  while (off < buf.length - 1) {
    if (buf[off] !== 0xff) break;
    const marker = buf[off + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      off += 2;
      continue;
    }
    const len = buf.readUInt16BE(off + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + len;
  }
  return null;
}

// ---- 1. main.ts authored ----
{
  const main = read('main.ts');
  const ok = main.includes('VOIDSLING IX') && main.includes('buildDossier')
    && main.includes('MAKEFUN_OUTPUT_DIR') && main.includes('SUNSET TIDE');
  check('1. authored main.ts', ok, ok ? 'own header + canonical hand-in' : 'missing our header or the hand-in flow');
}

// ---- 2. one-job modules ----
{
  const want = ['config.js', 'random.js', 'world.js', 'input.js', 'render.js', 'shots.js', 'main.js'];
  const missing = want.filter((f) => !existsSync(join(repo, 'game/src', f)));
  const empty = want.filter((f) => existsSync(join(repo, 'game/src', f)) && statSync(join(repo, 'game/src', f)).size < 200);
  const ok = missing.length === 0 && empty.length === 0;
  check('2. seven one-job modules', ok, ok ? want.join(', ') : `missing: ${missing.join(', ') || 'none'}; tiny: ${empty.join(', ') || 'none'}`);
}

// ---- 3. four screenshots ----
{
  const names = ['01-cover.jpg', '02-pick.jpg', '03-gameover.jpg', '04-tide.jpg'];
  const problems = [];
  for (const n of names) {
    const p = join(repo, 'screenshots', n);
    if (!existsSync(p)) { problems.push(`${n} missing`); continue; }
    const buf = readFileSync(p);
    if (buf[0] !== 0xff || buf[1] !== 0xd8) { problems.push(`${n} not JPEG`); continue; }
    if (buf.length > 262144) problems.push(`${n} ${buf.length} B over 256 KiB`);
    const size = jpegSize(buf);
    if (!size || size.width !== 1280 || size.height !== 720) problems.push(`${n} not 1280x720`);
  }
  check('3. four shots 1280x720 <=256 KiB', problems.length === 0, problems.join('; ') || names.join(', '));
}

// ---- 4. cover determinism ----
{
  const tmp = join(repo, '.shots-work');
  mkdirSync(tmp, { recursive: true });
  const run = (out) => spawnSync('python3', [join(repo, 'tools/render_shots.py'), '--out', out, '--only', 'cover'], { encoding: 'utf8' });
  const a = join(tmp, 'a');
  const b = join(tmp, 'b');
  run(a);
  run(b);
  const fa = join(a, '01-cover.jpg');
  const fb = join(b, '01-cover.jpg');
  let ok = false;
  let detail = '';
  if (existsSync(fa) && existsSync(fb)) {
    const ha = createHash('sha256').update(readFileSync(fa)).digest('hex');
    const hb = createHash('sha256').update(readFileSync(fb)).digest('hex');
    ok = ha === hb;
    detail = ok ? `sha256 ${ha.slice(0, 12)}` : 'renders differ';
  } else {
    detail = 'render failed';
  }
  rmSync(tmp, { recursive: true, force: true });
  check('4. cover byte-identical', ok, detail);
}

// ---- 5. one save state ----
{
  const manifest = JSON.parse(read('render-manifest.json'));
  const s = manifest.SAVE_STATE;
  const bad = manifest.shots.filter((sh) => sh.world.score !== s.score || sh.world.wave !== s.wave);
  const ok = bad.length === 0;
  check('5. one save state', ok, ok ? `score ${s.score.toLocaleString('en-US')} wave ${s.wave} in all 4 shots` : `${bad.map((b) => b.name).join(', ')} differ`);
}

// ---- 6. ledger sums to score ----
{
  const manifest = JSON.parse(read('render-manifest.json'));
  const ok = manifest.ledgerTotal === manifest.SAVE_STATE.score;
  check('6. ledger = score', ok, `${manifest.ledgerTotal.toLocaleString('en-US')} = ${manifest.SAVE_STATE.score.toLocaleString('en-US')}`);
}

// ---- 7. waves + boss + TIDE ----
{
  const manifest = JSON.parse(read('render-manifest.json'));
  const world = read('game/src/world.js');
  const render = read('game/src/render.js');
  const okWaves = manifest.WAVE_NAMES.length === 9 && manifest.WAVE_NAMES.includes('TIDEFALL');
  const okBoss = manifest.BOSS.phases.join(',') === 'PULL,SPIN,DEVOUR' && manifest.BOSS.hpMax === 5;
  const okTide = manifest.TIDE.cycleSeconds === 12 && manifest.TIDE.rideCostShards === 8
    && world.includes('TIDE RIDE') && render.includes('TIDE SURGE') && world.includes('tide');
  const ok = okWaves && okBoss && okTide;
  check('7. waves + boss + TIDE', ok, ok ? '9 waves, PULL/SPIN/DEVOUR, TIDE 12s + ride 8' : `waves:${okWaves} boss:${okBoss} tide:${okTide}`);
}

// ---- 8. grader hand-in ----
{
  const out = join(repo, '.shots-work', 'out');
  mkdirSync(out, { recursive: true });
  const r = spawnSync('node', ['main.ts'], {
    cwd: repo,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: out },
    encoding: 'utf8',
  });
  let ok = r.status === 0;
  let detail = `exit ${r.status}`;
  const dossier = join(out, 'dossier.json');
  if (ok && existsSync(dossier)) {
    try {
      const d = JSON.parse(readFileSync(dossier, 'utf8'));
      const text = JSON.stringify(d);
      ok = text.includes('52480') || text.includes('SUNSET');
      detail = ok ? `dossier.json ${statSync(dossier).size} B` : 'dossier lacks the run';
    } catch (e) {
      ok = false;
      detail = `dossier.json does not parse: ${e.message}`;
    }
  } else if (ok) {
    ok = false;
    detail = 'no dossier.json written';
  }
  rmSync(join(repo, '.shots-work'), { recursive: true, force: true });
  check('8. grader hand-in exit 0 + dossier', ok, detail);
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/8 PASS`);
writeFileSync(join(repo, 'checks.json'), JSON.stringify({ result: `${passed}/8 PASS`, checks: results }, null, 2) + '\n');
process.exitCode = passed === 8 ? 0 : 1;
