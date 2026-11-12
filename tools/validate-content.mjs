#!/usr/bin/env node
// Content check for Road to 2000. Replays every repertoire line, trap, alternative move, lesson position,
// puzzle and encyclopedia line with the app's own chess code, and checks the 24-week plan's references.
//
//   node tools/validate-content.mjs            # fast checks (a few seconds)
//   node tools/validate-content.mjs --engine   # also compare find-the-move answers with the built-in engine (slow)
//
// Exits with code 1 if an error is found. Warnings (e.g. moves without notes) don't fail the run.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dataMatch = html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);
const coreMatch = html.match(/<script id="core">([\s\S]*?)<\/script>/);
const appMatch = html.match(/<\/script><script>\n(\/\/ ===== Static teaching content =====[\s\S]*?)\/\/ ===== App =====/);
if (!dataMatch || !coreMatch || !appMatch) { console.error('Could not find the data, core or static-content blocks in index.html'); process.exit(2); }

const d = JSON.parse(dataMatch[1]);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(coreMatch[1] + '\n' + appMatch[1] + '\n;globalThis.__x={Chess,Engine,THEMES,OPENING_SETS,OPENING_NAMES,PLAN,FEAT_IDEAS,typeOf};', ctx);
const { Chess, Engine, THEMES, OPENING_SETS, OPENING_NAMES, PLAN, FEAT_IDEAS } = ctx.__x;
const ENGINE = process.argv.includes('--engine');

const errors = [], warnings = [];
const err = (...a) => errors.push(a.join(' ')), warn = (...a) => warnings.push(a.join(' '));
const LINES = {}; [...d.openings, ...d.traps].forEach(l => LINES[l.id] = l);
const LESSONS = {}; [...d.mid, ...d.end].forEach(l => LESSONS[l.id] = l);
const replay = (moves, fen) => { const g = new Chess(fen); for (let i = 0; i < moves.length; i++) { const m = g.findSan(moves[i]); if (!m) return { g, bad: i }; g.make(m); } return { g, bad: -1 }; };

