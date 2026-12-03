// Thư viện hành động: mỗi hành động là hàm thời gian -> tư thế (transform) + mặt của nhân vật.
// Không dùng CSS animation; mọi chuyển động tính từ t (giây) bằng easing/lò xo trong lib/math.ts.
// Mỗi beat bắt đầu từ tư thế cuối của beat trước (ctx.start) để không bị giật khi nối beat.
import type { Beat } from "./types";
import type { PipFace } from "./characters/pip";
import { EGG_CENTER } from "./characters/pip";
import {
  clamp,
  damped,
  easeIn,
  easeInOut,
  easeOut,
  easeOutBack,
  lerp,
  normDeg,
  prog,
  rotPt,
  springK,
} from "./math";
import { GROUND, contactRot, rotGayXuong, supportDist } from "./stage";

export type Pose = {
  x: number; // vị trí chân (gốc cục bộ) trong thế giới
  y: number;
  rot: number; // độ, xoay quanh chân
  squash: number; // co giãn dọc theo trục thân (1 = bình thường)
  stretchX?: number; // ghi đè bề ngang
  skew: number; // nghiêng thạch
  legs: number; // 0..1 hiện chân
  legPhase: number;
  rung?: number; // 0..1 nét rung quanh thân
  // co giãn theo trục thế giới quanh điểm (gpx, GROUND): dùng khi bị đè bẹp lúc lộn ngược
  gsx?: number;
  gsy?: number;
  gpx?: number;
};

export type CharState = Pose & {
  face: PipFace;
  sweat?: { k: number; fall: number } | null;
};

export type ActionCtx = {
  t: number; // giây tuyệt đối trong tập
  b: Beat;
  start: CharState; // tư thế cuối beat trước
  next?: Beat;
  prev?: Beat;
};

export type ActionFn = (ctx: ActionCtx) => CharState;

export const restPose = (x: number, y = GROUND, rot = 0): Pose => ({
  x,
  y,
  rot,
  squash: 1,
  skew: 0,
  legs: 0,
  legPhase: 0,
});

const P = (b: Beat) => b.params ?? {};
const toX = (b: Beat) => (b.to ? b.to[0] : b.pos[0]);
const toY = (b: Beat) => (b.to ? b.to[1] : b.pos[1]);

// ---------- Ánh mắt (keyframes của dao-mat) ----------
export const LOOKS: Record<string, { look: [number, number]; turn: number }> = {
  "nhin-bang-duoi-trai": { look: [-1, 0.9], turn: -0.7 },
  "nhin-bat-phai": { look: [1, 0.1], turn: 0.6 },
  "nhin-khan-gia": { look: [0, 0], turn: 0.35 },
  "nhin-tran": { look: [0.3, -1], turn: 0.2 },
  "nhin-trai": { look: [-1, 0], turn: -0.6 },
  "nhin-phai": { look: [1, 0], turn: 0.8 },
};

// Mặt cơ bản theo beat (biểu cảm + má hồng + lim dim)
const baseFace = (b: Beat): PipFace => {
  const p = P(b);
  const blush = p.ma_hong ?? (b.expr === "suong-nham-mat" ? 1 : 0);
  // "mim" (nín thở) luôn nhìn chằm chằm vào bát bên phải
  if (b.expr === "mim") return { expr: b.expr, blush, look: [1, 0.05], turn: 0.9 };
  return { expr: b.expr, blush, limDim: !!p.lim_dim, look: [-0.4, 0], turn: 0 };
};

// Co giãn sau cú chạm: bẹp tới `sq` rồi bung, rung thạch tắt dần theo mức `rung`
const impactSquash = (tau: number, sq: number, rung: number) => {
  const main = (1 - sq) * Math.exp(-7 * tau) * Math.cos(2 * Math.PI * 3.2 * tau);
  const jelly = rung * 0.035 * damped(tau, 7, 4);
  return { squash: 1 - main + jelly, skew: rung * 4 * damped(tau, 6, 4) };
};

