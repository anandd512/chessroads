// Parity check: the app's TypeScript ports must behave exactly like the website's code, because both edit the
// same synced progress document and are validated against the same content.
//
//   npm test
//
// 1. Chess rules: random games give identical legal moves, SAN and FEN in both implementations.
// 2. Content: every repertoire line, trap and puzzle solution replays with the app's rules.
// 3. Progress: migrate() and mergeState() give identical results on random progress documents.
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { deepStrictEqual as strictEq, ok } from 'node:assert'
import vm from 'node:vm'
// Values from the sandbox come from another realm; compare their JSON form.
const deepStrictEqual = (a, b, msg) => strictEq(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), msg)

const here = dirname(fileURLToPath(import.meta.url))
const app = join(here, '..')
const html = readFileSync(join(app, '..', 'index.html'), 'utf8')

// ---- the website's code, run in a sandbox ----
const coreSrc = /<script id="core">([\s\S]*?)<\/script>/.exec(html)[1]
const appSrc = html.slice(html.indexOf('// ===== App ====='))
const grab = (name) => { const i = appSrc.indexOf(name); if (i < 0) throw new Error('missing ' + name); return i }
const piece = (from, to) => appSrc.slice(grab(from), grab(to))
const D = JSON.parse(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1])
const web = vm.createContext({ D })
vm.runInContext(coreSrc + `
const MAX_CARRY=2;const ECO_ROWS=D.eco.rows;const ecoId=(r,side)=>'eco2|'+r[2]+'|'+(side==='b'?'b':'w');
` + appSrc.slice(grab('function blank()'), grab('function ratingText')) + piece('const APP_VERSION', '// ---- in-page dialogs') +
`;globalThis.W={Chess,blank,migrate,mergeState};`, web)
const W = web.W

