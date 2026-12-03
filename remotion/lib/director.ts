// "Đạo diễn": từ kịch bản JSON tính trạng thái mọi thứ tại thời điểm t (giây).
// Tách khỏi phần vẽ để stills/render/kiểm tra đều dùng chung một logic.
import type { Beat, EpisodeData } from "./types";
import { ACTIONS, CharState, handoff, restPose, BANG_DAT_X } from "./actions";
import { clamp, easeOut, lerp, prog } from "./math";
import { GROUND, RIM, gayWorld } from "./stage";

const FPS = 30;

export const beatIndexAt = (ep: EpisodeData, t: number) => {
  let i = 0;
  for (let k = 0; k < ep.beats.length; k++) if (ep.beats[k].t <= t + 1e-6) i = k;
  return i;
};

// ---------- Nhân vật ----------
const endCache = new WeakMap<EpisodeData, Map<string, CharState>>();

const initialState = (b: Beat): CharState => {
  const p = b.params ?? {};
  const rot = p.goc_tu ?? 0;
  const stretch = p.stretch ?? 1;
  const goc = p.goc_den ?? rot;
  const sq = goc ? 1 + (stretch - 1) * (rot / goc) : 1;
  return {
    ...restPose(b.pos[0], b.pos[1], rot),
    squash: sq,
    face: { expr: b.expr, blush: p.ma_hong ?? 0, look: [-0.4, 0] },
  };
};

const beatsOf = (ep: EpisodeData, who: string) => ep.beats.filter((b) => b.who === who);

const evalBeat = (ep: EpisodeData, who: string, list: Beat[], i: number, t: number): CharState => {
  const b = list[i];
  const fn = ACTIONS[b.action] ?? ACTIONS.freeze;
  return fn({ t, b, start: startOf(ep, who, list, i), next: list[i + 1], prev: list[i - 1] });
};

const startOf = (ep: EpisodeData, who: string, list: Beat[], i: number): CharState => {
  if (i === 0) return initialState(list[0]);
  let m = endCache.get(ep);
  if (!m) {
    m = new Map();
    endCache.set(ep, m);
  }
  const key = `${who}:${i}`;
  const c = m.get(key);
  if (c) return c;
  const prev = list[i - 1];
  const s = handoff(evalBeat(ep, who, list, i - 1, prev.t + prev.dur));
  m.set(key, s);
  return s;
};

export const charStateAt = (ep: EpisodeData, who: string, t: number): CharState | null => {
  const list = beatsOf(ep, who);
  if (!list.length) return null;
  let i = 0;
  for (let k = 0; k < list.length; k++) if (list[k].t <= t + 1e-6) i = k;
  return evalBeat(ep, who, list, i, t);
};

// ---------- Thời gian thế giới (đứng hình) ----------
export const freezes = (ep: EpisodeData): [number, number][] => {
  // gộp các beat liên tiếp có fx dung-hinh
  const out: [number, number][] = [];
  for (const b of ep.beats) {
    if (!b.fx.includes("dung-hinh")) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - b.t) < 1e-6) last[1] = b.t + b.dur;
    else out.push([b.t, b.t + b.dur]);
  }
  return out;
};

export const worldTime = (ep: EpisodeData, t: number) => {
  let w = t;
  for (const [a, b] of freezes(ep)) w -= clamp(t - a, 0, b - a);
  return w;
};
// Chu kỳ của hiệu ứng nền (bụi nắng, vệt sáng): bằng tổng thời gian thế giới chạy, để khung cuối nối khung đầu
export const worldPeriod = (ep: EpisodeData) => worldTime(ep, ep.duration_s);
export const isFrozen = (ep: EpisodeData, t: number) => freezes(ep).some(([a, b]) => t >= a && t < b);

// ---------- Cú chạm bát: sóng keng + bát rung ----------
export type Hit = {
  t: number;
  kind: string;
  x: number;
  y: number;
  rings: number;
  width: number;
  speed: number;
  life: number;
  bowlAmp: number; // độ lắc bát (độ)
  bowlHop: number; // bát nảy (px)
  push: number; // lực đẩy bụi nắng
};

