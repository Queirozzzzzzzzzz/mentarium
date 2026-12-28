import { minute } from '../core/time.ts'

/** Longest time without interaction that still counts as study. Long reading and writing need more. */
export const patienceFor = (minutes: number): number => Math.max(3, 1.5 * minutes) * minute

/** Counts active time: only while the app is visible, and only until the student has been still for too long. */
export class ActiveClock {
  private counted = 0
  /** When counting last stopped to add up, or undefined while the app is hidden. */
  private from: number | undefined
  private touched: number
  private now: () => number
  private patience: number
  constructor(now: () => number, patience = patienceFor(0)) { this.now = now; this.patience = patience; this.from = this.touched = now() }

  private settle() {
    const now = this.now()
    if (this.from !== undefined) { this.counted += Math.max(0, Math.min(now, this.touched + this.patience) - this.from); this.from = now }
  }
  /** Active time since the last `take`. */
  get ms(): number { this.settle(); return this.counted }
  /** The student did something. */
  touch(): void { this.settle(); this.touched = this.now() }
  hide(): void { this.settle(); this.from = undefined }
  show(): void { if (this.from === undefined) this.from = this.touched = this.now() }
  /** Starts counting for a new activity, optionally with time already spent on it. */
  restart(patience: number, already = 0): void { this.settle(); this.counted = already; this.patience = patience; this.touch() }
  /** Gives back time that was taken but could not be used. */
  give(ms: number): void { this.counted += ms }
  /** Reads the time and starts again from zero. */
  take(): number { this.settle(); const { counted } = this; this.counted = 0; return counted }
}
