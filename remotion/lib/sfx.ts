// Đặt âm thanh lên timeline. Ưu tiên cue của phòng âm thanh (public/sfx/cues-<id>.json);
// không có thì tự suy từ trường "sfx" của beat (fallback, độ chính xác thấp hơn).
import type { EpisodeData, SfxCue } from "./types";

const FPS = 30;
// Lệnh điều khiển, không phải file âm
export const SFX_LENH = ["cat-am-nen", "im-lang"];
export const AM_NEN = ["phong-bep-ngay"];

export type AudioClip = {
  name: string;
  from: number; // frame bắt đầu trong tập
  dur?: number; // số frame (không có = phát hết file)
  loop?: boolean;
  trimBefore?: number; // bỏ qua bao nhiêu frame đầu của file
  fadeIn?: number; // số frame fade-in
};

export const clipsFromCues = (cues: SfxCue[]): AudioClip[] =>
  cues
    .filter((c) => !SFX_LENH.includes(c.sfx))
    .map((c) => {
      const clip: AudioClip = { name: c.sfx, from: c.frame };
      if (c.until_frame !== undefined) clip.dur = Math.max(1, c.until_frame - c.frame);
      if (c.offset === "t") clip.trimBefore = c.frame; // loop dài bằng tập: lấy đúng đoạn theo thời gian tập
      else if (c.until_frame !== undefined) clip.loop = true;
      if (c.fade_in) clip.fadeIn = Math.round(c.fade_in * FPS);
      return clip;
    });

// Thời điểm phát suy từ tham số beat (khi không có cue)
const timesFor = (name: string, b: EpisodeData["beats"][number]): number[] => {
  const p = b.params ?? {};
  const own = p[`t_${name}`];
  if (typeof own === "number") return [own];
  if (Array.isArray(own)) return own;
  if (["keng-nhe", "keng-to", "cac", "tink"].includes(name)) return [p.t_cham ?? b.t];
  if (name === "dinh-bang") return [p.t_de_bang ?? b.t];
  if (name === "boing-bung") return [p.t_bung ?? b.t];
  if (name === "keo-cang-nho" && p.kem_lay_da) {
    const n = p.kem_lay_da.nhich_nac ?? 1;
    const t0 = p.kem_lay_da.tu_t ?? b.t;
    const step = (b.t + b.dur - t0) / n;
    return Array.from({ length: n }, (_, i) => t0 + i * step);
  }
  if (name === "liec-tick" && p.keyframes) return (p.keyframes as [number, string][]).map(([t]) => t);
  return [b.t];
};

export const clipsFromBeats = (ep: EpisodeData): AudioClip[] => {
  const out: AudioClip[] = [];
  const total = Math.round(ep.duration_s * FPS);
  // âm nền: bật ở beat có tên nền, tắt ở beat có lệnh cắt hoặc sfx rỗng (im lặng)
  let on: number | null = null;
  const close = (f: number) => {
    if (on !== null && f > on) out.push({ name: AM_NEN[0], from: on, dur: f - on, trimBefore: on });
    on = null;
  };
  for (const b of ep.beats) {
    const f = Math.round(b.t * FPS);
    if (b.sfx.some((s) => SFX_LENH.includes(s)) || b.sfx.length === 0) close(f);
    if (b.sfx.includes(AM_NEN[0]) && on === null) on = f;
    for (const s of b.sfx) {
      if (SFX_LENH.includes(s) || AM_NEN.includes(s)) continue;
      if (s.endsWith("-loop")) {
        const p = b.params ?? {};
        const a = b.t + (p.hoang_s ?? 0);
        const z = p.t_de_bang ?? b.t + b.dur;
        out.push({ name: s, from: Math.round(a * FPS), dur: Math.max(1, Math.round((z - a) * FPS)), loop: true });
        continue;
      }
      for (const t of timesFor(s, b)) out.push({ name: s, from: Math.round(t * FPS) });
    }
  }
  close(total);
  return out;
};
