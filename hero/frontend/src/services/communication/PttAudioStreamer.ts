/**
 * Low-latency Web Audio PCM16 streamer & jitter-buffered player for offline/LAN PTT radio.
 * Streams ~21 ms Int16 @ 16 kHz mono frames (~32 KB/s) directly over Socket.IO binary frames
 * instead of store-and-forward MediaRecorder blobs.
 */

const TARGET_SAMPLE_RATE = 16000;
const CAPTURE_BUFFER_SIZE = 1024; // ~21 ms at 48 kHz
const JITTER_BUFFER_SEC = 0.04;
const MAX_PLAYHEAD_DRIFT_SEC = 0.5;
const TRANSMISSION_GAP_MS = 450;

export interface PttCaptureHandle {
  stop: () => void;
}

function downsampleToPcm16(input: Float32Array, inputSampleRate: number): ArrayBuffer {
  if (inputSampleRate <= TARGET_SAMPLE_RATE) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const clamped = Math.max(-1, Math.min(1, input[i]));
      out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return out.buffer;
  }

  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outLength = Math.floor(input.length / ratio);
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  return out.buffer;
}

function toInt16Array(raw: unknown): Int16Array | null {
  if (raw instanceof ArrayBuffer) {
    const evenLen = raw.byteLength - (raw.byteLength % 2);
    return new Int16Array(raw, 0, evenLen / 2);
  }
  if (ArrayBuffer.isView(raw)) {
    const view = raw as ArrayBufferView;
    const copy = new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
    const evenLen = copy.byteLength - (copy.byteLength % 2);
    return new Int16Array(copy.buffer, 0, evenLen / 2);
  }
  if (
    raw &&
    typeof raw === 'object' &&
    (raw as { type?: string }).type === 'Buffer' &&
    Array.isArray((raw as { data?: unknown }).data)
  ) {
    const bytes = Uint8Array.from((raw as { data: number[] }).data);
    const evenLen = bytes.byteLength - (bytes.byteLength % 2);
    return new Int16Array(bytes.buffer, 0, evenLen / 2);
  }
  return null;
}

export function prewarmAudioContext(existingCtx?: AudioContext | null): AudioContext | null {
  if (typeof window === 'undefined') return null;
  let audioCtx = existingCtx && existingCtx.state !== 'closed' ? existingCtx : null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function startPttCapture(
  stream: MediaStream,
  onChunk: (pcm16Buffer: ArrayBuffer, sampleRate: number) => void,
  prewarmedCtx?: AudioContext | null
): PttCaptureHandle {
  const ownsAudioCtx = !prewarmedCtx || prewarmedCtx.state === 'closed';
  const audioCtx = prewarmAudioContext(prewarmedCtx);
  if (!audioCtx) {
    return { stop: () => {} };
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const processor = audioCtx.createScriptProcessor(CAPTURE_BUFFER_SIZE, 1, 1);
  const zeroGain = audioCtx.createGain();
  zeroGain.gain.value = 0;

  let stopped = false;

  processor.onaudioprocess = (event: AudioProcessingEvent) => {
    if (stopped) return;
    const inputData = event.inputBuffer.getChannelData(0);
    if (!inputData || inputData.length === 0) return;
    const pcm16 = downsampleToPcm16(inputData, audioCtx.sampleRate);
    if (pcm16.byteLength > 0) {
      onChunk(pcm16, TARGET_SAMPLE_RATE);
    }
  };

  source.connect(processor);
  processor.connect(zeroGain);
  zeroGain.connect(audioCtx.destination);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      try {
        processor.onaudioprocess = null;
        processor.disconnect();
        source.disconnect();
        zeroGain.disconnect();
      } catch {
        // Ignore teardown errors
      }
      if (ownsAudioCtx) {
        audioCtx.close().catch(() => {});
      }
    }
  };
}

export class PttAudioPlayer {
  private audioCtx: AudioContext | null = null;
  private nextPlayTime = 0;
  private lastChunkAtBySender = new Map<string, number>();

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioCtx = new AudioCtx();
      this.nextPlayTime = 0;
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public isSuspended(): boolean {
    return !this.audioCtx || this.audioCtx.state === 'suspended';
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  /**
   * Returns true if this packet starts a new transmission (for optional PTT chirp),
   * preventing repeated chirps on every 85 ms streaming frame.
   */
  public play(data: {
    senderId?: string;
    audioData: unknown;
    format?: string;
    sampleRate?: number;
  }): { isNewTransmission: boolean; audioSuspended: boolean } {
    const nowMs = Date.now();
    const senderKey = data.senderId || 'unknown';
    const lastAt = this.lastChunkAtBySender.get(senderKey) || 0;
    const isNewTransmission = nowMs - lastAt > TRANSMISSION_GAP_MS;
    this.lastChunkAtBySender.set(senderKey, nowMs);

    if (typeof data.audioData === 'string') {
      if (data.audioData.startsWith('MOCK_SPEECH:')) {
        const text = data.audioData.replace('MOCK_SPEECH:', '');
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          const utterance = new SpeechSynthesisUtterance(text);
          const savedLang = window.localStorage.getItem('hero_language');
          utterance.lang = savedLang === 'te' ? 'te-IN' : savedLang === 'hi' ? 'hi-IN' : 'en-IN';
          utterance.rate = 0.95;
          window.speechSynthesis.speak(utterance);
        }
      } else {
        new Audio(data.audioData).play().catch(() => {});
      }
      return { isNewTransmission, audioSuspended: false };
    }

    const int16 = toInt16Array(data.audioData);
    if (!int16 || int16.length === 0) {
      return { isNewTransmission, audioSuspended: this.isSuspended() };
    }

    const ctx = this.getAudioContext();
    if (!ctx) return { isNewTransmission, audioSuspended: true };
    const audioSuspended = ctx.state !== 'running';
    if (audioSuspended) {
      // Do not accumulate nextPlayTime while currentTime is frozen at 0
      this.nextPlayTime = 0;
      return { isNewTransmission, audioSuspended: true };
    }

    const sampleRate = data.sampleRate || TARGET_SAMPLE_RATE;
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, float32.length, sampleRate);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    if (this.nextPlayTime < now || this.nextPlayTime - now > MAX_PLAYHEAD_DRIFT_SEC) {
      this.nextPlayTime = now + JITTER_BUFFER_SEC;
    }
    source.start(this.nextPlayTime);
    this.nextPlayTime += audioBuffer.duration;

    return { isNewTransmission, audioSuspended: false };
  }

  public playChirp(
    frequency = 600,
    duration = 0.08,
    volume = 0.01,
    type: OscillatorType = 'sine'
  ): void {
    const ctx = this.getAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio chirp errors
    }
  }

  public dispose(): void {
    this.nextPlayTime = 0;
    this.lastChunkAtBySender.clear();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
  }
}
