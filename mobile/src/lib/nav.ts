// Where each kind of plan task opens. Task keys travel as the `task` param so the screen can count progress.
import { router } from 'expo-router'
import { Task } from './progress'
import { PR } from './store'
import { themeFloor } from './training'

export function startTask(t: Task) {
  const task = t.key, target = t.n ? String(t.n) : undefined
  switch (t.k) {
    case 'theme': themeFloor(t); return router.push({ pathname: '/puzzles', params: { kind: 'set', set: t.ref!, task, target } })
    case 'rated': return router.push({ pathname: '/puzzles', params: { kind: 'rated', task, target } })
    case 'calc': return router.push({ pathname: '/puzzles', params: { kind: 'rated', calc: '1', task, target } })
    case 'review': return router.push({ pathname: '/puzzles', params: { kind: 'review', task, target } })
    case 'game': return router.push({ pathname: '/game', params: { task, tc: t.tc! } })
    case 'line': return router.push({ pathname: '/line', params: { id: t.ref!, mode: PR().lines[t.ref!]?.learned ? 'drill' : 'learn', task } })
    case 'drill': return router.push({ pathname: '/line', params: { id: t.ref!, mode: 'drill', task } })
    case 'lesson': return router.push({ pathname: '/lesson/[id]', params: { id: t.ref!, task } })
    case 'traps': return router.push({ pathname: '/traps', params: { task } })
    case 'name': return router.push({ pathname: '/quiz', params: { task } })
    case 'due': return router.push({ pathname: '/queue', params: { kind: 'due', task } })
    case 'eco': return router.push({ pathname: '/queue', params: { kind: 'practice', side: 'alt', count: '3', task, title: 'Opening explorer' } })
  }
}

/** Back to the Today tab, closing any trainer screens on top of it. */
export function backToToday() {
  if (router.canDismiss()) router.dismissAll()
  router.navigate('/')
}