export const hits = (ep: EpisodeData): Hit[] => {
  const out: Hit[] = [];
  for (const b of ep.beats) {
    const p = b.params ?? {};
    if (!p.cham || p.cham === "cac") continue;
    const level = p.rung_thach ?? 1;
    const khe = p.cham === "khe";
    const sk = p["song-keng"] ?? {};
    const br = p["bat-rung"] ?? {};
    const day = (sk.do_day ?? (khe || level >= 2 ? "day" : "vua")) === "day";
    const h: Hit = {
      t: p.t_cham ?? b.t,
      kind: p.cham,
      x: RIM[0] - 4,
      y: RIM[1] + 4,
      rings: b.fx.includes("song-keng") ? sk.so_vong ?? (khe ? 1 : level >= 2 ? 4 : 2) : 0,
      width: day ? 18 : 11,
      speed: khe ? 230 : level >= 2 ? 1000 : 700,
      life: khe ? 1.4 : level >= 2 ? 1.0 : 0.75,
      bowlAmp: b.fx.includes("bat-rung") ? (br.bien_do ?? level) * 2.4 : 0,
      bowlHop: b.fx.includes("bat-rung") ? br.nay_px ?? (level >= 2 ? 15 : 0) : 0,
      push: level >= 2 && !khe ? 1 : 0,
    };
    out.push(h);
    // tập loop: cú chạm cuối tập kéo dài sang đầu tập (t âm)
    if (ep.loop) out.push({ ...h, t: h.t - ep.duration_s });
  }
  return out;
};

export const bowlAt = (ep: EpisodeData, t: number) => {
  let rot = 0;
  let hop = 0;
  for (const h of hits(ep)) {
    const tau = t - h.t;
    if (tau < 0 || tau > 1.5) continue;
    rot += h.bowlAmp * Math.exp(-5 * tau) * Math.sin(2 * Math.PI * 4.5 * tau);
    if (h.bowlHop > 0) {
      if (tau < 0.22) hop += h.bowlHop * Math.sin((Math.PI * tau) / 0.22);
      else if (tau < 0.34) hop += h.bowlHop * 0.3 * Math.sin((Math.PI * (tau - 0.22)) / 0.12);
    }
  }
  return { rot, hop };
};

// ---------- Băng cá nhân và vết nứt ----------
// Băng bật khỏi gáy ở đầu beat ngay sau cú "cac", bay 0.5s, nằm trên mặt bếp tới lúc được đè dán lại (t_de_bang).
export type BandState =
  | { mode: "dinh" }
  | { mode: "bay" | "nam"; x: number; y: number; rot: number; flat: number };

const cacBeat = (ep: EpisodeData) => ep.beats.findIndex((b) => b.params?.cham === "cac");

export const bandEvents = (ep: EpisodeData) => {
  const i = cacBeat(ep);
  if (i < 0) return null;
  const cac = ep.beats[i];
  const tPop = cac.t + cac.dur;
  const lan = ep.beats.find((b) => b.action === "lan-dan-bang");
  const tLand = tPop + 0.5;
  const tDe = lan?.params?.t_de_bang ?? ep.duration_s;
  const x = lan?.params?.bang_x ?? BANG_DAT_X;
  return { tPop, tLand, tDe, x, tCham: cac.params?.t_cham ?? cac.t, tBung: lan?.params?.t_bung ?? tDe };
};

export const bandAt = (ep: EpisodeData, t: number): BandState => {
  const ev = bandEvents(ep);
  if (!ev || t < ev.tPop || t >= ev.tDe) return { mode: "dinh" };
  if (t >= ev.tLand) {
    // nằm ngửa trên mặt bếp, nảy nhẹ lúc vừa đáp
    const tau = t - ev.tLand;
    return { mode: "nam", x: ev.x, y: GROUND - 6 - 14 * Math.max(0, Math.sin(Math.PI * tau / 0.12)) * (tau < 0.12 ? 1 : 0), rot: 0, flat: 1 };
  }
  // đang bay: cung bậc hai từ gáy -> qua đầu Pip -> mặt bếp
  const pip = charStateAt(ep, "pip", ev.tPop);
  const p0 = pip ? gayWorld(pip.x, pip.rot) : [RIM[0], RIM[1]];
  const p2 = [ev.x, GROUND - 6];
  const c = [(p0[0] + p2[0]) / 2 + 20, 640];
  const s = easeOut(prog(t, ev.tPop, ev.tLand) * 0.85 + 0.15 * prog(t, ev.tPop, ev.tLand));
  const u = 1 - s;
  const x = u * u * p0[0] + 2 * u * s * c[0] + s * s * p2[0];
  const y = u * u * p0[1] + 2 * u * s * c[1] + s * s * p2[1];
  return { mode: "bay", x, y, rot: -40 - 560 * s, flat: prog(t, ev.tLand - 0.08, ev.tLand) };
};