// ---------- lay-da-go: ngả người lấy đà rồi gõ gáy vào mép bát ----------
// params: goc_tu, goc_den, stretch, giu_dinh_s, cham (null|keng|cac|khe), t_cham, squash, rung_thach,
//         ma_hong, lim_dim, bat_ra_tu_t, goc_cuoi
const SWING = 0.1; // thời gian vung từ đỉnh lấy đà tới lúc chạm (3 khung)
export const layDaGo: ActionFn = ({ t, b, start, next }) => {
  const p = P(b);
  const t0 = b.t;
  const t1 = b.t + b.dur;
  const goc = p.goc_den ?? -20;
  const stretch = p.stretch ?? 1 + Math.abs(goc) / 200;
  const face = baseFace(b);
  const out: CharState = { ...restPose(start.x), rot: start.rot, squash: start.squash, face };

  if (!p.cham) {
    // Chỉ lấy đà. Nếu beat sau gõ ngay lúc bắt đầu thì vung ở 3 khung cuối.
    const giu = p.giu_dinh_s ?? 0;
    const nextHit = next && next.params?.cham && Math.abs((next.params.t_cham ?? next.t) - next.t) < 0.01;
    const swing = nextHit ? SWING : 0;
    const tPeak = giu > 0 || swing > 0 ? t1 - giu - swing : t0 + 0.8 * b.dur;
    const k = easeOutBack(prog(t, t0, tPeak), 1.2);
    out.rot = lerp(start.rot, goc, k);
    out.x = lerp(start.x, toX(b), easeOut(prog(t, t0, tPeak)));
    out.squash = lerp(start.squash, stretch, clamp(k));
    if (Math.abs(toX(b) - start.x) > 5) {
      // chân miết lùi
      out.legs = Math.sin(Math.PI * prog(t, t0, tPeak + giu)) ;
      out.legPhase = t * 40;
    }
    if (t > tPeak && t < t1 - swing) out.rot += Math.sin(t * 70) * 0.7; // run run giữ đỉnh
    if (swing > 0 && next && t >= t1 - swing) {
      const q = easeIn(prog(t, t1 - swing, t1));
      const nx = next.pos[0];
      out.rot = lerp(goc, contactRot(nx), q);
      out.x = lerp(toX(b), nx, q);
      out.squash = lerp(stretch, 1.2, q); // kéo dài khi vụt
      out.legs = 0;
    }
    return out;
  }

  // Có cú chạm
  const tc = p.t_cham ?? t0;
  const sq = p.squash ?? 0.85;
  const rung = p.rung_thach ?? 1;
  const hitAtStart = tc - t0 < 0.05;
  const cx = hitAtStart ? b.pos[0] : toX(b); // vị trí chân lúc chạm
  const endX = hitAtStart ? toX(b) : b.pos[0]; // vị trí chân cuối beat
  const rc = contactRot(cx);

  if (t < tc) {
    const tw1 = tc - SWING;
    if (t < tw1) {
      // lấy đà (anticipation)
      const k = easeOutBack(prog(t, t0, tw1), 1.3);
      out.rot = lerp(start.rot, goc, k);
      out.x = lerp(start.x, b.pos[0], easeOut(prog(t, t0, tw1)));
      out.squash = lerp(start.squash, stretch, clamp(k));
    } else {
      // vung (tăng tốc)
      const fromRot = tw1 > t0 + 0.01 ? goc : start.rot;
      const fromX = tw1 > t0 + 0.01 ? b.pos[0] : start.x;
      const fromSq = tw1 > t0 + 0.01 ? stretch : start.squash;
      const q = easeIn(prog(t, Math.max(t0, tw1), tc));
      out.rot = lerp(fromRot, rc, q);
      out.x = lerp(fromX, cx, q);
      out.squash = lerp(fromSq, 1.18, Math.sin(Math.PI * q * 0.9));
    }
    return out;
  }

  const tau = t - tc;
  out.rot = rc;
  out.x = cx;
  const dungHinh = b.fx.includes("dung-hinh");
  if (dungHinh || (sq >= 1 && rung === 0)) {
    // đông cứng đúng tư thế chạm, không bẹp
    out.squash = 1;
    return out;
  }
  const im = impactSquash(tau, sq, rung);
  out.squash = im.squash;
  out.skew = im.skew;
  out.rung = rung >= 1 ? Math.min(1, rung / 2) * Math.exp(-3 * tau) : 0;

  if (p.bat_ra_tu_t !== undefined) {
    // giữ tư thế chạm rồi bật ra về góc cuối (nối vòng lặp)
    const k = easeOut(prog(t, p.bat_ra_tu_t, t1));
    out.rot = lerp(rc, p.goc_cuoi ?? -12, k);
    out.x = lerp(cx, endX, k);
    // khép dần miệng + bớt má hồng để khung cuối khớp mặt khung đầu
    const kc = prog(t, p.bat_ra_tu_t, t1);
    face.mouthOpen = 1 - kc;
    face.blush = lerp(face.blush ?? 2, 1, kc);
    return out;
  }
  // bật nảy khỏi bát về tư thế nghỉ hơi ngả (lò xo có vọt)
  const k = springK(tau, 2.2, 5);
  out.rot = lerp(rc, -6, k);
  out.x = lerp(cx, endX, k);
  return out;
};

