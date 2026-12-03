// Pip – quả trứng (nhân vật chính). Xem docs/bible.md.
// Toạ độ cục bộ: gốc (0, 0) là điểm chạm đất dưới đáy trứng, trục y hướng xuống (đỉnh trứng ở y = -260).
// Pip quay 3/4 về trái: mặt lệch trái, gáy ở phía trên-phải thân (chỗ dán băng cá nhân).
// KHÔNG sửa hình dáng (EGG_*, màu, vị trí mặt, vị trí băng) nếu bible chưa đổi và người dùng chưa duyệt.
import React from "react";
import { BangCaNhan } from "../props/bang-ca-nhan";
import { VetNut } from "../props/vet-nut";

export const INK = "#1E1A18"; // màu viền đen
export const STROKE = 8; // viền 8px theo bible
export const PIP_FILL = "#FFF8EC";
export const BLUSH = "#F6A0A0";

export const EGG_H = 260; // chiều cao trứng
export const EGG_A = 95; // nửa bề ngang
export const EGG_CENTER: [number, number] = [0, -130]; // tâm thân (dùng khi lăn)

// Điểm trên đường viền trứng: u = 1 ở đỉnh, -1 ở đáy; side = 1 bên phải, -1 bên trái.
// Phần dưới phình hơn phần trên (hệ số 1 - 0.15u).
export const eggPoint = (u: number, side: 1 | -1): [number, number] => {
  const w = EGG_A * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.15 * u);
  return [side * w, -EGG_H / 2 - (EGG_H / 2) * u];
};

// Đa giác viền trứng (dùng cho path, clip và tính điểm chạm đất khi lăn)
export const EGG_POINTS: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const N = 48;
  for (let i = 0; i <= N; i++) pts.push(eggPoint(1 - (2 * i) / N, 1)); // phải: đỉnh -> đáy
  for (let i = 1; i < N; i++) pts.push(eggPoint(-1 + (2 * i) / N, -1)); // trái: đáy -> đỉnh
  return pts;
})();

// Path mượt qua các điểm (Catmull-Rom -> Bezier)
const smoothPath = (pts: [number, number][]) => {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + " Z";
};
export const EGG_PATH = smoothPath(EGG_POINTS);

// Gáy: điểm trên viền phía trên-phải, nơi dán băng và nơi chạm bát
export const GAY_U = 0.45;
export const GAY: [number, number] = eggPoint(GAY_U, 1);
// Pháp tuyến hướng ra ngoài tại gáy và góc tiếp tuyến (độ)
export const GAY_NORMAL: [number, number] = (() => {
  const a = eggPoint(GAY_U + 0.01, 1);
  const b = eggPoint(GAY_U - 0.01, 1);
  const tx = b[0] - a[0];
  const ty = b[1] - a[1];
  const l = Math.hypot(tx, ty);
  return [ty / l, -tx / l];
})();
export const GAY_TANGENT_DEG = (Math.atan2(-GAY_NORMAL[0], GAY_NORMAL[1]) * 180) / Math.PI;
// Vị trí/góc miếng băng dán ở gáy (toạ độ cục bộ). Dùng chung cho vẽ và tính điểm chạm bát.
export const BAND_LOCAL = {
  x: GAY[0] + GAY_NORMAL[0] * 7,
  y: GAY[1] + GAY_NORMAL[1] * 7,
  rot: GAY_TANGENT_DEG + 18,
};

// ---------- Biểu cảm ----------
export type PipExpr =
  | "binh-thuong"
  | "to-mo"
  | "hon-ho"
  | "hoang"
  | "gia-vo-khong-sao"
  | "chet-lang"
  | "suong-nham-mat"
  | "mim";

export const PIP_EXPRS: PipExpr[] = [
  "binh-thuong",
  "to-mo",
  "hon-ho",
  "hoang",
  "gia-vo-khong-sao",
  "chet-lang",
  "suong-nham-mat",
  "mim",
];

type EyeKind = "cham" | "nham-cong" | "nham-cong-sau" | "lim-dim" | "ngo-tran" | "nham-tit" | "nham-thang";
type MouthKind = "cong" | "ngoac" | "o" | "mim" | "nin" | "guong";

export type PipFace = {
  expr: PipExpr | string;
  look?: [number, number]; // hướng nhìn -1..1 (x phải, y xuống)
  turn?: number; // xoay mặt: -1 lệch trái nhiều, 0 = 3/4 trái mặc định, 1.3 = nhìn sang phải
  blush?: number; // 0..2 má hồng
  eyes?: EyeKind; // ghi đè kiểu mắt (vd mắt còn nhắm khi chuyển biểu cảm)
  smile?: number; // ghi đè độ cười của miệng 'cong' (1 cười, 0 thẳng, -1 mếu)
  mouth?: MouthKind; // ghi đè kiểu miệng
  limDim?: boolean; // mắt lim dim (tham số của suong-nham-mat)
  browUp?: number; // nhướng mày thêm 0..1
  mouthOpen?: number; // 0..1 độ há của miệng ngoác (khép dần để nối loop)
};

