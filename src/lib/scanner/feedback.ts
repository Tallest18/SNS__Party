/**
 * Sound + vibration so door staff don't have to read the screen in a loud, dark room:
 * one short high beep = let in, two low buzzes = stop.
 */
import type { ScanTone } from './offline';

let audio: AudioContext | null = null;

/** Call from a tap (browsers only allow sound after the user has touched the page). */
export function unlockSound(): void {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return;
  audio ??= new AudioContext();
  void audio.resume().catch(() => undefined);
}

function beep(frequency: number, startsIn: number, seconds: number) {
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'square';
  oscillator.frequency.value = frequency;
  const start = audio.currentTime + startsIn;
  gain.gain.setValueAtTime(0.18, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

export const VIBRATION: Record<ScanTone, number[]> = {
  valid: [80],
  used: [250, 100, 250],
  invalid: [400, 100, 400],
};

export function signal(tone: ScanTone): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(VIBRATION[tone]);
  try {
    if (tone === 'valid') beep(1320, 0, 0.12);
    else {
      beep(220, 0, 0.22);
      beep(220, 0.3, 0.22);
    }
  } catch {
    // No sound is fine: the screen colour is the real signal.
  }
}
