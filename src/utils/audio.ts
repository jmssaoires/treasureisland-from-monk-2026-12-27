class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmEnabled = false;
  private sfxEnabled = true;
  private unlockBound = false;

  private bindGestureUnlock() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.bgmEnabled) {
        this.ensureContext();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlockBound = false;
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setPrefs(bgm: boolean, sfx: boolean) {
    this.sfxEnabled = sfx;
    if (bgm !== this.bgmEnabled) {
      this.bgmEnabled = bgm;
      if (bgm) {
        this.bindGestureUnlock();
        this.startBgm();
      } else {
        this.stopBgm();
      }
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    } catch {
      // Ignore Web Audio limits or restricted WebView failures
    }
  }

  public playCorrect() {
    if (!this.sfxEnabled) return;
    this.playTone(523.25, 0.14, 'triangle', 0.11, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.11, 0.08);
    this.playTone(783.99, 0.24, 'sine', 0.1, 0.16);
  }

  public playWrong() {
    if (!this.sfxEnabled) return;
    this.playTone(260, 0.18, 'sawtooth', 0.05, 0);
    this.playTone(210, 0.25, 'sawtooth', 0.04, 0.11);
  }

  public playCoin() {
    if (!this.sfxEnabled) return;
    this.playTone(987.77, 0.09, 'sine', 0.08, 0);
    this.playTone(1318.5, 0.18, 'sine', 0.07, 0.06);
  }

  public playShieldBreak() {
    if (!this.sfxEnabled) return;
    this.playTone(660, 0.1, 'triangle', 0.1, 0);
    this.playTone(880, 0.14, 'triangle', 0.1, 0.06);
    this.playTone(1174.66, 0.28, 'sine', 0.1, 0.12);
  }

  public playClick() {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.06, 'sine', 0.05, 0);
  }

  public playVictory() {
    if (!this.sfxEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === 3 ? 0.45 : 0.16, 'triangle', 0.11, i * 0.1);
    });
  }

  /* ── MapleStory Platformer & RPG SFX ──────────────────────────────────── */

  public playJump() {
    if (!this.sfxEnabled) return;
    this.playTone(280, 0.12, 'sine', 0.07, 0, 520);
  }

  public playDoubleJump() {
    if (!this.sfxEnabled) return;
    this.playTone(420, 0.11, 'triangle', 0.07, 0, 780);
    this.playTone(620, 0.09, 'sine', 0.05, 0.05, 920);
  }

  public playAttack() {
    if (!this.sfxEnabled) return;
    this.playTone(540, 0.08, 'triangle', 0.07, 0, 260);
  }

  public playSkill() {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.12, 'triangle', 0.09, 0, 880);
    this.playTone(659.25, 0.18, 'sine', 0.08, 0.06, 1046.5);
  }

  public playCrit() {
    if (!this.sfxEnabled) return;
    this.playTone(740, 0.09, 'triangle', 0.1, 0);
    this.playTone(1108.73, 0.16, 'triangle', 0.1, 0.05);
  }

  public playLoot() {
    if (!this.sfxEnabled) return;
    this.playTone(880, 0.08, 'sine', 0.08, 0);
    this.playTone(1174.66, 0.12, 'sine', 0.08, 0.06);
    this.playTone(1567.98, 0.18, 'triangle', 0.07, 0.12);
  }

  public playLevelUp() {
    if (!this.sfxEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === 4 ? 0.5 : 0.14, 'triangle', 0.12, i * 0.085);
    });
  }

  public playStarForce(success: boolean) {
    if (!this.sfxEnabled) return;
    if (success) {
      this.playTone(587.33, 0.1, 'triangle', 0.1, 0);
      this.playTone(880, 0.12, 'triangle', 0.1, 0.07);
      this.playTone(1174.66, 0.28, 'sine', 0.11, 0.14);
    } else {
      this.playTone(340, 0.15, 'sawtooth', 0.05, 0, 220);
      this.playTone(230, 0.22, 'triangle', 0.06, 0.12, 180);
    }
  }

  public playBossStun() {
    if (!this.sfxEnabled) return;
    this.playTone(330, 0.12, 'sawtooth', 0.07, 0, 660);
    this.playTone(660, 0.16, 'triangle', 0.1, 0.08, 990);
    this.playTone(990, 0.3, 'sine', 0.11, 0.18);
  }

  public playPortal() {
    if (!this.sfxEnabled) return;
    this.playTone(392, 0.14, 'sine', 0.09, 0, 784);
    this.playTone(587.33, 0.18, 'triangle', 0.08, 0.07, 1174.66);
    this.playTone(880, 0.24, 'sine', 0.07, 0.14, 1567.98);
  }

  public playDash() {
    if (!this.sfxEnabled) return;
    this.playTone(620, 0.09, 'triangle', 0.08, 0, 260);
    this.playTone(880, 0.12, 'sine', 0.06, 0.03, 1320);
  }

  public playCubeRoll() {
    if (!this.sfxEnabled) return;
    this.playTone(493.88, 0.08, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.09, 'triangle', 0.09, 0.06);
    this.playTone(987.77, 0.12, 'sine', 0.1, 0.12);
    this.playTone(1318.5, 0.24, 'sine', 0.1, 0.19);
  }

  public playSpring() {
    if (!this.sfxEnabled) return;
    this.playTone(240, 0.18, 'sine', 0.09, 0, 760);
    this.playTone(460, 0.14, 'triangle', 0.07, 0.06, 980);
  }

  private startBgm() {
    if (this.bgmTimer !== null) return;
    const melody = [
      392.0, 440.0, 523.25, 440.0,
      392.0, 329.63, 392.0, 0,
      523.25, 587.33, 659.25, 523.25,
      440.0, 392.0, 329.63, 0,
    ];
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || (typeof document !== 'undefined' && document.hidden)) return;
      const note = melody[this.bgmStep % melody.length];
      this.bgmStep += 1;
      if (note > 0) {
        this.playTone(note, 0.42, 'sine', 0.025, 0);
      }
    }, 460);
  }

  private stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audioEngine = new AudioEngine();

export function stopSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

export function speakEnglish(text: string, rate = 0.92) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = Math.max(0.65, Math.min(1.25, rate));
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en-US/i.test(v.lang) && /natural|google|samantha|aria/i.test(v.name)) ||
      voices.find((v) => /^en-US/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}
