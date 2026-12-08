export type SoundKind =
  | 'sel'
  | 'mv'
  | 'cap'
  | 'king'
  | 'win'
  | 'lose'
  | 'no'
  | 'dice'
  | 'drag'
  | 'switch_on'
  | 'switch_off';

export type MusicCategory = 'instrumental' | 'voz';

export interface OnlineMusicTrack {
  id: string;
  title: string;
  style: string;
  category: MusicCategory;
  youtubeId: string;
  chords: readonly (readonly number[])[];
}

export const ONLINE_MUSIC_CATALOG: readonly OnlineMusicTrack[] = [
  {
    id: 'yt-lofi-focus',
    title: 'Lo-Fi Concentração',
    style: 'Instrumental · Chill',
    category: 'instrumental',
    youtubeId: 'jfKfPfyJRdk',
    chords: [
      [196, 247, 294],
      [175, 220, 262],
      [165, 196, 247],
      [147, 185, 220],
    ],
  },
  {
    id: 'yt-jazz-salao',
    title: 'Jazz Clássico de Salão',
    style: 'Instrumental · Jazz',
    category: 'instrumental',
    youtubeId: 'Dx5qFachd3A',
    chords: [
      [220, 261.63, 329.63],
      [196, 246.94, 293.66],
      [174.61, 220, 261.63],
      [164.81, 196, 246.94],
    ],
  },
  {
    id: 'yt-afro-savana',
    title: 'Afro Acoustic & Savana',
    style: 'Instrumental · Acústico',
    category: 'instrumental',
    youtubeId: '21qNxnCS8WU',
    chords: [
      [220, 277, 330],
      [196, 247, 294],
      [165, 208, 247],
      [185, 233, 277],
    ],
  },
  {
    id: 'yt-piano-noite',
    title: 'Piano Noturno',
    style: 'Instrumental · Piano',
    category: 'instrumental',
    youtubeId: '4oStw0r33so',
    chords: [
      [147, 175, 220],
      [131, 165, 196],
      [147, 185, 220],
      [165, 196, 247],
    ],
  },
  {
    id: 'yt-soul-voz',
    title: 'Soul & R&B Suave',
    style: 'Com Voz · Soul',
    category: 'voz',
    youtubeId: '5qap5aO4i9A',
    chords: [
      [196, 247, 294],
      [220, 277, 330],
      [175, 220, 262],
      [196, 247, 294],
    ],
  },
  {
    id: 'yt-bossa-voz',
    title: 'Bossa & Voz Acústica',
    style: 'Com Voz · Acústico',
    category: 'voz',
    youtubeId: 'Dx5qFachd3A',
    chords: [
      [147, 185, 220],
      [165, 208, 247],
      [131, 165, 196],
      [147, 185, 220],
    ],
  },
] as const;

export const MUSIC_TRACKS = ONLINE_MUSIC_CATALOG.map((t) => ({
  label: `${t.title} · ${t.category === 'voz' ? 'Com Voz' : 'Instrumental'}`,
  hasVoice: t.category === 'voz',
  chords: t.chords,
}));

const VOICE_LINES = [
  'Respira fundo. Pensa na tua próxima jogada.',
  'Cada peça tem o seu caminho. Domina o tabuleiro.',
  'Calma e foco. A armadilha certa decide o jogo.',
  'Joga com visão e paciência.',
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private chordStep = 0;
  private voiceIdx = 0;
  private lastDragAudioAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ac: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ac.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ac.sampleRate * 0.25);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      // Smooth brown-ish / wood friction noise
      const white = Math.random() * 2 - 1;
      prev = (prev + 0.12 * white) / 1.12;
      data[i] = prev * 2.4;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  playDragSlide(intensity = 1): void {
    const nowMs = performance.now();
    if (nowMs - this.lastDragAudioAt < 65) return;
    this.lastDragAudioAt = nowMs;

    const ac = this.ensureContext();
    if (!ac) return;
    const t = ac.currentTime;

    const src = ac.createBufferSource();
    src.buffer = this.getNoiseBuffer(ac);

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + Math.min(600, intensity * 260), t);
    bp.Q.value = 1.8;

    const gain = ac.createGain();
    const vol = Math.min(0.18, 0.06 + intensity * 0.05);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
    src.stop(t + 0.08);
  }

  play(kind: SoundKind): void {
    if (kind === 'no') return;
    if (kind === 'drag') {
      this.playDragSlide(1);
      return;
    }
    const ac = this.ensureContext();
    if (!ac) return;

    const t = ac.currentTime;

    if (kind === 'switch_on' || kind === 'switch_off') {
      // Crisp mechanical wall-outlet rocker snap
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'switch_on' ? 980 : 720, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'switch_on' ? 1650 : 340, t + 0.032);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.045);
      return;
    }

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

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const filter = ac.createBiquadFilter();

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

  startAmbientFallback(trackIndex: number, includeVoice = false): void {
    this.stopMusic();
    const ac = this.ensureContext();
    if (!ac) return;
    const track = ONLINE_MUSIC_CATALOG[trackIndex] || ONLINE_MUSIC_CATALOG[0];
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

      if (
        (includeVoice || track.category === 'voz') &&
        this.chordStep % 2 === 0 &&
        typeof speechSynthesis !== 'undefined'
      ) {
        const utter = new SpeechSynthesisUtterance(VOICE_LINES[this.voiceIdx++ % VOICE_LINES.length]);
        utter.lang = 'pt-PT';
        utter.rate = 0.85;
        utter.pitch = 0.85;
        utter.volume = 0.5;
        speechSynthesis.speak(utter);
      }
      this.chordStep++;
    };

    playPad();
    this.musicTimer = window.setInterval(playPad, 5000);
  }

  startMusic(trackIndex: number): void {
    this.startAmbientFallback(trackIndex);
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