type FaceSpec = {
  eyes: EyeKind;
  eyeR: number;
  brow: { tilt: number; y: number } | null; // tilt > 0: nhíu (đầu trong cụp xuống)
  mouth: MouthKind;
  smile: number;
  mouthW: number;
  blush: number;
};

const faceSpec = (f: PipFace): FaceSpec => {
  const base: FaceSpec = { eyes: "cham", eyeR: 15, brow: null, mouth: "cong", smile: 0.5, mouthW: 18, blush: 0 };
  switch (f.expr) {
    case "to-mo":
      return { ...base, brow: { tilt: -8, y: 0 }, mouth: "o", smile: 0, mouthW: 8 };
    case "hon-ho":
      return { ...base, eyes: "nham-cong", mouth: "ngoac", smile: 1, mouthW: 24, blush: 1 };
    case "hoang":
      return { ...base, eyeR: 27, brow: { tilt: -18, y: -14 }, mouth: "o", smile: 0, mouthW: 12 };
    case "gia-vo-khong-sao":
      return { ...base, eyes: "ngo-tran", eyeR: 14, brow: { tilt: -6, y: -6 }, mouth: "o", smile: 0, mouthW: 7 };
    case "chet-lang":
      return { ...base, eyeR: 11, brow: { tilt: 0, y: 6 }, mouth: "cong", smile: 0, mouthW: 16 };
    case "suong-nham-mat":
      return {
        ...base,
        eyes: f.limDim ? "nham-cong-sau" : "nham-cong",
        mouth: (f.blush ?? 1) >= 2 && !f.limDim ? "ngoac" : "cong",
        smile: 1,
        mouthW: 22,
        blush: 1,
      };
    case "mim":
      // "nín thở": mắt mở to nhìn chằm chằm, mày nhướng ở giữa kiểu lo âu, má phồng, miệng nét ngang ngắn
      return { ...base, eyeR: 17, brow: { tilt: -13, y: -8 }, mouth: "nin", smile: 0, mouthW: 10 };
    default:
      return base;
  }
};