// ---------- dao-mat: đứng yên, đảo mắt theo keyframes; có thể kèm lấy đà nhỏ + nhích từng nấc ----------
// params: keyframes [[t, ten]], chuyen_expr_tu, nac, kem_lay_da {goc_den, tu_t, nhich_nac}, khe_ho_px, run_khe
export const daoMat: ActionFn = ({ t, b, start, next }) => {
  const p = P(b);
  const t0 = b.t;
  const t1 = b.t + b.dur;
  const face: PipFace = { ...baseFace(b) };
  const out: CharState = { ...restPose(start.x), rot: start.rot, squash: 1, face };

  // --- thân ---
  if (b.fx.includes("dung-hinh")) {
    out.squash = start.squash;
  } else if (p.khe_ho_px !== undefined) {
    // giữ khe hở trước mép bát, nín thở run khẽ
    out.x = b.pos[0];
    out.rot = contactRot(b.pos[0], p.khe_ho_px);
    if (p.run_khe) {
      out.rot += Math.sin(t * 90) * 0.35;
      out.squash = 1 + Math.sin(t * 77) * 0.006;
    }
  } else {
    // gỡ khỏi bát / về thẳng người trong 0.3s đầu (có vọt nhẹ)
    const k = easeOutBack(prog(t, t0, t0 + 0.3), 1.6);
    out.rot = lerp(start.rot, 0, k);
    out.x = lerp(start.x, b.pos[0], k);
    out.squash = lerp(start.squash, 1, clamp(k));
    const kl = p.kem_lay_da;
    if (kl) {
      const tu = kl.tu_t ?? t0 + b.dur / 2;
      const goc = kl.goc_den ?? -5;
      const n = kl.nhich_nac ?? 3;
      const gap = next?.params?.khe_ho_px ?? 0;
      const endX = toX(b);
      const endRot = contactRot(endX, gap);
      const tW = tu + 0.15;
      if (t >= tu) {
        // lấy đà tí hon
        const kw = easeOutBack(prog(t, tu, tW), 1.5);
        out.rot = lerp(0, goc, kw);
        out.x = b.pos[0];
        if (t >= tW) {
          // nhích từng nấc giật cục
          const step = (t1 - tW) / n;
          const i = Math.min(n - 1, Math.floor((t - tW) / step));
          const local = prog(t - tW - i * step, 0, step * 0.35);
          const f = (i + easeOutBack(local, 2)) / n;
          out.rot = lerp(goc, endRot, f);
          out.x = lerp(b.pos[0], endX, f);
          out.squash = 1 - 0.04 * Math.exp(-12 * (t - tW - i * step));
          out.legs = 1;
          out.legPhase = i * 2;
        }
      }
    }
  }

  // --- mặt ---
  if (p.chuyen_expr_tu) {
    // nụ cười tắt dần theo từng nấc, mắt vẫn nhắm
    const n = p.nac ?? 3;
    const i = Math.min(n, Math.floor(prog(t, t0, t1) * (n + 1)));
    face.eyes = "nham-cong";
    face.mouth = "cong";
    face.smile = 1 - i / n;
    face.blush = Math.max(0, 1 - i / n);
  }
  const kfs: [number, string][] = p.keyframes ?? [];
  if (kfs.some(([, k]) => k === "mo-mat")) {
    const tm = kfs.find(([, k]) => k === "mo-mat")![0];
    if (t < tm) face.eyes = "nham-cong";
  }
  let cur: string | null = null;
  for (const [tk, ten] of kfs) if (t >= tk && LOOKS[ten]) cur = ten;
  if (cur) {
    face.look = LOOKS[cur].look;
    face.turn = LOOKS[cur].turn;
    if (b.expr === "to-mo") {
      if (cur === "nhin-khan-gia") face.mouth = "guong";
      if (cur === "nhin-bat-phai") face.browUp = 1;
    }
  }
  if (p.kem_lay_da && t >= (p.kem_lay_da.tu_t ?? Infinity)) {
    face.expr = "mim";
    face.mouth = undefined;
    face.browUp = 0;
    face.look = LOOKS["nhin-bat-phai"].look;
  }
  if (p.khe_ho_px !== undefined) {
    face.look = [1, 0.1];
    face.turn = 0.9;
  }
  return out;
};

