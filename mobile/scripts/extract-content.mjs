// Generates the iOS app's content from the web app, so both always teach the same thing.
//
//   node scripts/extract-content.mjs
//
// index.html is the single source of truth. This copies out:
//   src/content/core.json    openings, traps, lessons (foundations, middlegame, endgame), alternative moves, puzzle sets
//   src/content/eco.json     the opening encyclopedia (loaded lazily by the app)
//   src/content/static.json  THEMES, THEME_GROUPS, OPENING_SETS, OPENING_NAMES, PLANS (one 24-week plan per road), COURSES, FEAT_IDEAS
//   src/content/pieces.json  the board's piece set (Cburnett, Wikimedia Commons), so the app draws the same pieces
//   assets/sounds/*.wav      the board and feedback sounds, copied from ../sounds (Kenney, CC0)
//   assets/engine/engine.html  Stockfish 19 light (from ../engine) packed into one offline page
// Run it again after changing content in index.html, then run `node ../tools/validate-content.mjs`.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Buffer } from 'node:buffer'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const out = join(here, '..')
const html = readFileSync(join(root, 'index.html'), 'utf8')

// 1. Embedded JSON content.
const dataMatch = /<script id="data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)
if (!dataMatch) throw new Error('Could not find the <script id="data"> block in index.html')
const D = JSON.parse(dataMatch[1])
const { eco, ...core } = D
mkdirSync(join(out, 'src', 'content'), { recursive: true })
writeFileSync(join(out, 'src', 'content', 'core.json'), JSON.stringify(core))
writeFileSync(join(out, 'src', 'content', 'eco.json'), JSON.stringify(eco))

// 2. Teaching content that lives as JavaScript constants in the page.
const start = html.indexOf('// ===== Static teaching content')
const end = html.indexOf('// ===== App =====')
if (start < 0 || end < 0) throw new Error('Could not find the static teaching content section in index.html')
const names = ['THEMES', 'THEME_GROUPS', 'OPENING_SETS', 'OPENING_NAMES', 'PLANS', 'COURSES', 'FEAT_IDEAS']
const ctx = vm.createContext({})
vm.runInContext(html.slice(start, end) + `;globalThis.__out={${names.join(',')}}`, ctx)
writeFileSync(join(out, 'src', 'content', 'static.json'), JSON.stringify(ctx.__out))

// 2b. The piece set: the PIECES map in the page's board code.
const piecesMatch = /\nconst PIECES=(\{.*?\});\n/.exec(html)
if (!piecesMatch) throw new Error('Could not find the PIECES map in index.html')
const PIECES = JSON.parse(piecesMatch[1])
if (Object.keys(PIECES).length !== 12) throw new Error('Expected 12 pieces in PIECES')
writeFileSync(join(out, 'src', 'content', 'pieces.json'), JSON.stringify(PIECES))

// 2c. Sounds: the same clips as the website.
mkdirSync(join(out, 'assets', 'sounds'), { recursive: true })
const sounds = readdirSync(join(root, 'sounds')).filter((f) => f.endsWith('.wav'))
for (const f of sounds) copyFileSync(join(root, 'sounds', f), join(out, 'assets', 'sounds', f))

// 3. The engine: the same Stockfish build the website uses, as one page the app runs in a hidden WebView.
//    The WebAssembly binary is inlined as base64 and handed to the loader as `wasmBinary`, so nothing is fetched.
const sfJs = readFileSync(join(root, 'engine', 'stockfish-19-lite-single.js'), 'utf8')
const sfWasm = readFileSync(join(root, 'engine', 'stockfish-19-lite-single.wasm')).toString('base64')
const bridge = `
(function(){
  var post=function(l){try{window.ReactNativeWebView.postMessage(String(l));}catch(e){}};
  var mod=null,queue=[],pending=[];
  function run(c){mod.ccall('command',null,['string'],[c],{async:/^go\\b/.test(c)});}
  function flush(){while(queue.length&&!(mod._isSearching&&mod._isSearching()))run(queue.shift());}
  window.sfCmd=function(c){c=String(c).trim();if(!mod){pending.push(c);return;}
    if(c.slice(0,2)==='go'||c.slice(0,9)==='setoption')queue.push(c);else run(c);flush();};
  try{
    var bin=atob(window.SF_WASM),bytes=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);window.SF_WASM=null;
    var factory=document.getElementById('sf')._exports;
    factory({wasmBinary:bytes,listener:post,locateFile:function(f){return f;}}).then(function(m){
      (function ready(){if(m._isReady&&!m._isReady())return setTimeout(ready,10);
        mod=m;m.onDoneSearching=function(){setTimeout(flush,1);};var p=pending;pending=[];p.forEach(window.sfCmd);post('__loaded__');})();
    }).catch(function(e){post('__error__ '+e);});
  }catch(e){post('__error__ '+e);}
})();`
const page = `<!doctype html><html><head><meta charset="utf-8"><title>engine</title></head><body>
<script>window.SF_WASM="${sfWasm}";</script>
<script id="sf">${sfJs.replace(/<\/script/gi, '<\\/script')}</script>
<script>${bridge}</script></body></html>`
mkdirSync(join(out, 'assets', 'engine'), { recursive: true })
writeFileSync(join(out, 'assets', 'engine', 'engine.html'), page)

const kb = (s) => Math.round(Buffer.byteLength(s) / 1024) + ' KB'
console.log('sounds', sounds.length, '· core.json', kb(JSON.stringify(core)), '· eco.json', kb(JSON.stringify(eco)), '· engine.html', kb(page))
console.log('openings', core.openings.length, '· traps', core.traps.length, '· lessons', core.basics.length + core.mid.length + core.end.length, '· roads', Object.entries(ctx.__out.PLANS).map(([k, p]) => k + ' (' + p.length + ' weeks)').join(', '))