const Eye: React.FC<{ kind: EyeKind; r: number; lx: number; ly: number; side: 1 | -1 }> = ({ kind, r, lx, ly, side }) => {
  const ox = lx * 9;
  const oy = ly * 8;
  const sw = 7;
  if (kind === "nham-cong")
    return <path d={`M ${-14} 4 Q 0 -13 14 4`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  if (kind === "nham-cong-sau")
    // nhắm cong sâu hơn (sướng tê): vòm cao, rộng
    return <path d="M -17 7 Q 0 -22 17 7" fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  if (kind === "ngo-tran") {
    // giả vờ ngó trần: con ngươi đẩy lên sát mí trên, mí phẳng cắt đỉnh chấm mắt
    const h = r * 0.35;
    const a = Math.sqrt(r * r - h * h);
    return (
      <g transform={`translate(${ox * 0.5} ${oy})`}>
        <path d={`M ${-a} ${-h} A ${r} ${r} 0 1 0 ${a} ${-h} Z`} fill={INK} />
        <circle cx={-r * 0.35} cy={r * 0.1} r={r * 0.28} fill="#FFFFFF" />
        <path d={`M ${-r - 5} ${-h - 1} Q 0 ${-h - 6} ${r + 5} ${-h - 1}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />
      </g>
    );
  }
  if (kind === "nham-thang")
    return <path d="M -13 0 L 13 0" fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  if (kind === "nham-tit")
    // Nhắm tịt: hình > < chụm vào giữa mặt
    return (
      <path
        d={side < 0 ? "M -12 -9 L 10 0 L -12 9" : "M 12 -9 L -10 0 L 12 9"}
        fill="none"
        stroke={INK}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  if (kind === "lim-dim")
    // Lim dim: nửa dưới của chấm mắt + mí phẳng
    return (
      <g transform={`translate(${ox * 0.6} ${oy * 0.4})`}>
        <path d={`M ${-r} -1 A ${r} ${r} 0 0 0 ${r} -1 Z`} fill={INK} />
        <circle cx={-r * 0.35} cy={r * 0.25} r={r * 0.25} fill="#FFFFFF" />
        <path d={`M ${-r - 4} -2 L ${r + 4} -2`} stroke={INK} strokeWidth={sw} strokeLinecap="round" />
      </g>
    );
  return (
    <g transform={`translate(${ox} ${oy})`}>
      <circle r={r} fill={INK} />
      <circle cx={-r * 0.35} cy={-r * 0.38} r={Math.max(4, r * 0.33)} fill="#FFFFFF" />
    </g>
  );
};

const Mouth: React.FC<{ kind: MouthKind; smile: number; w: number; open?: number }> = ({ kind, smile, w, open = 1 }) => {
  const sw = 7;
  if (kind === "ngoac" && open < 0.3)
    // khép gần hết: thành nét cười cong (khớp khung đầu loop)
    return <path d={`M ${-w} 0 Q 0 ${w * 0.9} ${w} 0`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  if (kind === "ngoac")
    return (
      <g>
        <path d={`M ${-w} -2 Q 0 ${w * (0.9 + 0.8 * open)} ${w} -2 Z`} fill="#6B2A2A" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
        {open > 0.6 && (
          <path d={`M ${-w * 0.45} ${w * 0.55} Q 0 ${w * 0.2} ${w * 0.45} ${w * 0.55} Q 0 ${w * 0.85} ${-w * 0.45} ${w * 0.55} Z`} fill="#E8776A" />
        )}
      </g>
    );
  if (kind === "nin")
    // nín thở: nét ngang ngắn + hai má phồng hai bên
    return (
      <g fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round">
        <path d={`M ${-w} 0 L ${w} 0`} />
        <path d={`M ${w + 9} -11 Q ${w + 21} 0 ${w + 9} 11`} strokeWidth={6} />
        <path d={`M ${-w - 9} -11 Q ${-w - 21} 0 ${-w - 9} 11`} strokeWidth={6} />
      </g>
    );
  if (kind === "o") return <ellipse rx={w} ry={w * 1.15} fill="#6B2A2A" stroke={INK} strokeWidth={6} />;
  if (kind === "mim")
    return <path d={`M ${-w} 3 Q ${-w * 0.5} -2 0 0 Q ${w * 0.5} -2 ${w} 3`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  if (kind === "guong")
    // Cười gượng: rộng, méo lượn sóng
    return (
      <path
        d={`M ${-w} -4 Q ${-w * 0.6} 8 ${-w * 0.25} 3 Q 0 -1 ${w * 0.25} 5 Q ${w * 0.6} 9 ${w} -5`}
        fill="none"
        stroke={INK}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  return <path d={`M ${-w} 0 Q 0 ${smile * w * 0.9} ${w} 0`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
};

export type PipProps = {
  face: PipFace;
  squash?: number; // co giãn dọc quanh chân (sy); bề ngang tự bù để giữ "thể tích"
  stretchX?: number; // ghi đè bề ngang nếu cần
  skew?: number; // độ nghiêng thạch (rung thạch)
  crack?: number; // 0..1 độ dài vết nứt
  band?: boolean; // băng cá nhân đang dán ở gáy
  legs?: number; // 0..1 hiện hai nét chân (khi đi, nhún, miết)
  legPhase?: number; // pha bước chân
  sweat?: { k: number; fall: number } | null; // giọt mồ hôi: k trượt 0..1, fall rơi 0..1
  heat?: number; // 0..1 nóng ửng (dự phòng cho tập sau)
  rung?: number; // 0..1 nét rung quanh thân (rung thạch sau cú keng)
};

// Pip vẽ trong hệ toạ độ cục bộ; đặt vị trí/xoay bằng <g transform> bên ngoài.
export const Pip: React.FC<PipProps> = ({ face, squash = 1, stretchX, skew = 0, crack = 0, band = true, legs = 0, legPhase = 0, sweat = null, heat = 0, rung = 0 }) => {
  const spec = faceSpec(face);
  const sx = stretchX ?? 1 / Math.pow(squash, 0.7);
  const turn = face.turn ?? 0;
  const [lx, ly] = face.look ?? [0, 0];
  const eyes = face.eyes ?? spec.eyes;
  const mouth = face.mouth ?? spec.mouth;
  const smile = face.smile ?? spec.smile;
  const blush = face.blush ?? spec.blush;
  // Mặt 3/4 trái: tâm mặt lệch trái; turn đẩy mặt sang phải khi nhìn bát
  const fcx = -22 + turn * 30;
  const fcy = -150 + ly * 8; // nhìn xuống thì cả mặt hạ xuống chút
  const eyeGap = 27;
  const legLen = 20 * legs;
  const browUp = (face.browUp ?? 0) * 12;
  const fill = heat > 0 ? `color-mix(in srgb, ${PIP_FILL}, #F28B6B ${Math.round(heat * 60)}%)` : PIP_FILL;
  const clipId = "pip-than";

  return (
    <g>
      {/* hai nét chân ngắn */}
      {legs > 0.01 && (
        <g stroke={INK} strokeWidth={STROKE} strokeLinecap="round">
          <path d={`M -26 ${-legLen - 2} L ${-26 + Math.sin(legPhase) * 8} 0`} />
          <path d={`M 26 ${-legLen - 2} L ${26 - Math.sin(legPhase) * 8} 0`} />
        </g>
      )}
      <g transform={`translate(0 ${-legLen}) scale(${sx} ${squash}) skewX(${skew})`}>
        <defs>
          <clipPath id={clipId}>
            <path d={EGG_PATH} />
          </clipPath>
        </defs>
        {/* nét rung hai bên thân */}
        {rung > 0.05 && (
          <g fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" opacity={Math.min(1, rung * 1.3)}>
            {[-1, 1].map((sd) =>
              [0, 1].map((i) => (
                <path
                  key={`${sd}-${i}`}
                  d={`M ${sd * (112 + i * 18)} ${-150 + i * 10} Q ${sd * (124 + i * 18)} ${-120 + i * 10} ${sd * (112 + i * 18)} ${-90 + i * 10}`}
                />
              ))
            )}
          </g>
        )}
        {/* băng ở gáy nằm SAU thân: chỉ ló một góc ra ngoài viền */}
        {band && (
          <g
            transform={`translate(${BAND_LOCAL.x} ${BAND_LOCAL.y}) rotate(${BAND_LOCAL.rot})`}
          >
            <BangCaNhan />
          </g>
        )}
        <path d={EGG_PATH} fill={fill} stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
        {/* vết nứt bắt đầu từ gáy, cắt theo thân */}
        {crack > 0.001 && (
          <g clipPath={`url(#${clipId})`}>
            <g transform={`translate(${GAY[0]} ${GAY[1]})`}>
              <VetNut doDai={crack} />
            </g>
          </g>
        )}
        {/* má hồng */}
        {blush > 0 && (
          <g opacity={Math.min(0.95, 0.45 + 0.25 * blush)}>
            <ellipse cx={fcx - eyeGap - 6} cy={fcy + 26} rx={14 + blush * 2} ry={8 + blush} fill={BLUSH} />
            <ellipse cx={fcx + eyeGap + 6} cy={fcy + 26} rx={14 + blush * 2} ry={8 + blush} fill={BLUSH} />
          </g>
        )}
        {/* mắt: mắt xa (bên trái) nhỏ hơn chút vì quay 3/4 */}
        <g transform={`translate(${fcx - eyeGap} ${fcy}) scale(0.92)`}>
          <Eye kind={eyes} r={spec.eyeR} lx={lx} ly={ly} side={-1} />
        </g>
        <g transform={`translate(${fcx + eyeGap} ${fcy})`}>
          <Eye kind={eyes} r={spec.eyeR} lx={lx} ly={ly} side={1} />
        </g>
        {/* lông mày một nét */}
        {spec.brow && (
          <g stroke={INK} strokeWidth={7} strokeLinecap="round">
            <path
              d={`M ${fcx - eyeGap - 14} ${fcy - 30 + spec.brow.y - browUp - spec.brow.tilt * 0.4} L ${fcx - eyeGap + 12} ${fcy - 30 + spec.brow.y - browUp + spec.brow.tilt * 0.4}`}
            />
            <path
              d={`M ${fcx + eyeGap - 12} ${fcy - 30 + spec.brow.y - browUp + spec.brow.tilt * 0.4} L ${fcx + eyeGap + 14} ${fcy - 30 + spec.brow.y - browUp - spec.brow.tilt * 0.4}`}
            />
          </g>
        )}
        {/* miệng */}
        <g transform={`translate(${fcx + 2 + lx * 3} ${fcy + 36})`}>
          <Mouth kind={mouth} smile={smile} w={spec.mouthW} open={face.mouthOpen ?? 1} />
        </g>
        {/* giọt mồ hôi trượt trên má phải rồi rơi */}
        {sweat && sweat.fall < 1 && (
          <g
            transform={`translate(-72 ${-188 + sweat.k * 60 + sweat.fall * sweat.fall * 160})`}
            opacity={1 - sweat.fall}
          >
            <path d="M 0 -16 Q 11 0 9 6 A 9 9 0 1 1 -9 6 Q -11 0 0 -16 Z" fill="#8FD3F4" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
            <circle cx={-3} cy={5} r={2.5} fill="#FFFFFF" />
          </g>
        )}
      </g>
    </g>
  );
};