// ---------- lan-dan-bang: hoảng, lăn lộn ngược đè gáy lên băng trên mặt bếp, bung dậy ----------
// params: hoang_s, t_de_bang, squash_de, t_bung, expr_khi_lan; bang_x (vị trí băng trên mặt bếp, mặc định 330)
export const BANG_DAT_X = 330;
export const lanDanBang: ActionFn = ({ t, b, start }) => {
  const p = P(b);
  const t0 = b.t;
  const t1 = b.t + b.dur;
  const tH = t0 + (p.hoang_s ?? 0.25);
  const tDe = p.t_de_bang ?? t0 + b.dur * 0.5;
  const tBung = p.t_bung ?? tDe + 0.3;
  const sqDe = p.squash_de ?? 0.6;
  const bx = p.bang_x ?? BANG_DAT_X;
  const ex = toX(b);
  const phiF = rotGayXuong();
  const face: PipFace = { expr: "hoang", look: [-1, 0.8], turn: -0.7 };
  const out: CharState = { ...restPose(start.x), rot: 0, face };

  // tư thế khi xoay quanh tâm thân: tính lại vị trí chân
  const fromCenter = (cx: number, cy: number, phi: number) => {
    const [fx, fy] = rotPt(-EGG_CENTER[0], -EGG_CENTER[1], phi);
    return { x: cx + fx, y: cy + fy, rot: phi };
  };

  if (t < tH) {
    // hoảng: co rúm lại, mắt to chốt vào miếng băng
    const k = springK(t - t0, 4, 9);
    out.x = start.x;
    out.squash = lerp(start.squash, 0.8, k);
    return out;
  }
  face.expr = p.expr_khi_lan ?? "mim";
  face.look = [0, 0];
  face.turn = 0;
  if (t < tDe) {
    // lăn sang trái
    const k = easeInOut(prog(t, tH, tDe));
    const phi = lerp(0, phiF, k);
    const cx = lerp(start.x, bx, k);
    const cy = GROUND - supportDist(phi);
    Object.assign(out, fromCenter(cx, cy, phi));
    out.squash = lerp(0.8, 1, prog(t, tH, tH + 0.12));
    face.eyes = "nham-tit";
    return out;
  }
  if (t < tBung) {
    // đè bẹp lên băng (bẹp theo trục thế giới quanh điểm chạm)
    Object.assign(out, fromCenter(bx, GROUND - supportDist(phiF), phiF));
    const k = springK(t - tDe, 5, 14);
    out.gsy = lerp(1, sqDe, k);
    out.gsx = lerp(1, 1 / Math.sqrt(sqDe), k);
    out.gpx = bx;
    face.eyes = "nham-tit";
    return out;
  }
  // bung dậy: nhảy vòng về chỗ cũ, xoay về thẳng, chạm đất rồi nảy lò xo
  const tLand = tBung + 0.28;
  const tau = t - tBung;
  if (t < tLand) {
    const k = prog(t, tBung, tLand);
    const phi = lerp(phiF, -360, easeOut(k));
    const cx = lerp(bx, ex, easeOut(k));
    const h = 170 * Math.sin(Math.PI * k);
    const cy = GROUND - supportDist(phi) - h;
    Object.assign(out, fromCenter(cx, cy, phi));
    out.squash = 1 + 0.25 * Math.exp(-6 * tau); // vọt dài ra khi bung
    face.expr = "hoang";
    face.look = [0.3, -0.5];
    return out;
  }
  const tl = t - tLand;
  // lò xo theo trục ngang: vọt quá chỗ cũ rồi về (không trượt thẳng)
  out.x = ex + 26 * damped(tl, 2.6, 5);
  out.rot = -8 * damped(tl, 2.6, 5);
  out.squash = 1 - 0.22 * Math.exp(-6 * tl) * Math.cos(2 * Math.PI * 3 * tl);
  out.skew = 3 * damped(tl, 5, 5);
  // chạm đất là chuyển ngay sang giả vờ (cười gượng, ngó lên), không kéo mặt nín thở
  face.expr = "gia-vo-khong-sao";
  face.mouth = "guong";
  face.look = [0.3, -1];
  face.turn = 0.2;
  void t1;
  return out;
};