// ---- the app's code, compiled to a temp folder ----
const out = mkdtempSync(join(tmpdir(), 'chessroads-parity-'))
try {
  execFileSync(process.execPath, [join(app, 'node_modules', 'typescript', 'bin', 'tsc'), 'src/lib/chess.ts', 'src/lib/progress.ts', 'src/lib/gamecore.ts', '--outDir', out, '--rootDir', 'src',
    '--module', 'commonjs', '--target', 'es2022', '--resolveJsonModule', '--esModuleInterop', '--skipLibCheck', '--strict', 'false', '--ignoreConfig', '--types', 'node', '--moduleResolution', 'node10', '--ignoreDeprecations', '6.0'], { cwd: app, stdio: 'inherit' })
  writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}')
  const require = createRequire(join(out, 'x.js'))
  const A = { ...require('./lib/chess.js'), ...require('./lib/progress.js'), ...require('./lib/gamecore.js') }

  // 1. chess rules
  let rng = 42; const rand = (n) => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng % n }
  let positions = 0
  for (let game = 0; game < 300; game++) {
    const a = new A.Chess(), w = new W.Chess()
    for (let ply = 0; ply < 120; ply++) {
      const am = a.moves().map((m) => a.san(m)).sort(), wm = w.moves().map((m) => w.san(m)).sort()
      deepStrictEqual(am, wm, `moves differ at game ${game} ply ${ply}: ${a.fen()}`)
      deepStrictEqual(a.status(), w.status()); positions++
      if (!am.length || a.status()) break
      const san = am[rand(am.length)]; a.make(a.findSan(san)); w.make(w.findSan(san))
      deepStrictEqual(a.fen(), w.fen())
    }
  }
  console.log(`✓ chess rules identical over ${positions} positions`)

  // 2. content replays
  let lines = 0, puzzles = 0
  for (const l of [...D.openings, ...D.traps]) { const g = new A.Chess(); for (const [san] of l.moves) { const m = g.findSan(san); ok(m, `${l.id}: ${san} illegal`); g.make(m) } lines++ }
  for (const list of [...Object.values(D.puzzles), ...Object.values(D.eco.puz)]) for (const p of list) { const g = new A.Chess(p[1]); for (const u of p[2].split(' ')) { const m = g.findUci(u); ok(m, `puzzle ${p[0]}: ${u} illegal`); g.make(m) } puzzles++ }
  console.log(`✓ ${lines} lines and ${puzzles} puzzles replay`)

  // 3. progress merge
  const ids = ['a1', 'b2', 'c3', 'd4', 'e5']; const now = 1765000000000
  const randDoc = () => {
    const S = W.blank(); S.updatedAt = now + rand(1e6); S.setAt = rand(3) ? 0 : now + rand(1e6); S.resetAt = rand(8) ? 0 : now + rand(1e6)
    S.rating = 1200 + rand(800); S.rcount = rand(3) ? rand(40) : 0; S.welcomed = !!rand(2); S.set.auto = !!rand(2)
    for (const id of ids) if (rand(2)) S.puz[id] = { ok: !!rand(2), n: 1 + rand(4), first: rand(3) ? !!rand(2) : undefined }
    for (const id of ids) if (rand(3) === 0) S.review[id] = { box: rand(4), due: now + rand(1e6) }
    for (const id of ['w-ital-1', 'b-qgd-main']) if (rand(2)) S.lines[id] = { learned: !!rand(2), perfect: rand(5), fails: rand(3), due: now + rand(1e6), t: now + rand(1e6) }
    for (const id of ['mg-think', 'eg-rook']) if (rand(2)) S.lessons[id] = { done: [rand(5), rand(5)], complete: !!rand(2) }
    if (rand(2)) S.items['drill:x'] = true
    S.plan.idx = rand(10); S.plan.tasks = { [S.plan.idx + ':0:rated:']: rand(10) }; S.plan.log = [{ idx: 0, t: now + rand(100), carried: 0 }]
    for (let i = 0; i < rand(5); i++) S.rhist.push([now + rand(1e6), 1200 + rand(800)])
    S.setPos = { fork: rand(20) }
    if (rand(2)) S.imp = { site: rand(2) ? 'chesscom' : 'lichess', user: 'u' + rand(3), at: now + rand(1e6), last: now + rand(1e6) }
    for (const id of ['cc:1', 'li:2', 'pgn:3']) if (rand(2)) S.ig[id] = rand(2) ? { id, t: now + rand(1e6), an: 1, blun: rand(4) } : { id, t: now + rand(1e6), an: 0, fm: 'e4 e5' }
    for (const id of ['me:cc:1:9', 'me:li:2:12']) if (rand(2)) S.mine[id] = { f: '8/8/8/8/8/8/8/8 w - - 0 1', m: 'e2e4 e7e5', t: now + rand(1e6) }
    for (const k of ['0', '1', '5']) if (rand(2)) S.cp[k] = now + rand(1e6)
    // roads: the active course, and places parked on the shelf (sometimes malformed, sometimes the active course too)
    if (rand(3)) S.course = ['1600', '2000', '2400'][rand(3)]; else delete S.course
    for (const k of ['1600', '2000', '2400']) if (rand(3) === 0) S.shelf[k] = rand(6) ? { plan: { idx: rand(30), tasks: { ['3:0:rated:']: rand(5) }, carry: [], log: [{ idx: rand(20), t: now + rand(1e6), carried: 0 }] }, cp: rand(2) ? { '2': now + rand(1e6) } : undefined } : { cp: {} }
    if (rand(10) === 0) S.shelf = rand(2) ? undefined : 'x'
    return S
  }
  for (let i = 0; i < 2000; i++) {
    const x = randDoc(), y = randDoc()
    deepStrictEqual(JSON.parse(JSON.stringify(A.mergeState(x, y))), JSON.parse(JSON.stringify(W.mergeState(x, y))), 'mergeState differs')
    deepStrictEqual(JSON.parse(JSON.stringify(A.migrate(x))), JSON.parse(JSON.stringify(W.migrate(x))), 'migrate differs')
  }
  console.log('✓ migrate() and mergeState() identical over 2,000 random documents')
  // Two devices on different roads: each road keeps its own place and checkpoints after a merge.
  {
    const phone = W.blank(); phone.course = '1600'; phone.setAt = now + 10; phone.updatedAt = now + 10; phone.plan.idx = 20; phone.cp = { 0: now }; phone.shelf = { 2000: { plan: { idx: 50, tasks: {}, carry: [], log: [] }, cp: { 3: now } } }
    const web = W.blank(); web.course = '2000'; web.setAt = now + 1; web.updatedAt = now + 20; web.plan.idx = 60; web.cp = { 7: now + 5 }
    for (const M of [A.mergeState(phone, web), W.mergeState(phone, web), A.mergeState(web, phone)]) {
      ok(M.course === '1600' && M.plan.idx === 20 && M.cp[0] === now, 'active road follows the latest deliberate switch')
      ok(M.shelf['2000'].plan.idx === 60 && M.shelf['2000'].cp[3] === now && M.shelf['2000'].cp[7] === now + 5, 'the other road keeps its furthest place and all its checkpoints')
      ok(!M.shelf['1600'], 'the active road is not also on the shelf')
    }
    console.log('✓ each road keeps its own place when devices on different roads merge')
  }

  // 4. "Your games" analysis core: the website's (run in a sandbox) and the app's (gamecore.ts) on the same inputs.
  const gw = vm.createContext({ D })
  vm.runInContext(coreSrc + `
var PR={lines:{}};const ECO_ROWS=D.eco.rows;const STD_START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w';
` + piece('function seeNet', 'function replyVerdict') + piece('// ---- game analysis core', '// ---- end of game analysis core') +
  `;globalThis.G={Chess,PR,pgnClocks,parseTC,parsePgnGames,fromChesscom,fromLichess,opCheck,motifOf,gameFindings};`, gw)
  const GW = gw.G
  const J = (x) => JSON.parse(JSON.stringify(x ?? null))
  // 4a. reading games and clocks
  const pgn = '[Event "Club"]\n[Date "2026.12.05"]\n[White "Me"]\n[Black "Them"]\n[Result "0-1"]\n[TimeControl "600+5"]\n[Termination "Them won on time"]\n\n1. e4 {[%clk 0:10:02.1]} e5 {[%clk 0:10:03]} 2. Nf3 {[%clk 0:09:58]} (2. Bc4 Nf6) Nc6 {[%clk 0:09:59.5]} 3. Bb5 $1 {[%clk 0:09:40]} a6 {[%clk 0:09:50]} 4. Ba4 {[%clk 0:09:31]} Nf6 {[%clk 0:09:45]} 5. O-O {[%clk 0:09:20]} Be7 {[%clk 0:09:40]} 0-1\n\n[White "Other"]\n[Black "Me"]\n[Result "1/2-1/2"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 1/2-1/2'
  for (const side of ['auto', 'w', 'b']) deepStrictEqual(J(A.parsePgnGames(pgn, side, 'me', now)), J(GW.parsePgnGames(pgn, side, 'me', now)), 'parsePgnGames differs: ' + side)
  ok(A.parsePgnGames(pgn, 'auto', 'me', now)[0].clk.length === 10, 'clocks read from PGN')
  deepStrictEqual(J(A.pgnClocks(pgn)), J(GW.pgnClocks(pgn)), 'pgnClocks differs')
  for (const tc of ['600', '180+2', '1/86400', '', null]) deepStrictEqual(J(A.parseTC(tc)), J(GW.parseTC(tc)), 'parseTC differs')
  const ccx = { url: 'https://www.chess.com/game/live/1', uuid: 'u1', pgn, time_control: '600+5', end_time: 1765000000, rules: 'chess', time_class: 'rapid', white: { username: 'Me', rating: 1500, result: 'timeout' }, black: { username: 'Them', rating: 1520, result: 'win' } }
  deepStrictEqual(J(A.fromChesscom(ccx, 'me')), J(GW.fromChesscom(ccx, 'me')), 'fromChesscom differs')
  const lix = { id: 'x1', variant: 'standard', speed: 'blitz', status: 'outoftime', createdAt: 1, lastMoveAt: 2, winner: 'white', players: { white: { user: { name: 'Them' }, rating: 1600 }, black: { user: { name: 'Me' }, rating: 1590 } }, moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5', clock: { initial: 180, increment: 2 }, clocks: [18000, 18000, 17900, 17950, 17500, 17800, 17400, 17000, 17300, 16900] }
  deepStrictEqual(J(A.fromLichess(lix, 'me')), J(GW.fromLichess(lix, 'me')), 'fromLichess differs')
  // 4b. random games: repertoire check, motifs of moves, and full findings from made-up evaluations and clocks
  let motifs = 0, findings = 0, named = 0
  const ecoSans = D.eco.rows.map((x) => x[2].split(' '))
  for (let game = 0; game < 120; game++) {
    const a = new A.Chess(); const sans = []
    if (game % 2) { const L = D.openings[game % D.openings.length]; for (const [s] of L.moves.slice(0, 2 + rand(L.moves.length))) { const m = a.findSan(s); if (!m) break; sans.push(a.san(m)); a.make(m) } }
    for (let ply = sans.length; ply < 70; ply++) {
      const L = a.moves(); if (!L.length || a.status()) break
      if (ply % 3 === 0) for (const m of L.slice(0, 8)) { const w = new GW.Chess(a.fen()), wm = w.findUci(a.uci(m)); const x = A.motifOf(a, m); deepStrictEqual(x, GW.motifOf(w, wm), `motifOf differs at ${a.fen()} ${a.uci(m)}`); motifs++; if (x) named++ }
      const m = L[rand(L.length)]; sans.push(a.san(m)); a.make(m)
    }
    const c = game % 2 ? (D.openings[game % D.openings.length].side === 'b' ? 1 : 0) : rand(2)
    const lines = {}; for (const L of D.openings) if (rand(3) === 0) lines[L.id] = { learned: true }
    GW.PR.lines = lines
    deepStrictEqual(J(A.opCheckWith(sans, c, D.openings, (id) => !!(lines[id] && lines[id].learned), () => ecoSans)), J(GW.opCheck(sans, c)), 'opCheck differs for ' + sans.join(' '))
    const ga = new A.Chess(), gwc = new GW.Chess(), msA = [], msW = [], bestA = [], bestW = [], ev = [], clocks = []
    let e = 0, clk = 600
    for (let k = 0; k <= sans.length; k++) {
      const LA = ga.moves(); if (LA.length) { const pick = LA[rand(LA.length)]; bestA[k] = pick; bestW[k] = gwc.findUci(ga.uci(pick)) }
      e += rand(5) === 0 ? -(150 + rand(400)) : rand(60) - 20; ev[k] = Math.max(-3000, Math.min(3000, e))
      if (k < sans.length) { msA.push(ga.findSan(sans[k])); ga.make(msA[k]); msW.push(gwc.findSan(sans[k])); gwc.make(msW[k]); clk = Math.max(1, clk - rand(25)); clocks.push(clk) }
    }
    const G = { id: 'g' + game, c, fc: clocks.join(' '), ti: 600, tn: 0 }
    deepStrictEqual(J(A.gameFindings(G, msA, ev, bestA)), J(GW.gameFindings(G, msW, ev, bestW)), 'gameFindings differs for game ' + game)
    findings++
  }
  ok(named > 20, 'motif detection finds motifs in random games')
  console.log(`✓ games analysis identical: PGN and clocks, ${findings} repertoire checks and game findings, ${motifs} move motifs (${named} named)`)
} finally { rmSync(out, { recursive: true, force: true }) }
