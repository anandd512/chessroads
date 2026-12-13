// Board and feedback sounds: the same clips as the website (../sounds, copied to assets/sounds by
// scripts/extract-content.mjs; licenses/SOUNDS.md). Each file is named after what it's for. On/off is PR().set.sound,
// the setting the website uses too, so it syncs. Sounds follow the silent switch and mix with any music playing.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import { PR } from './store'

const FILES = {
  'move-self': require('../../assets/sounds/move-self.wav'),
  'move-opponent': require('../../assets/sounds/move-opponent.wav'),
  capture: require('../../assets/sounds/capture.wav'),
  castle: require('../../assets/sounds/castle.wav'),
  'move-check': require('../../assets/sounds/move-check.wav'),
  promote: require('../../assets/sounds/promote.wav'),
  'game-end': require('../../assets/sounds/game-end.wav'),
  illegal: require('../../assets/sounds/illegal.wav'),
  'puzzle-correct': require('../../assets/sounds/puzzle-correct.wav'),
  'puzzle-wrong': require('../../assets/sounds/puzzle-wrong.wav'),
  correct: require('../../assets/sounds/correct.wav'),
  incorrect: require('../../assets/sounds/incorrect.wav'),
  'game-win': require('../../assets/sounds/game-win.wav'),
  'game-lose': require('../../assets/sounds/game-lose.wav'),
  'lesson-pass': require('../../assets/sounds/lesson-pass.wav'),
} as const
export type SoundName = keyof typeof FILES

const players: Partial<Record<SoundName, AudioPlayer>> = {}
let modeSet = false

function player(n: SoundName) {
  if (!modeSet) { modeSet = true; setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {}) }
  return (players[n] = players[n] || createAudioPlayer(FILES[n]))
}

/** Plays a clip (from the start, so quick repeats aren't swallowed). Never throws. */
export function sound(n: SoundName, delayMs = 0) {
  if (!PR().set.sound) return
  const go = () => { try { const p = player(n); p.seekTo(0).then(() => p.play(), () => p.play()) } catch { /* no sound is fine */ } }
  if (delayMs) setTimeout(go, delayMs); else go()
}

/** Loads the board's clips before the first move, so it isn't silent. */
export function warmBoardSounds() {
  if (!PR().set.sound) return
  try { (['move-self', 'move-opponent', 'capture', 'castle', 'move-check', 'promote', 'game-end', 'illegal'] as SoundName[]).forEach(player) } catch { /* ignore */ }
}
