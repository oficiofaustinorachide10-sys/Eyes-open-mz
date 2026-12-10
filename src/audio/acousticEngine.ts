// Real-time Web Audio API acoustic formant synthesizer + Portuguese Web Speech companion
// Explicitly distinguishes synthesized acoustic formants from natural human speech recordings.

export interface AcousticPlaybackResult {
  methodLabel: string;
  peakFrequenciesHz: number[];
  durationMs: number;
}

class AcousticSpeechEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.78;
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getWaveformAndSpectrum(): { timeDomain: Uint8Array; frequency: Uint8Array } | null {
    if (!this.analyser) return null;
    const timeDomain = new Uint8Array(this.analyser.frequencyBinCount);
    const frequency = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(timeDomain);
    this.analyser.getByteFrequencyData(frequency);
    return { timeDomain, frequency };
  }

  /**
   * Synthesizes a sustained vocalic formant sound (F1, F2, F3 + optional nasal pole)
   * driven by a sawtooth glottal pulse source (F0 ~ 135 Hz) through parallel bandpass filters.
   */
  public playFormantVowel(
    f1: number,
    f2: number,
    f3: number,
    nasal = false,
    durationSec = 0.65,
    fundamentalHz = 132
  ): AcousticPlaybackResult {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(fundamentalHz, now);
    // Slight natural pitch declination across vowel
    osc.frequency.linearRampToValueAtTime(fundamentalHz * 0.93, now + durationSec);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.32, now + 0.045);
    masterGain.gain.setValueAtTime(0.28, now + durationSec - 0.08);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const f1Filter = ctx.createBiquadFilter();
    f1Filter.type = 'bandpass';
    f1Filter.frequency.setValueAtTime(f1, now);
    f1Filter.Q.setValueAtTime(6.5, now);

    const f2Filter = ctx.createBiquadFilter();
    f2Filter.type = 'bandpass';
    f2Filter.frequency.setValueAtTime(f2, now);
    f2Filter.Q.setValueAtTime(8.5, now);

    const f3Filter = ctx.createBiquadFilter();
    f3Filter.type = 'bandpass';
    f3Filter.frequency.setValueAtTime(f3, now);
    f3Filter.Q.setValueAtTime(10.0, now);

    const g1 = ctx.createGain();
    g1.gain.value = 1.0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.65;
    const g3 = ctx.createGain();
    g3.gain.value = 0.25;

    osc.connect(f1Filter).connect(g1).connect(masterGain);
    osc.connect(f2Filter).connect(g2).connect(masterGain);
    osc.connect(f3Filter).connect(g3).connect(masterGain);

    if (nasal) {
      const nasalPole = ctx.createBiquadFilter();
      nasalPole.type = 'bandpass';
      nasalPole.frequency.setValueAtTime(260, now);
      nasalPole.Q.setValueAtTime(5.0, now);
      const gn = ctx.createGain();
      gn.gain.value = 0.72;
      osc.connect(nasalPole).connect(gn).connect(masterGain);
    }

    if (this.analyser) {
      masterGain.connect(this.analyser);
    } else {
      masterGain.connect(ctx.destination);
    }

    osc.start(now);
    osc.stop(now + durationSec + 0.02);

    return {
      methodLabel: 'Síntese Acústica de Formantes (Web Audio)',
      peakFrequenciesHz: [f1, f2, f3],
      durationMs: Math.round(durationSec * 1000),
    };
  }

  /**
   * Synthesizes CV syllable with configurable Voice Onset Time (VOT in ms)
   * ideal for demonstrating voiced (/b, d, g/) vs voiceless (/p, t, k/) plosive contrast.
   */
  public playPlosiveSyllable(
    votMs: number,
    burstCenterHz = 1400,
    vowelFormants: [number, number, number] = [740, 1280, 2500]
  ): AcousticPlaybackResult {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const votSec = Math.max(0, Math.min(0.16, votMs / 1000));

    // Noise burst buffer for release transient + aspiration
    const bufferSize = Math.floor(ctx.sampleRate * (0.025 + votSec));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = i < ctx.sampleRate * 0.015 ? 1.0 : 0.35;
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const burstFilter = ctx.createBiquadFilter();
    burstFilter.type = 'bandpass';
    burstFilter.frequency.setValueAtTime(burstCenterHz, now);
    burstFilter.Q.setValueAtTime(3.2, now);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.35, now);
    burstGain.gain.exponentialRampToValueAtTime(0.01, now + 0.025 + votSec);

    noiseSrc.connect(burstFilter).connect(burstGain);
    if (this.analyser) burstGain.connect(this.analyser);
    else burstGain.connect(ctx.destination);

    noiseSrc.start(now);

    // Pre-voicing if VOT <= 5ms (typical negative/zero VOT in Portuguese voiced stops)
    const voicingStart = votMs <= 8 ? now : now + votSec;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(128, voicingStart);
    osc.frequency.linearRampToValueAtTime(118, voicingStart + 0.34);

    const vGain = ctx.createGain();
    vGain.gain.setValueAtTime(0.001, voicingStart);
    vGain.gain.exponentialRampToValueAtTime(0.3, voicingStart + 0.025);
    vGain.gain.exponentialRampToValueAtTime(0.0001, voicingStart + 0.36);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(250, voicingStart);
    f1.frequency.exponentialRampToValueAtTime(vowelFormants[0], voicingStart + 0.05);
    f1.Q.value = 6;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(burstCenterHz * 0.85, voicingStart);
    f2.frequency.exponentialRampToValueAtTime(vowelFormants[1], voicingStart + 0.05);
    f2.Q.value = 8;

    osc.connect(f1).connect(vGain);
    osc.connect(f2).connect(vGain);
    if (this.analyser) vGain.connect(this.analyser);
    else vGain.connect(ctx.destination);

    osc.start(voicingStart);
    osc.stop(voicingStart + 0.38);

    return {
      methodLabel: `Síntese Acústica Plosiva (VOT = ${votMs} ms)`,
      peakFrequenciesHz: [burstCenterHz, vowelFormants[0], vowelFormants[1]],
      durationMs: Math.round((votSec + 0.38) * 1000),
    };
  }

  /**
   * Synthesizes fricative turbulent spectrum (voiced adds 130Hz glottal buzz).
   */
  public playFricative(centerHz: number, voiced: boolean, durationSec = 0.48): AcousticPlaybackResult {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(centerHz, now);
    bp.Q.setValueAtTime(2.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.exponentialRampToValueAtTime(0.24, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    noiseSrc.connect(bp).connect(nGain);
    if (this.analyser) nGain.connect(this.analyser);
    else nGain.connect(ctx.destination);
    noiseSrc.start(now);

    if (voiced) {
      const glottal = ctx.createOscillator();
      glottal.type = 'sawtooth';
      glottal.frequency.setValueAtTime(125, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      const gGain = ctx.createGain();
      gGain.gain.setValueAtTime(0.001, now);
      gGain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
      gGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      glottal.connect(lp).connect(gGain);
      if (this.analyser) gGain.connect(this.analyser);
      else gGain.connect(ctx.destination);
      glottal.start(now);
      glottal.stop(now + durationSec + 0.02);
    }

    return {
      methodLabel: `Síntese Acústica Fricativa (${voiced ? 'Sonora' : 'Surda'})`,
      peakFrequenciesHz: voiced ? [125, centerHz] : [centerHz],
      durationMs: Math.round(durationSec * 1000),
    };
  }

  /**
   * Uses browser Web Speech API in Portuguese when speaking real example words or didactic sentences.
   */
  public speakPortuguese(text: string, variety: 'pt-PT' | 'pt-BR' = 'pt-PT', rate = 0.92): string {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return 'Síntese vocal do navegador indisponível neste dispositivo.';
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const targetLang = variety === 'pt-BR' ? 'pt-BR' : 'pt-PT';
      const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
      const anyPtVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (exactVoice) utter.voice = exactVoice;
      else if (anyPtVoice) utter.voice = anyPtVoice;
      utter.lang = targetLang;
      utter.rate = rate;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
      return `Síntese Vocal Automática (${exactVoice?.lang || anyPtVoice?.lang || targetLang})`;
    } catch {
      return 'Síntese vocal não suportada';
    }
  }

  public stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const acousticEngine = new AcousticSpeechEngine();
