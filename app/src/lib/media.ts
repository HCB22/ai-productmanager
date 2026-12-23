// 브라우저에서 동영상을 AI가 볼 수 있는 형태로 바꿉니다.
// 동영상 원본은 무겁고 개인정보가 담기기 쉬워서, AI에는 이것만 보냄: 장면 4컷(JPEG) + 소리 스펙트로그램(PNG) + 소리 수치(텍스트)

export interface MediaImage {
  data: string; // base64 (data: 접두어 없음)
  type: "image/jpeg" | "image/png";
  label: string;
}

export interface Prepared {
  images: MediaImage[];
  audioSummary?: string;
  previewUrl: string;
  kind: "photo" | "video";
}

const MAX_SIDE = 1024;

function canvasFrom(w: number, h: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  return c;
}

const b64 = (dataUrl: string) => dataUrl.split(",")[1];

export async function preparePhoto(file: File): Promise<Prepared> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = url;
  });
  const c = canvasFrom(img.width, img.height);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return { images: [{ data: b64(c.toDataURL("image/jpeg", 0.85)), type: "image/jpeg", label: "사진" }], previewUrl: url, kind: "photo" };
}

// 동영상 준비가 멈춘 채로 끝없이 기다리지 않게 단계마다 시간 제한을 둠
export const MAX_VIDEO_MB = 200;
const LOAD_MS = 20_000, SEEK_MS = 8_000, AUDIO_MS = 15_000;
const SLOW_VIDEO = "동영상을 읽는 데 너무 오래 걸려서 멈췄어요. 30초 안으로 짧게 다시 찍거나, 사진으로 올려 주세요.";
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error(SLOW_VIDEO)), ms); })]).finally(() => clearTimeout(t));
}

function seek(v: HTMLVideoElement, t: number) {
  return new Promise<void>((ok) => {
    v.onseeked = () => ok();
    v.currentTime = t;
  });
}

export async function prepareVideo(file: File): Promise<Prepared> {
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`동영상이 너무 커요(${MAX_VIDEO_MB}MB까지). 30초 안으로 짧게 다시 찍어 주세요.`);
  const url = URL.createObjectURL(file);
  try {
    return await readVideo(file, url);
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

async function readVideo(file: File, url: string): Promise<Prepared> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  await within(new Promise<void>((ok, fail) => {
    v.onloadeddata = () => ok();
    v.onerror = () => fail(new Error("동영상을 열 수 없어요."));
  }), LOAD_MS);
  const dur = Math.min(v.duration || 0, 30);
  const images: MediaImage[] = [];
  for (const [i, r] of [0.1, 0.35, 0.6, 0.85].entries()) {
    await within(seek(v, dur * r), SEEK_MS);
    const c = canvasFrom(v.videoWidth, v.videoHeight);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    images.push({ data: b64(c.toDataURL("image/jpeg", 0.8)), type: "image/jpeg", label: `동영상 장면 ${i + 1} (${(dur * r).toFixed(1)}초)` });
  }
  let audioSummary: string | undefined;
  try {
    const a = await within(file.arrayBuffer().then(analyzeAudio), AUDIO_MS); // 소리만 늦으면 장면만으로 진행
    if (a) {
      images.push({ data: a.spectrogram, type: "image/png", label: "소리 스펙트로그램 (가로: 시간, 세로: 소리 높이 0~8kHz, 밝을수록 큰 소리)" });
      audioSummary = a.summary;
    }
  } catch {
    audioSummary = undefined;
  }
  return { images, audioSummary, previewUrl: url, kind: "video" };
}

// ---- 소리 분석 ----
function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const ar = re[i + k + len / 2], ai = im[i + k + len / 2];
        const xr = ar * wr - ai * wi, xi = ar * wi + ai * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