export const crackAt = (ep: EpisodeData, t: number) => {
  const ev = bandEvents(ep);
  if (!ev) return 0;
  if (t < ev.tCham || t >= ev.tBung) return 0;
  // lan nhanh trong lúc đứng hình (0.3s), giật theo 3 nhịp
  const k = prog(t, ev.tCham, ev.tCham + 0.28);
  return k >= 1 ? 1 : Math.ceil(k * 6) / 6;
};

// ---------- Lấp lánh trên bát ----------
// Vệt sáng lướt 3 lần mỗi vòng thời gian thế giới; tia lóe 0.1s sau mỗi lần Pip nhìn bát (beat dao-mat có lap-lanh-bat)
export const shineAt = (ep: EpisodeData, t: number): number | null => {
  const b = ep.beats[beatIndexAt(ep, t)];
  if (!b.fx.includes("lap-lanh-bat") && !isFrozen(ep, t)) return null;
  const P = worldPeriod(ep) / 3;
  const w = worldTime(ep, t);
  const ph = ((w % P) + P) % P;
  if (ph > 0.6) return null;
  return lerp(-1, 1.2, ph / 0.6);
};

// Tia lóe: chỉ ở lần Pip quay sang nhìn bát giữa beat (keyframe trùng đầu beat là nhìn nối tiếp, không lóe).
// Lần lóe sau nhỏ hơn 30%. Beat đang cắt cận thì lóe ở mép trên BÊN TRÁI bát cho nằm trong khung.
export type Sparkle = { k: number; left: boolean };
export const sparkleAt = (ep: EpisodeData, t: number): Sparkle => {
  let out: Sparkle = { k: 0, left: false };
  let n = 0;
  for (const b of ep.beats) {
    if (b.action !== "dao-mat" || !b.fx.includes("lap-lanh-bat")) continue;
    for (const [tk, ten] of (b.params?.keyframes ?? []) as [number, string][]) {
      if (ten !== "nhin-bat-phai" || tk <= b.t + 0.05) continue;
      const size = n === 0 ? 1 : 0.7;
      n++;
      // bật lên trong 0.1s sau khi nhìn (đỉnh đúng tk + 0.1), tắt dần tới tk + 0.4
      const tau = t - tk;
      if (tau >= 0 && tau < 0.4) {
        const k = (tau < 0.1 ? 1.2 * (tau / 0.1) : 1.2 * (1 - (tau - 0.1) / 0.3)) * size;
        if (k > out.k) out = { k, left: /^cat-can-/.test(b.camera) };
      }
    }
  }
  return out;
};

// ---------- Camera ----------
// tinh | rung-nhe | cat-can-<z>x (cắt cận, tâm params.camera_tam hoặc mặc định) | cat-rong
// Khung mặc định (tinh, rung-nhe, cat-rong): phóng 1.45 quanh vùng mặt bếp (khung dọc thấy x 203–947, y 428–1752).
// Cận cat-can-<z>x: tâm params.camera_tam hoặc CAM_CAN_TAM. Kích thước nhân vật trong bible là toạ độ thế giới.
export const CAM_RONG = { zoom: 1.45, c: [575, 1090] as [number, number] };
export const CAM_CAN_TAM: [number, number] = [480, 1080];
export const cameraAt = (ep: EpisodeData, t: number) => {
  const b = ep.beats[beatIndexAt(ep, t)];
  let zoom = CAM_RONG.zoom;
  let [cx, cy] = CAM_RONG.c;
  let can = false;
  const m = /^cat-can-([\d.]+)x$/.exec(b.camera);
  if (m) {
    can = true;
    zoom = Number(m[1]);
    [cx, cy] = b.params?.camera_tam ?? CAM_CAN_TAM;
  }
  let dx = 0;
  let dy = 0;
  if (b.camera === "rung-nhe") {
    const tc = b.params?.t_cham ?? b.t;
    const tau = t - tc;
    if (tau >= 0 && tau < 0.35) {
      const k = 1 - tau / 0.35;
      dx = Math.sin(tau * 95) * 12 * k;
      dy = Math.cos(tau * 120) * 8 * k;
    }
  }
  return { zoom, cx, cy, dx, dy, can };
};

export const frameToT = (f: number) => f / FPS;