// ---------- nhun-nhay: nhún nảy tại chỗ (giả vờ không sao) ----------
// params: so_buoc, huong ("tai-cho" | "trai" | "phai")
export const nhunNhay: ActionFn = ({ t, b, start }) => {
  const p = P(b);
  const t0 = b.t;
  const n = p.so_buoc ?? 2;
  const ph = prog(t, t0, t0 + b.dur) * n;
  const f = ph - Math.floor(ph);
  const hop = Math.sin(Math.PI * f);
  const face: PipFace = { ...baseFace(b), look: LOOKS["nhin-tran"].look, turn: 0.2 };
  // 0.25s đầu: nhoẻn cười gượng, sau đó chu môi huýt sáo
  if (b.expr === "gia-vo-khong-sao" && t - t0 < 0.25) face.mouth = "guong";
  const xx = p.huong === "tai-cho" || !b.to ? start.x : lerp(start.x, toX(b), prog(t, t0, t0 + b.dur));
  const out: CharState = {
    ...restPose(xx),
    rot: lerp(start.rot, 6, easeOut(prog(t, t0, t0 + 0.15))) + 4 * Math.sin(Math.PI * ph), // ngả ra sau ~6 độ (ngó trần) + lắc theo nhịp
    y: GROUND - 26 * hop,
    squash: 1 + 0.08 * hop - 0.12 * Math.exp(-f * 18) * (ph >= 1 ? 1 : 0),
    legs: 1,
    legPhase: ph * Math.PI * 2,
    face,
  };
  if (b.fx.includes("giot-mo-hoi")) {
    out.sweat = { k: prog(t, t0, t0 + 0.8), fall: prog(t, t0 + 0.8, t0 + 1.0) };
  }
  return out;
};

// ---------- Hành động chung (dùng cho các tập sau) ----------
const moveX = (t: number, b: Beat, start: CharState, ease = (k: number) => k) =>
  lerp(start.x, toX(b), ease(prog(t, b.t, b.t + b.dur)));

export const walk: ActionFn = ({ t, b, start }) => {
  const ph = (t - b.t) * 2 * Math.PI * 2;
  return {
    ...restPose(moveX(t, b, start)),
    y: lerp(start.y, toY(b), prog(t, b.t, b.t + b.dur)) - 8 * Math.abs(Math.sin(ph)),
    rot: 3 * Math.sin(ph),
    squash: 1 + 0.03 * Math.sin(ph * 2),
    legs: 1,
    legPhase: ph,
    face: baseFace(b),
  };
};