export async function analyzeAudio(buf: ArrayBuffer): Promise<{ spectrogram: string; summary: string } | null> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  let audio: AudioBuffer;
  try {
    audio = await ctx.decodeAudioData(buf);
  } finally {
    ctx.close();
  }
  if (!audio || audio.length === 0) return null;
  const sr = audio.sampleRate;
  const len = Math.min(audio.length, sr * 30);
  const ch = audio.getChannelData(0).subarray(0, len);

  const N = 1024;
  const cols = 400;
  const hop = Math.max(N, Math.floor((len - N) / cols));
  const maxBin = Math.min(N / 2, Math.floor((8000 / sr) * N));
  const mags: Float32Array[] = [];
  const rmsList: number[] = [];
  const binSum = new Float32Array(maxBin);
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let start = 0; start + N <= len; start += hop) {
    let rms = 0;
    for (let i = 0; i < N; i++) {
      const s = ch[start + i];
      rms += s * s;
      re[i] = s * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
      im[i] = 0;
    }
    rmsList.push(Math.sqrt(rms / N));
    fft(re, im);
    const m = new Float32Array(maxBin);
    for (let b = 0; b < maxBin; b++) {
      m[b] = 20 * Math.log10(Math.hypot(re[b], im[b]) + 1e-9);
      binSum[b] += Math.hypot(re[b], im[b]);
    }
    mags.push(m);
  }
  if (!mags.length) return null;

  // 스펙트로그램 그리기
  const H = 256;
  const c = document.createElement("canvas");
  c.width = mags.length;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, H);
  let lo = Infinity, hi = -Infinity;
  for (const m of mags) for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
  lo = Math.max(lo, hi - 80);
  mags.forEach((m, x) => {
    for (let y = 0; y < H; y++) {
      const b = Math.floor(((H - 1 - y) / H) * maxBin);
      const t = Math.max(0, Math.min(1, (m[b] - lo) / (hi - lo)));
      const v = Math.round(t * 255);
      const p = (y * c.width + x) * 4;
      img.data[p] = v;
      img.data[p + 1] = v;
      img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
  });
  g.putImageData(img, 0, 0);

  // 수치 요약
  const db = (r: number) => 20 * Math.log10(r + 1e-9);
  const avg = rmsList.reduce((a, b) => a + b, 0) / rmsList.length;
  const peak = Math.max(...rmsList);
  let domBin = 1;
  for (let b = 2; b < maxBin; b++) if (binSum[b] > binSum[domBin]) domBin = b;
  const domHz = Math.round((domBin * sr) / N);
  // 반복(덜컹덜컹) 찾기: 소리 크기 변화의 자기상관
  const frameSec = hop / sr;
  const env = rmsList.map((r) => r - avg);
  const varSum = env.reduce((a, b) => a + b * b, 0) || 1;
  const corr: [number, number][] = [];
  for (let lag = Math.max(1, Math.round(0.15 / frameSec)); lag <= Math.round(2 / frameSec) && lag < env.length / 2; lag++) {
    let s = 0;
    for (let i = 0; i + lag < env.length; i++) s += env[i] * env[i + lag];
    corr.push([lag, s / varSum]);
  }
  const best = corr.reduce((m, [, r]) => Math.max(m, r), 0);
  // 배수 간격(2배, 3배)이 아니라 가장 짧은 반복 간격을 고름
  const bestLag = corr.find(([, r], i) => r >= best * 0.85 && r >= (corr[i - 1]?.[1] ?? -1) && r >= (corr[i + 1]?.[1] ?? -1))?.[0] ?? 0;
  const repeating = best > 0.4 ? `약 ${(bestLag * frameSec).toFixed(2)}초 간격으로 반복되는 소리가 있음 (규칙성 ${best.toFixed(2)})` : "뚜렷하게 반복되는 소리는 없음";
  const silent = db(peak) < -50;
  const summary = silent
    ? "소리가 거의 녹음되지 않았음"
    : `길이 ${(len / sr).toFixed(1)}초, 평균 크기 ${db(avg).toFixed(0)} dBFS, 가장 큰 순간 ${db(peak).toFixed(0)} dBFS, 가장 두드러진 소리 높이 약 ${domHz} Hz, ${repeating}`;

  return { spectrogram: b64(c.toDataURL("image/png")), summary };
}
