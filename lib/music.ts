// 음악 재생기.
// public/music/dance.mp3 가 있으면 그 곡을 반복 재생하고,
// 없으면 브라우저에서 직접 만드는 8비트 리듬을 대신 틀어 줍니다.
// 소리는 모두 bus 를 거쳐 스피커(소리 끄기 적용)와 녹화용 스트림(소리 끄기 무시)으로 나뉩니다.

// 춤 속도는 이 빠르기(BPM)에 맞춥니다. 곡을 바꾸면 그 곡의 BPM으로 바꿔 주세요.
export const BPM = 126;
export const BEAT = 60 / BPM;
// dance.mp3 에서 첫 박이 나오는 시간(초). 춤의 첫 동작을 여기에 맞춥니다.
// 지금 곡은 하이라이트 16마디(64박)를 첫 박에 맞춰 잘라 둔 것이라 0초입니다.
export const TRACK_FIRST_BEAT = 0;
// 곡 한 바퀴가 몇 박인지 (반복될 때 춤 박자를 이어 붙이는 데 씁니다)
export const TRACK_BEATS = 64;

const TRACK = "/music/dance.mp3";

export class Music {
  private audio: HTMLAudioElement | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null; // 모든 소리가 모이는 곳
  private speaker: GainNode | null = null; // 소리 끄기는 여기서
  private recordOut: MediaStreamAudioDestinationNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private useSynth = false;
  private loops = 0;
  private lastTime = 0;
  muted = false;

  private ensureCtx() {
    if (this.ctx) return this.ctx;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    this.bus = ctx.createGain();
    this.speaker = ctx.createGain();
    this.speaker.gain.value = this.muted ? 0 : 1;
    this.bus.connect(this.speaker).connect(ctx.destination);
    this.recordOut = ctx.createMediaStreamDestination();
    this.bus.connect(this.recordOut);
    this.ctx = ctx;
    return ctx;
  }

  // 사용자가 버튼을 누른 순간에 불러야 브라우저가 소리를 허락합니다.
  // 반환값: 지금부터 몇 초 뒤에 첫 박이 나오는지
  async play(): Promise<number> {
    this.stop();
    const ctx = this.ensureCtx();
    void ctx.resume();
    this.fadeTo(1, 0);
    if (!this.useSynth) {
      try {
        if (!this.audio) {
          this.audio = new Audio(TRACK);
          this.audio.loop = true;
          this.source = ctx.createMediaElementSource(this.audio);
          this.source.connect(this.bus!);
        }
        this.audio.currentTime = 0;
        this.loops = 0;
        this.lastTime = 0;
        await this.audio.play();
        return TRACK_FIRST_BEAT % BEAT;
      } catch {
        // 파일이 없거나 재생할 수 없으면 내장 리듬으로 바꿉니다.
        this.useSynth = true;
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

  // 천천히 소리를 줄이고 멈춥니다 (피날레용)
  fadeOut(seconds: number) {
    this.fadeTo(0, seconds);
    window.setTimeout(() => this.stop(), seconds * 1000);
  }

  private fadeTo(v: number, seconds: number) {
    if (!this.ctx || !this.bus) return;
    const g = this.bus.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setValueAtTime(g.value, this.ctx.currentTime);
    g.linearRampToValueAtTime(v, this.ctx.currentTime + Math.max(0.01, seconds));
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.speaker && this.ctx) {
      this.speaker.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  // 지금 곡이 몇 번째 박을 지나고 있는지 (mp3를 재생할 때만, 아니면 null)
  // 시계 대신 실제 재생 위치를 따라가서, 곡이 반복돼도 춤이 박자에서 밀리지 않습니다.
  beatPosition(): number | null {
    const a = this.audio;
    if (this.useSynth || !a || a.paused) return null;
    const now = a.currentTime;
    if (now + 1 < this.lastTime) this.loops++; // 처음으로 되감겼다 = 한 바퀴 돌았다
    this.lastTime = now;
    return this.loops * TRACK_BEATS + (now - TRACK_FIRST_BEAT) / BEAT;
  }

  // 영상 녹화에 섞을 소리 (소리 끄기를 눌러도 녹화에는 들어갑니다)
  recordStream(): MediaStream | null {
    return this.recordOut?.stream ?? null;
  }

  // ---------- 내장 8비트 리듬 ----------
  private startSynth() {
    const ctx = this.ensureCtx();
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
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
    osc.connect(g).connect(this.bus!);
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
    osc.connect(g).connect(this.bus!);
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
    src.connect(filter).connect(g).connect(this.bus!);
    src.start(t);
  }

  private snare(t: number) {
    this.noise(t, 0.14, 0.35, 1200);
  }

  private hat(t: number) {
    this.noise(t, 0.04, 0.12, 7000);
  }
}
