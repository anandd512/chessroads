// Stockfish 19 light, the same build the website runs, inside a hidden WebView (WKWebView runs WebAssembly in its
// own process, so searches never block the UI). It loads the first time a board screen needs it and works offline.
// think() has the same contract as the website's: best move + score from the side to move's point of view.
import React, { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { Chess, MATE, Move } from './chess'

type Listener = (line: string) => void
let listeners: Listener[] = []
let send: ((cmd: string) => void) | null = null
let mountHost: (() => void) | null = null
let ready: Promise<void> | null = null
let chain: Promise<unknown> = Promise.resolve()
let readyResolve: (() => void) | null = null
let readyReject: ((e: Error) => void) | null = null

function wait(pred: (l: string) => boolean, onLine: Listener | null, ms = 20000): Promise<string> {
  return new Promise((res, rej) => {
    const fn: Listener = (line) => { onLine?.(line); if (pred(line)) { listeners = listeners.filter((x) => x !== fn); clearTimeout(t); res(line) } }
    const t = setTimeout(() => { listeners = listeners.filter((x) => x !== fn); rej(new Error('engine timeout')) }, ms)
    listeners.push(fn)
  })
}

function start(): Promise<void> {
  if (ready) return ready
  ready = (async () => {
    const loaded = new Promise<void>((res, rej) => { readyResolve = res; readyReject = rej })
    mountHost?.()
    const t = setTimeout(() => readyReject?.(new Error('engine failed to load')), 30000)
    await loaded; clearTimeout(t)
    send!('uci'); await wait((l) => l === 'uciok', null, 15000)
    send!('setoption name Hash value 16'); send!('isready'); await wait((l) => l === 'readyok', null)
  })()
  ready.catch(() => { ready = null }) // a failed load is retried next time
  return ready
}
/** Starts loading the engine in the background (call when a board screen opens). */
export function warmEngine() { start().catch(() => {}) }

/** Best move for the side to move: {move, score} (centipawns; mates as ±(MATE − plies)), or null if unavailable. */
export function think(g: Chess, ms: number): Promise<{ move: Move; score: number } | null> {
  const fen = g.fen()
  const job = chain.then(async () => {
    try { await start() } catch { return null }
    let score = 0; let line: string
    send!('position fen ' + fen); send!('go movetime ' + Math.max(100, ms | 0))
    try {
      line = await wait((l) => l.startsWith('bestmove') || l.startsWith('__error__'), (l) => {
        if (!l.startsWith('info') || l.indexOf(' pv ') < 0) return
        const m = / score (cp|mate) (-?\d+)/.exec(l)
        if (m) { const v = +m[2]; score = m[1] === 'cp' ? v : v > 0 ? MATE - (2 * v - 1) : -MATE + 2 * -v }
      }, ms + 8000)
    } catch { try { send!('stop') } catch { /* ignore */ } return null }
    const u = line.split(' ')[1]; if (!u || u === '(none)' || line.startsWith('__error__')) return null
    const mv = new Chess(fen).findUci(u); return mv ? { move: mv, score } : null
  })
  chain = job.catch(() => null)
  return job
}

/** Mount once at the root. Renders nothing visible; the WebView only exists after the engine is first needed. */
export function EngineHost() {
  const [html, setHtml] = useState<string | null>(null)
  // Bumped on every (re)start so a retry after a failed load remounts the WebView; setting the same html string
  // again would not re-render, '__loaded__' would never arrive, and the engine would stay unavailable until relaunch.
  const [gen, setGen] = useState(0)
  const ref = useRef<WebView<object>>(null) // explicit props type: webview 14 defaults to never under RN 0.88 strict types
  useEffect(() => {
    mountHost = async () => {
      try {
        const asset = await Asset.fromModule(require('../../assets/engine/engine.html')).downloadAsync()
        const text = await new File(asset.localUri || asset.uri).text()
        setGen((n) => n + 1); setHtml(text)
      } catch (e) { readyReject?.(e as Error) }
    }
    send = (cmd) => ref.current?.injectJavaScript(`window.sfCmd(${JSON.stringify(cmd)});true;`)
    return () => { mountHost = null; send = null }
  }, [])
  if (!html) return null
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -10, top: -10 }} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <WebView<object>
        key={gen}
        ref={ref}
        source={{ html, baseUrl: '' }}
        originWhitelist={['*']}
        javaScriptEnabled
        onMessage={(e: WebViewMessageEvent) => {
          const line = e.nativeEvent.data
          if (line === '__loaded__') { readyResolve?.(); return }
          if (line.startsWith('__error__')) readyReject?.(new Error(line))
          for (const f of [...listeners]) f(line)
        }}
        onContentProcessDidTerminate={() => { ready = null; setHtml(null) }}
      />
    </View>
  )
}
