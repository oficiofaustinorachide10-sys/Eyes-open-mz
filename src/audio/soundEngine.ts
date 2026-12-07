export type SoundKind = 'sel' | 'mv' | 'cap' | 'king' | 'win' | 'lose' | 'no' | 'dice';

export const MUSIC_TRACKS = [
  {
    label: '🌿 Calma · instrumental',
    hasVoice: false,
    chords: [
      [196, 247, 294],
      [175, 220, 262],
      [165, 196, 247],
      [147, 185, 220],
    ],
  },
  {
    label: '🌅 Savana · instrumental',
    hasVoice: false,
    chords: [
      [220, 277, 330],
      [196, 247, 294],
      [165, 208, 247],
      [185, 233, 277],
    ],
  },
  {
    label: '🌙 Noite · instrumental',
    hasVoice: false,
    chords: [
      [147, 175, 220],
      [131, 165, 196],
      [147, 185, 220],
      [165, 196, 247],
    ],
  },
  {
    label: '🎙 Coragem · com voz',
    hasVoice: true,
    chords: [
      [196, 247, 294],
      [220, 277, 330],
      [175, 220, 262],
      [196, 247, 294],
    ],
  },
  {
    label: '🎙 Foco · com voz',
    hasVoice: true,
    chords: [
      [147, 185, 220],
      [165, 208, 247],
      [131, 165, 196],
      [147, 185, 220],
    ],
  },
] as const;

const VOICE_LINES = [
  'Respira fundo. Pensa na tua próxima jogada.',
  'Cada peça tem o seu caminho. Tu és o rei do tabuleiro.',
  'Calma e foco. A vitória vem a quem espera.',
  'Joga com o coração e com a cabeça.',
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private chordStep = 0;
  private voiceIdx = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(kind: SoundKind): void {
    if (kind === 'no') return;
    const ac = this.ensureContext();
    if (!ac) return;

    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const filter = ac.createBiquadFilter();

    if (kind === 'win') {
      [261.63, 329.63, 392, 523.25].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t + idx * 0.08);
        g.gain.setValueAtTime(0.001, t + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.14, t + idx * 0.08 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.45);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t + idx * 0.08);
        o.stop(t + idx * 0.08 + 0.48);
      });
      return;
    }

    if (kind === 'dice') {
      [0, 0.07, 0.14].forEach((offset) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(220 + Math.random() * 110, t + offset);
        o.frequency.exponentialRampToValueAtTime(90, t + offset + 0.05);
        g.gain.setValueAtTime(0.12, t + offset);
        g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.055);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t + offset);
        o.stop(t + offset + 0.06);
      });
      return;
    }

    filter.type = 'lowpass';
    filter.frequency.value = kind === 'king' ? 680 : 310;
    osc.type = kind === 'king' ? 'triangle' : 'sine';

    const startFreq = kind === 'king' ? 320 : kind === 'cap' ? 165 : kind === 'sel' ? 240 : 135;
    const endFreq = kind === 'king' ? 180 : 52;

    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.13);

    gain.gain.setValueAtTime(kind === 'sel' ? 0.09 : 0.19, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  startMusic(trackIndex: number): void {
    this.stopMusic();
    const ac = this.ensureContext();
    if (!ac) return;
    const track = MUSIC_TRACKS[trackIndex] || MUSIC_TRACKS[0];
    this.chordStep = 0;

    const playPad = () => {
      const now = ac.currentTime;
      const chord = track.chords[this.chordStep % track.chords.length];
      chord.forEach((freq) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.045, now + 1.8);
        g.gain.linearRampToValueAtTime(0, now + 6.5);
        o.connect(g);
        g.connect(ac.destination);
        o.start(now);
        o.stop(now + 6.7);
      });

      if (track.hasVoice && this.chordStep % 2 === 0 && typeof speechSynthesis !== 'undefined') {
        const utter = new SpeechSynthesisUtterance(VOICE_LINES[this.voiceIdx++ % VOICE_LINES.length]);
        utter.lang = 'pt-PT';
        utter.rate = 0.85;
        utter.pitch = 0.85;
        utter.volume = 0.55;
        speechSynthesis.speak(utter);
      }
      this.chordStep++;
    };

    playPad();
    this.musicTimer = window.setInterval(playPad, 5000);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
    }
  }
}

export const soundEngine = new SoundEngine();