// Repertoire lines and traps
for (const l of [...d.openings, ...d.traps]) {
  const user = l.side === 'w' ? 0 : 1;
  const r = replay(l.moves.map(x => x[0]));
  if (r.bad >= 0) err('LINE', l.id, 'illegal move at ply', r.bad + 1, l.moves[r.bad][0]);
  if ((l.moves.length - 1) % 2 !== user) err('LINE', l.id, 'ends on the opponent’s move');
  const bare = l.moves.filter((x, i) => i % 2 === user && !x[1]).length;
  if (bare) warn('NOTES', l.id, `${bare} of ${l.moves.filter((x, i) => i % 2 === user).length} of your moves have no explanation`);
}
// Alternative moves accepted in the opening trainer
for (const [id, arr] of Object.entries(d.alts)) {
  const l = LINES[id]; if (!l) { err('ALT', 'unknown line', id); continue; }
  for (const [i, alts] of arr) {
    if (i % 2 !== (l.side === 'w' ? 0 : 1)) err('ALT', id, 'index', i, 'is an opponent move');
    const r = replay(l.moves.slice(0, i).map(x => x[0])); if (r.bad >= 0) { err('ALT', id, 'line broken before', i); continue; }
    for (const a of alts) { if (!r.g.findSan(a)) err('ALT', id, 'illegal alternative', a, 'at ply', i + 1); }
  }
}
// Plan references and scheduling (mirrors buildSession in index.html)
const scheduled = new Set();
PLAN.forEach((w, wi) => {
  for (const s of w.sets) if (!d.puzzles[s] || !THEMES[s]) err('PLAN', 'week', wi + 1, 'unknown tactics set', s);
  for (const [t, r] of w.study) { if ((t === 'line' || t === 'drill') && !LINES[r]) err('PLAN', 'week', wi + 1, 'unknown line', r); if (t === 'lesson' && !LESSONS[r]) err('PLAN', 'week', wi + 1, 'unknown lesson', r); }
  for (const td of [0, 1, 2]) { if (!w.sets.length) continue; if (w.sets.length > 3) w.sets.forEach((s, k) => { if (k % 3 === td) scheduled.add(s); }); else scheduled.add(w.sets[(td + wi) % w.sets.length]); }
});
for (const w of PLAN) for (const s of w.sets) if (!scheduled.has(s)) err('PLAN', 'theme never scheduled in a session:', s);
for (const k of Object.keys(THEMES)) if (!PLAN.some(w => w.sets.includes(k))) warn('PLAN', 'theme not used by the 24-week plan:', k);
// Lessons
for (const L of [...d.mid, ...d.end]) L.sections.forEach((s, si) => {
  const tag = `${L.id} part ${si + 1} (${s.type})`;
  const start = () => { const r = replay(s.start ? s.start.split(' ') : [], s.fen || undefined); if (r.bad >= 0) { err('LESSON', tag, 'illegal start move'); return null; } return r.g; };
  if (s.type === 'quiz') { if (!(s.correct >= 0 && s.correct < s.options.length)) err('LESSON', tag, 'correct answer index out of range'); }
  else if (s.type === 'sets') { for (const k of s.sets) if (!d.puzzles[k] || !THEMES[k]) err('LESSON', tag, 'unknown puzzle set', k); }
  else if (s.type === 'demo') { const g = start(); if (!g) return; const r = replay(s.moves.map(x => x[0]), g.fen()); if (r.bad >= 0) err('LESSON', tag, 'illegal demo move', s.moves[r.bad][0]); }
  else if (s.type === 'find') {
    const g = start(); if (!g) return;
    if (!g.findSan(s.best)) err('LESSON', tag, 'best move is illegal', s.best);
    for (const a of s.accept) if (!g.findSan(a)) err('LESSON', tag, 'accepted move is illegal', a);
    if (!s.accept.map(x => x.replace(/[+#]/g, '')).includes(s.best.replace(/[+#]/g, ''))) err('LESSON', tag, 'best move missing from the accepted list');
    if (ENGINE) { const r = new Engine().search(g, { time: 1500, full: true }); const bm = g.san(r.move).replace(/[+#]/g, ''); if (!s.accept.map(x => x.replace(/[+#]/g, '')).includes(bm)) warn('ENGINE', tag, `engine prefers ${bm} (accepted: ${s.accept.join('/')}) – verify with Stockfish`); }
  }
  else if (s.type === 'drill') { const g = new Chess(s.fen); if (g.status()) err('LESSON', tag, 'drill starts in a finished position'); if (s.winSq && !/^[a-h][1-8]$/.test(s.winSq)) err('LESSON', tag, 'bad winSq'); }
  else if (s.type !== 'text') err('LESSON', tag, 'unknown section type');
});
// Puzzles
let nPuz = 0;
const checkPuzzle = (set, p) => { nPuz++; let g; try { g = new Chess(p[1]); } catch { return err('PUZZLE', set, p[0], 'bad FEN'); }
  const sol = p[2].split(' '); for (const u of sol) { const m = g.findUci(u); if (!m) return err('PUZZLE', set, p[0], 'illegal move', u); g.make(m); }
  if (sol.length % 2) err('PUZZLE', set, p[0], 'odd-length solution'); };
for (const [k, list] of Object.entries(d.puzzles)) { if (k !== 'rated' && !THEMES[k] && !OPENING_SETS[k]) warn('SET', 'puzzle set not shown anywhere:', k); list.forEach(p => checkPuzzle(k, p)); }
for (const [k, list] of Object.entries(d.eco.puz)) list.forEach(p => checkPuzzle('feat' + k, p));
// Encyclopedia and quiz openings
let ecoBad = 0; d.eco.rows.forEach((r, i) => { if (replay(r[2].split(' ')).bad >= 0) { ecoBad++; err('ECO', i, r[0], r[1], 'illegal move'); } });
const seqs = new Set(); d.eco.rows.forEach(r => { if (seqs.has(r[2])) err('ECO', 'duplicate move sequence (progress keys must be unique):', r[2]); seqs.add(r[2]); });
if (d.eco.feat.length !== FEAT_IDEAS.length) err('ECO', 'FEAT_IDEAS count', FEAT_IDEAS.length, '≠ featured openings', d.eco.feat.length);
for (const [n, mv] of OPENING_NAMES) if (replay(mv.split(' ')).bad >= 0) err('QUIZ', n, 'illegal move');

console.log(`Checked ${d.openings.length} repertoire lines, ${d.traps.length} traps, ${Object.keys(LESSONS).length} lessons, ${nPuz} puzzles, ${d.eco.rows.length} encyclopedia lines, ${OPENING_NAMES.length} quiz openings.`);
if (warnings.length) { console.log(`\n${warnings.length} warning(s):`); for (const w of warnings) console.log('  ⚠', w); }
if (errors.length) { console.log(`\n${errors.length} error(s):`); for (const e of errors) console.log('  ✖', e); process.exit(1); }
console.log('\nNo errors.');
