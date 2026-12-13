/**
 * Procedural Web Audio API synthesizer for PX-58 Thermal Printer.
 * Zero external audio assets — unlocks on first user interaction.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private printStopTimer: number | null = null;
  private printActiveNodes: Array<{ stop: () => void }> = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopThermalPrint();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 1. Crisp mechanical switch click:
   * 18ms high-pass filtered noise burst + 900Hz -> 220Hz pitch-drop triangle transient.
   */
  public playButtonClick() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 18ms high-pass noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1800, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    noise.connect(hp);
    hp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.02);

    // 900Hz -> 220Hz triangle transient
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(900, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.18, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /**
   * 2. Authentic thermal printer stepper-motor + printhead buzz
   * synchronized with the Framer Motion paper extrusion.
   */
  public playThermalPrint(durationMs = 1400) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopThermalPrint();

    const now = ctx.currentTime;
    const durationSec = durationMs / 1000;

    // Low-frequency stepper-motor hum (115Hz - 145Hz pulse-modulated)
    const motorOsc = ctx.createOscillator();
    motorOsc.type = "sawtooth";
    motorOsc.frequency.setValueAtTime(128, now);

    const lfo = ctx.createOscillator();
    lfo.type = "square";
    lfo.frequency.setValueAtTime(28, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(15, now);
    lfo.connect(lfoGain);
    lfoGain.connect(motorOsc.frequency);

    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = "lowpass";
    motorFilter.frequency.setValueAtTime(420, now);

    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.085, now + 0.04);
    motorGain.gain.setValueAtTime(0.085, Math.max(now + 0.05, now + durationSec - 0.05));
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    motorOsc.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(ctx.destination);

    motorOsc.start(now);
    lfo.start(now);
    motorOsc.stop(now + durationSec + 0.01);
    lfo.stop(now + durationSec + 0.01);

    this.printActiveNodes.push(motorOsc, lfo);

    // Band-pass filtered micro-ticks (~2400Hz) simulating thermal printhead lines
    const lineCount = Math.max(8, Math.floor(durationMs / 75));
    for (let i = 0; i < lineCount; i++) {
      const tickTime = now + (i * durationSec) / lineCount;
      const tick = ctx.createBufferSource();
      tick.buffer = this.createNoiseBuffer(ctx, 0.018);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      // Vary pitch slightly per line
      bp.frequency.setValueAtTime(2200 + ((i * 197) % 520), tickTime);
      bp.Q.setValueAtTime(4.5, tickTime);

      const tickGain = ctx.createGain();
      tickGain.gain.setValueAtTime(0.09, tickTime);
      tickGain.gain.exponentialRampToValueAtTime(0.001, tickTime + 0.016);

      tick.connect(bp);
      bp.connect(tickGain);
      tickGain.connect(ctx.destination);

      tick.start(tickTime);
      tick.stop(tickTime + 0.018);
      this.printActiveNodes.push(tick);
    }

    if (typeof window !== "undefined") {
      this.printStopTimer = window.setTimeout(() => {
        this.printActiveNodes = [];
        this.printStopTimer = null;
      }, durationMs + 30);
    }
  }

  public stopThermalPrint() {
    if (this.printStopTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.printStopTimer);
      this.printStopTimer = null;
    }
    for (const node of this.printActiveNodes) {
      try {
        node.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.printActiveNodes = [];
  }

  /**
   * 3. Satisfying crisp paper rip sound:
   * 320ms band-pass white noise sweep from 1800Hz to 5200Hz.
   */
  public playPaperTear() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.34);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(5200, now + 0.32);
    bp.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.33);
  }

  /**
   * 4. Deep warm thud (140Hz -> 48Hz sine + low-pass click)
   * when sealing a note into tomorrow's vault.
   */
  public playSealStamp() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.35, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    // Subtle low-pass mechanical thump click
    const click = ctx.createBufferSource();
    click.buffer = this.createNoiseBuffer(ctx, 0.025);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(650, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.2, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

    click.connect(lp);
    lp.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.026);
  }
}

export const soundEngine = new SoundEngine();
