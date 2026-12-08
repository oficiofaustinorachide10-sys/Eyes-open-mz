import { MusicGenre } from '../types/game';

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

export const MUSIC_GENRES: readonly MusicGenre[] = [
  'Instrumental',
  'Clássica',
  'Piano',
  'Jazz',
  'Ambiente',
  'Cinematográfica',
  'Relaxante',
  'Épica',
] as const;

export interface OnlineMusicTrack {
  id: string;
  title: string;
  artist: string;
  genre: MusicGenre;
  style: string;
  category: MusicCategory;
  youtubeId: string;
  chords: readonly (readonly number[])[];
}

export const ONLINE_MUSIC_CATALOG: readonly OnlineMusicTrack[] = [
  {
    id: 'yt-lofi-instrumental',
    title: 'Concentração Noturna',
    artist: 'Lo-Fi Estúdio',
    genre: 'Instrumental',
    style: 'Instrumental · Foco',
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
    id: 'yt-classica-corde',
    title: 'Adágio de Câmara',
    artist: 'Orquestra Clássica',
    genre: 'Clássica',
    style: 'Clássica · Cordas',
    category: 'instrumental',
    youtubeId: '4Tr0otuiQuU',
    chords: [
      [220, 261.63, 329.63],
      [196, 246.94, 329.63],
      [174.61, 220, 261.63],
      [164.81, 207.65, 246.94],
    ],
  },
  {
    id: 'yt-piano-noite',
    title: 'Piano no Salão Escuro',
    artist: 'Solo de Cauda',
    genre: 'Piano',
    style: 'Piano · Noturno',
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
    id: 'yt-jazz-salao',
    title: 'Jazz Clássico de Salão',
    artist: 'Quarteto Maputo',
    genre: 'Jazz',
    style: 'Jazz · Club Lounge',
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
    id: 'yt-ambiente-chuva',
    title: 'Ambiente de Sala & Lareira',
    artist: 'Atmosfera Profunda',
    genre: 'Ambiente',
    style: 'Ambiente · Espacial',
    category: 'instrumental',
    youtubeId: '21qNxnCS8WU',
    chords: [
      [130.81, 196, 246.94],
      [146.83, 220, 261.63],
      [164.81, 246.94, 293.66],
      [130.81, 196, 261.63],
    ],
  },
  {
    id: 'yt-cinematografica-trono',
    title: 'Horizonte Cinematográfico',
    artist: 'Banda Sonora Original',
    genre: 'Cinematográfica',
    style: 'Cinematográfica · Drama',
    category: 'instrumental',
    youtubeId: '5qap5aO4i9A',
    chords: [
      [146.83, 220, 293.66],
      [130.81, 196, 261.63],
      [116.54, 174.61, 233.08],
      [130.81, 196, 246.94],
    ],
  },
  {
    id: 'yt-relaxante-medit',
    title: 'Brisa Relaxante do Índico',
    artist: 'Acústico Suave',
    genre: 'Relaxante',
    style: 'Relaxante · Calma',
    category: 'voz',
    youtubeId: '1ZYbU82GVz4',
    chords: [
      [196, 247, 294],
      [220, 277, 330],
      [175, 220, 262],
      [196, 247, 294],
    ],
  },
  {
    id: 'yt-epica-mestres',
    title: 'Duelo Épico dos Mestres',
    artist: 'Sinfonia Real',
    genre: 'Épica',
    style: 'Épica · Orquestral',
    category: 'voz',
    youtubeId: 'ASj81daun5Q',
    chords: [
      [110, 164.81, 220, 261.63],
      [98, 146.83, 196, 246.94],
      [87.31, 130.81, 174.61, 220],
      [82.41, 123.47, 164.81, 207.65],
    ],
  },
] as const;

export interface AudioSettings {
  voiceEnabled: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  pieceSoundsEnabled: boolean;
  musicVolume: number; // 0..100
  musicMuted: boolean;
  sfxVolume: number; // 0..100
}

const SETTINGS_KEY = 'salajogos_audio_settings_v2';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  voiceEnabled: true,
  musicEnabled: true,
  sfxEnabled: true,
  pieceSoundsEnabled: true,
  musicVolume: 65,
  musicMuted: false,
  sfxVolume: 85,
};

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      voiceEnabled: parsed.voiceEnabled ?? DEFAULT_AUDIO_SETTINGS.voiceEnabled,
      musicEnabled: parsed.musicEnabled ?? DEFAULT_AUDIO_SETTINGS.musicEnabled,
      sfxEnabled: parsed.sfxEnabled ?? DEFAULT_AUDIO_SETTINGS.sfxEnabled,
      pieceSoundsEnabled: parsed.pieceSoundsEnabled ?? DEFAULT_AUDIO_SETTINGS.pieceSoundsEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(100, parsed.musicVolume))
          : DEFAULT_AUDIO_SETTINGS.musicVolume,
      musicMuted: Boolean(parsed.musicMuted),
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(100, parsed.sfxVolume))
          : DEFAULT_AUDIO_SETTINGS.sfxVolume,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

