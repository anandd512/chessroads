// Hands the just-ended session's summary to the summary screen.
import type { Summary } from './training'
let last: Summary | null = null
export const setLastSummary = (s: Summary) => { last = s }
export const lastSummary = () => last
