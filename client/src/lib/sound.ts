import { create } from 'zustand';
import { getSoundOn, saveSoundOn } from './storage';

/** Sons courts fabriqués par le navigateur : aucun fichier audio, et silence tant qu'on ne les active pas. */
export type Sound = 'step' | 'go' | 'good' | 'bad' | 'reveal' | 'fanfare';

type Note = [frequency: number, start: number, length: number];
const MELODIES: Record<Sound, { wave: OscillatorType; notes: Note[] }> = {
  step: { wave: 'sine', notes: [[520, 0, 0.09]] },
  go: { wave: 'square', notes: [[880, 0, 0.12]] },
  good: { wave: 'triangle', notes: [[660, 0, 0.09], [990, 0.09, 0.16]] },
  bad: { wave: 'triangle', notes: [[300, 0, 0.12], [210, 0.12, 0.2]] },
  reveal: { wave: 'sine', notes: [[440, 0, 0.08], [550, 0.08, 0.08], [700, 0.16, 0.14]] },
  fanfare: { wave: 'triangle', notes: [[523, 0, 0.14], [659, 0.14, 0.14], [784, 0.28, 0.14], [1047, 0.42, 0.4]] },
};

export const useSound = create<{ on: boolean }>(() => ({ on: getSoundOn() }));
let audio: AudioContext | null = null;

export function toggleSound(): void {
  const on = !useSound.getState().on;
  useSound.setState({ on });
  saveSoundOn(on);
  if (on) playSound('good');
}

export function playSound(sound: Sound): void {
  if (!useSound.getState().on) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const { wave, notes } = MELODIES[sound];
    for (const [frequency, start, length] of notes) {
      const at = audio.currentTime + start;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
    }
  } catch {
    /* audio indisponible : le jeu continue sans son */
  }
}
