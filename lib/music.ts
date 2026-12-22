// 음악 재생기.
// public/music/dance.mp3 가 있으면 그 곡을 반복 재생하고,
// 없으면 브라우저에서 직접 만드는 8비트 리듬을 대신 틀어 줍니다.

// 춤 속도는 이 빠르기(BPM)에 맞춥니다. 곡을 바꾸면 그 곡의 BPM으로 바꿔 주세요.
export const BPM = 117.5;
export const BEAT = 60 / BPM;
// dance.mp3 에서 첫 박이 나오는 시간(초). 춤의 첫 동작을 여기에 맞춥니다.
export const TRACK_FIRST_BEAT = 0.557;

const TRACK = "/music/dance.mp3";

export class Music {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private useSynth = false;
  muted = false;

  // 사용자가 버튼을 누른 순간에 불러야 브라우저가 소리를 허락합니다.
  // 반환값: 춤을 몇 초 늦게 시작해야 박자가 맞는지
  async play(): Promise<number> {
    this.stop();
    if (!this.useSynth) {
      try {
        if (!this.audio) {
          this.audio = new Audio(TRACK);
          this.audio.loop = true;
        }
        this.audio.muted = this.muted;
        this.audio.currentTime = 0;
        await this.audio.play();
        return TRACK_FIRST_BEAT % BEAT;
      } catch {
        // 파일이 없거나 재생할 수 없으면 내장 리듬으로 바꿉니다.
        this.useSynth = true;
        this.audio = null;
      }
    }
    this.startSynth();
    return 0.05;
  }

  stop() {
    this.audio?.pause();
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.audio) this.audio.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  // ---------- 내장 8비트 리듬 ----------
  private startSynth() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    this.master!.gain.value = this.muted ? 0 : 0.5;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private schedule() {
    const ctx = this.ctx!;
    const sixteenth = BEAT / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step % 64, this.nextTime);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private playStep(s: number, t: number) {
    const inBar = s % 16;
    // 쿵 짝 쿵쿵 짝
    if (inBar === 0 || inBar === 8 || inBar === 10) this.kick(t);
    if (inBar === 4 || inBar === 12) this.snare(t);
    if (inBar % 2 === 1) this.hat(t);

    // 베이스: 통통 튀는 옥타브
    const roots = [45, 45, 41, 43]; // A, A, F, G
    const root = roots[Math.floor(s / 16)];
    if (inBar % 2 === 0) this.tone(root + (inBar % 4 === 2 ? 12 : 0), t, BEAT / 4, "square", 0.16);

    // 멜로디: 바보 같은 뿅뿅 (null 은 쉼표)
    const melody: (number | null)[] = [
      69, null, 72, 69, null, 76, null, 74, 72, null, 69, null, 67, 69, null, null,
      69, null, 72, 69, null, 76, null, 79, 81, null, 79, 76, 74, null, 72, null,
      65, null, 69, 65, null, 72, null, 70, 69, null, 65, null, 64, 65, null, null,
      67, 67, null, 71, 74, null, 71, null, 79, null, 78, null, 79, null, null, null,
    ];
    const note = melody[s];
    if (note !== null) this.tone(note, t, BEAT / 4.5, "square", 0.08, true);
  }

  private tone(midi: number, t: number, dur: number, type: OscillatorType, vol: number, wobble = false) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    osc.frequency.setValueAtTime(f, t);
    if (wobble) osc.frequency.linearRampToValueAtTime(f * 1.03, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  private noise(t: number, dur: number, vol: number, hp: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(t);
  }

  private snare(t: number) {
    this.noise(t, 0.14, 0.35, 1200);
  }

  private hat(t: number) {
    this.noise(t, 0.04, 0.12, 7000);
  }
}
