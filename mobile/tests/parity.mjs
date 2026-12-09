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
  execFileSync(process.execPath, [join(app, 'node_modules', 'typescript', 'bin', 'tsc'), 'src/lib/chess.ts', 'src/lib/progress.ts', '--outDir', out, '--rootDir', 'src',
    '--module', 'commonjs', '--target', 'es2022', '--resolveJsonModule', '--esModuleInterop', '--skipLibCheck', '--strict', 'false', '--ignoreConfig', '--types', 'node', '--moduleResolution', 'node10', '--ignoreDeprecations', '6.0'], { cwd: app, stdio: 'inherit' })
  writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}')
  const require = createRequire(join(out, 'x.js'))
  const A = { ...require('./lib/chess.js'), ...require('./lib/progress.js') }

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
    return S
  }
  for (let i = 0; i < 2000; i++) {
    const x = randDoc(), y = randDoc()
    deepStrictEqual(JSON.parse(JSON.stringify(A.mergeState(x, y))), JSON.parse(JSON.stringify(W.mergeState(x, y))), 'mergeState differs')
    deepStrictEqual(JSON.parse(JSON.stringify(A.migrate(x))), JSON.parse(JSON.stringify(W.migrate(x))), 'migrate differs')
  }
  console.log('✓ migrate() and mergeState() identical over 2,000 random documents')
} finally { rmSync(out, { recursive: true, force: true }) }