export const run: ActionFn = ({ t, b, start }) => {
  const ph = (t - b.t) * 2 * Math.PI * 4;
  const dir = Math.sign(toX(b) - start.x) || 1;
  return {
    ...restPose(moveX(t, b, start)),
    y: GROUND - 16 * Math.abs(Math.sin(ph)),
    rot: dir * 10 + 3 * Math.sin(ph),
    squash: 1 + 0.06 * Math.sin(ph * 2),
    legs: 1,
    legPhase: ph,
    face: baseFace(b),
  };
};

export const tiptoe: ActionFn = ({ t, b, start }) => {
  const ph = (t - b.t) * 2 * Math.PI * 1.5;
  return {
    ...restPose(moveX(t, b, start, (k) => k - Math.sin(k * Math.PI * 6) / (Math.PI * 6))),
    y: GROUND - 6 * Math.abs(Math.sin(ph)),
    squash: 1.08,
    legs: 1,
    legPhase: ph,
    face: baseFace(b),
  };
};

export const jump: ActionFn = ({ t, b, start }) => {
  const h = P(b).cao ?? 220;
  const t0 = b.t;
  const tA = t0 + b.dur * 0.2; // lấy đà
  const tL = t0 + b.dur * 0.75; // chạm đất
  const out: CharState = { ...restPose(start.x), face: baseFace(b) };
  if (t < tA) {
    out.squash = 1 - 0.2 * easeOut(prog(t, t0, tA));
  } else if (t < tL) {
    const k = prog(t, tA, tL);
    out.x = lerp(start.x, toX(b), k);
    out.y = GROUND - h * 4 * k * (1 - k);
    out.squash = 1.15 - 0.15 * k;
  } else {
    out.x = toX(b);
    out.squash = 1 - 0.2 * Math.exp(-8 * (t - tL)) * Math.cos(2 * Math.PI * 3 * (t - tL));
  }
  return out;
};

export const fall: ActionFn = ({ t, b, start }) => {
  const t0 = b.t;
  const tL = t0 + b.dur * 0.4;
  const out: CharState = { ...restPose(toX(b)), face: baseFace(b) };
  if (t < tL) {
    out.y = lerp(b.pos[1] - 500, GROUND, easeIn(prog(t, t0, tL)));
    out.squash = 1.2;
  } else {
    out.squash = 1 - 0.4 * Math.exp(-6 * (t - tL)) * Math.cos(2 * Math.PI * 2.5 * (t - tL));
  }
  void start;
  return out;
};

export const bounce: ActionFn = ({ t, b, start }) => {
  const n = P(b).so_lan ?? 2;
  const ph = prog(t, b.t, b.t + b.dur) * n;
  const f = ph - Math.floor(ph);
  return {
    ...restPose(start.x),
    y: GROUND - 60 * Math.sin(Math.PI * f),
    squash: 1 + 0.12 * Math.sin(Math.PI * f) - 0.2 * Math.exp(-f * 14),
    face: baseFace(b),
  };
};

export const shake: ActionFn = ({ t, b, start }) => ({
  ...start,
  x: start.x + 10 * Math.sin((t - b.t) * 70) * Math.exp(-(t - b.t) * 3),
  face: baseFace(b),
});

export const spin: ActionFn = ({ t, b, start }) => {
  const n = P(b).vong ?? 1;
  const k = easeInOut(prog(t, b.t, b.t + b.dur));
  return { ...start, rot: start.rot + 360 * n * k, squash: 1 + 0.15 * Math.sin(Math.PI * k), face: baseFace(b) };
};

export const freeze: ActionFn = ({ start, b }) => ({ ...start, face: { ...start.face, expr: b.expr } });

export const look: ActionFn = (ctx) => daoMat(ctx);

export const ACTIONS: Record<string, ActionFn> = {
  "lay-da-go": layDaGo,
  "dao-mat": daoMat,
  "lan-dan-bang": lanDanBang,
  "nhun-nhay": nhunNhay,
  walk,
  run,
  jump,
  fall,
  bounce,
  shake,
  spin,
  freeze,
  look,
  tiptoe,
};

// Chuẩn hoá tư thế khi chuyển beat (tránh xoay ngược 360 độ)
export const handoff = (s: CharState): CharState => ({ ...s, rot: normDeg(s.rot) });