const VOICE_LINES = [
  'Respira fundo. Analisa as diagonais antes de avançar.',
  'Cada peça tem o seu papel. Domina o centro do tabuleiro.',
  'Calma e precisão. Uma boa armadilha decide a partida.',
  'Mantém a defesa firme e procura o momento certo do golpe.',
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private chordStep = 0;
  private voiceIdx = 0;
  private lastDragAudioAt = 0;
  private lastSpokenAt = 0;
  private settings: AudioSettings = loadAudioSettings();

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    this.settings = { ...this.settings, ...patch };
    saveAudioSettings(this.settings);
    if ((!this.settings.musicEnabled || this.settings.musicMuted) && this.musicTimer !== null) {
      this.stopMusic();
    }
    if (!this.settings.voiceEnabled && typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
    }
    return this.getSettings();
  }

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
      const white = Math.random() * 2 - 1;
      prev = (prev + 0.12 * white) / 1.12;
      data[i] = prev * 2.4;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  speak(text: string, minIntervalMs = 2200): void {
    if (!this.settings.voiceEnabled || typeof speechSynthesis === 'undefined') return;
    const clean = text.trim();
    if (!clean) return;
    const now = performance.now();
    if (now - this.lastSpokenAt < minIntervalMs) return;
    this.lastSpokenAt = now;

    try {
      speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'pt-PT';
      utter.rate = 0.94;
      utter.pitch = 0.95;
      utter.volume = Math.max(0.15, Math.min(1, this.settings.sfxVolume / 100));
      speechSynthesis.speak(utter);
    } catch {
      // ignore if browser blocks speech
    }
  }

  playDragSlide(intensity = 1): void {
    if (!this.settings.pieceSoundsEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastDragAudioAt < 65) return;
    this.lastDragAudioAt = nowMs;

    const ac = this.ensureContext();
    if (!ac) return;
    const t = ac.currentTime;
    const scale = Math.max(0, Math.min(1, this.settings.sfxVolume / 100));

    const src = ac.createBufferSource();
    src.buffer = this.getNoiseBuffer(ac);

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480 + Math.min(620, intensity * 250), t);
    bp.Q.value = 1.9;

    const gain = ac.createGain();
    const vol = Math.min(0.18, (0.06 + intensity * 0.05) * scale);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.002, vol), t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
    src.stop(t + 0.085);
  }

  play(kind: SoundKind): void {
    if (kind === 'no') return;
    if (kind === 'drag') {
      this.playDragSlide(1);
      return;
    }

    const isPieceKind = kind === 'sel' || kind === 'mv';
    if (isPieceKind && !this.settings.pieceSoundsEnabled) return;
    if (!isPieceKind && !this.settings.sfxEnabled) return;

    const ac = this.ensureContext();
    if (!ac) return;

    const t = ac.currentTime;
    const scale = Math.max(0.05, Math.min(1, this.settings.sfxVolume / 100));

    if (kind === 'switch_on' || kind === 'switch_off') {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'switch_on' ? 980 : 720, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'switch_on' ? 1650 : 340, t + 0.032);
      gain.gain.setValueAtTime(0.14 * scale, t);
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
        g.gain.exponentialRampToValueAtTime(0.14 * scale, t + idx * 0.08 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.45);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t + idx * 0.08);
        o.stop(t + idx * 0.08 + 0.48);
      });
      return;
    }

    if (kind === 'lose') {
      [293.66, 246.94, 196].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t + idx * 0.11);
        g.gain.setValueAtTime(0.11 * scale, t + idx * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.11 + 0.28);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t + idx * 0.11);
        o.stop(t + idx * 0.11 + 0.3);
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
        g.gain.setValueAtTime(0.12 * scale, t + offset);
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
    filter.frequency.value = kind === 'king' ? 700 : kind === 'sel' ? 520 : 320;
    osc.type = kind === 'king' ? 'triangle' : 'sine';

    const startFreq = kind === 'king' ? 320 : kind === 'cap' ? 175 : kind === 'sel' ? 280 : 138;
    const endFreq = kind === 'king' ? 185 : kind === 'sel' ? 160 : 54;

    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.13);

    gain.gain.setValueAtTime((kind === 'sel' ? 0.095 : 0.19) * scale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  startAmbientFallback(trackIndex: number, includeVoice = false): void {
    this.stopMusic();
    if (!this.settings.musicEnabled || this.settings.musicMuted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const track = ONLINE_MUSIC_CATALOG[trackIndex] || ONLINE_MUSIC_CATALOG[0];
    this.chordStep = 0;

    const playPad = () => {
      if (!this.settings.musicEnabled || this.settings.musicMuted) return;
      const now = ac.currentTime;
      const chord = track.chords[this.chordStep % track.chords.length];
      const volScale = Math.max(0.05, this.settings.musicVolume / 100);
      chord.forEach((freq) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.045 * volScale, now + 1.8);
        g.gain.linearRampToValueAtTime(0, now + 6.5);
        o.connect(g);
        g.connect(ac.destination);
        o.start(now);
        o.stop(now + 6.7);
      });

      if (
        this.settings.voiceEnabled &&
        (includeVoice || track.category === 'voz') &&
        this.chordStep % 3 === 0 &&
        typeof speechSynthesis !== 'undefined'
      ) {
        this.speak(VOICE_LINES[this.voiceIdx++ % VOICE_LINES.length], 8000);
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
  }
}

export const soundEngine = new SoundEngine();
