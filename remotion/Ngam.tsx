// Cảnh "ngâm bát" (s002 "Just 5 Minutes"): bồn rửa nhìn thẳng, Bát Bẩn ngâm nước, thời gian trôi vù.
// Mọi thứ là hàm của thời gian t (không CSS animation). Toạ độ cố định 1080x1920, không dùng camera.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { EpisodeProps } from "./lib/types";
import { damped, easeIn, hash, prog, springK } from "./lib/math";
import { AmThanh, Caption, MemeOverlay, memeCam } from "./Overlay";

const INK = "#1E1A18";

// ---------- tiện ích ----------
const interp = (keys: [number, number][], t: number) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [a, va] = keys[i - 1];
      const [b, vb] = keys[i];
      return va + (vb - va) * ((t - a) / (b - a));
    }
  }
  return keys[keys.length - 1][1];
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colorAt = (keys: [number, string][], t: number) => {
  const nums = [0, 1, 2].map((c) => interp(keys.map(([k, h]) => [k, rgb(h)[c]] as [number, number]), t));
  return `rgb(${nums.map(Math.round).join(",")})`;
};

// ---------- mốc thời gian của tập ----------
const T_BOOM1 = 2.2; // "5 MIN LATER": nước dâng, đồng hồ đếm vù
const T_NIGHT = 3.8;
const T_MORN = 5.8;
const T_WEEK = 7.8;
const T_FISH = 10.0;
const T_NEW = 12.55; // bát mới rơi
const T_LAND = T_NEW + 0.5;

// Hình học bồn: lòng bồn x 190..890, y 1040..1450
const BX0 = 190, BX1 = 890, BY0 = 1040, BY1 = 1450;
const BOWL_X = 540;

const waterLevel = (t: number) => {
  const base = interp([[0, 1395], [T_BOOM1, 1395], [T_NIGHT, 1195], [100, 1195]], t);
  const tau = t - T_LAND;
  const splash = tau > 0 ? 16 * Math.exp(-4 * tau) * Math.sin(tau * 18) : 0;
  return base + Math.sin(t * 2.2) * 3 + splash;
};

const timerText = (t: number) => {
  if (t < 1.5) return "5:00";
  if (t < T_BOOM1) return "4:59";
  if (t < T_NIGHT) {
    const sec = Math.round(299 * (1 - easeIn(prog(t, T_BOOM1, T_NIGHT - 0.15))));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  }
  if (t < T_LAND + 0.1) return "0:00";
  return "5:00";
};

// ---------- khuôn mặt Bát Bẩn ----------
const Face: React.FC<{ expr: string; fx: number; fy: number; t: number }> = ({ expr, fx, fy, t }) => {
  const ex = [fx - 45, fx + 45];
  const closedArc = (x: number, up = 12) => (
    <path d={`M ${x - 16} ${fy - 6} Q ${x} ${fy - 6 - up} ${x + 16} ${fy - 6}`} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
  );
  const flat = (x: number) => (
    <path d={`M ${x - 16} ${fy - 8} Q ${x} ${fy - 2} ${x + 16} ${fy - 8}`} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
  );
  const openEye = (x: number, look = 0) => (
    <g>
      <circle cx={x + look} cy={fy - 8} r={15} fill={INK} />
      <circle cx={x + look + 5} cy={fy - 14} r={5} fill="#fff" />
    </g>
  );
  const blush = (
    <>
      <ellipse cx={fx - 82} cy={fy + 22} rx={16} ry={9} fill="#F4A79F" />
      <ellipse cx={fx + 82} cy={fy + 22} rx={16} ry={9} fill="#F4A79F" />
    </>
  );
  const mouth = (d: string, fill = "none") => <path d={d} fill={fill} stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />;
  switch (expr) {
    case "buon-ngu":
      return (
        <g>
          {ex.map((x, i) => (
            <g key={i}>
              <path d={`M ${x - 16} ${fy - 8} A 16 16 0 0 0 ${x + 16} ${fy - 8} Z`} fill={INK} />
              <line x1={x - 19} y1={fy - 8} x2={x + 19} y2={fy - 8} stroke={INK} strokeWidth={7} strokeLinecap="round" />
            </g>
          ))}
          {mouth(`M ${fx - 14} ${fy + 38} Q ${fx} ${fy + 44} ${fx + 14} ${fy + 38}`)}
        </g>
      );
    case "thu-gian":
      return (
        <g>
          {ex.map((x, i) => <g key={i}>{closedArc(x, 14)}</g>)}
          {blush}
          {mouth(`M ${fx - 28} ${fy + 28} Q ${fx} ${fy + 62} ${fx + 28} ${fy + 28}`)}
        </g>
      );
    case "ngu": {
      const r = 6 + 16 * (0.5 + 0.5 * Math.sin(t * 2.4));
      return (
        <g>
          {ex.map((x, i) => <g key={i}>{flat(x)}</g>)}
          <ellipse cx={fx} cy={fy + 36} rx={9} ry={5 + 3 * Math.sin(t * 2.4)} fill={INK} />
          <circle cx={fx + 24} cy={fy + 14} r={r} fill="#EAF6FF" stroke={INK} strokeWidth={4} opacity={0.95} />
        </g>
      );
    }
    case "mo-mot-mat":
      return (
        <g>
          {flat(ex[0])}
          {openEye(ex[1], -4)}
          {mouth(`M ${fx - 14} ${fy + 40} L ${fx + 14} ${fy + 40}`)}
        </g>
      );
    case "binh-than":
      return (
        <g>
          {ex.map((x, i) => <g key={i}>{closedArc(x, 10)}</g>)}
          {mouth(`M ${fx - 18} ${fy + 32} Q ${fx} ${fy + 48} ${fx + 18} ${fy + 32}`)}
        </g>
      );
    case "hai-long":
      return (
        <g>
          {ex.map((x, i) => <g key={i}>{openEye(x)}</g>)}
          {blush}
          {mouth(`M ${fx - 30} ${fy + 26} Q ${fx} ${fy + 72} ${fx + 30} ${fy + 26} Z`, "#FFF8EC")}
        </g>
      );
    case "lanh-lung": {
      const look = 7;
      return (
        <g>
          {ex.map((x, i) => (
            <g key={i}>
              <circle cx={x} cy={fy - 8} r={16} fill="#fff" stroke={INK} strokeWidth={5} />
              <circle cx={x + look} cy={fy - 6} r={8} fill={INK} />
              <path d={`M ${x - 19} ${fy - 22} L ${x + 19} ${fy - 22} L ${x + 19} ${fy - 9} L ${x - 19} ${fy - 9} Z`} fill="#FFF8EC" stroke="none" />
              <line x1={x - 19} y1={fy - 9} x2={x + 19} y2={fy - 9} stroke={INK} strokeWidth={6} strokeLinecap="round" />
            </g>
          ))}
          {mouth(`M ${fx - 14} ${fy + 40} L ${fx + 14} ${fy + 40}`)}
        </g>
      );
    }
    default:
      return null;
  }
};

// ---------- cái bát ----------
const BODY = "M 380 1250 C 380 1390 440 1450 500 1450 L 580 1450 C 640 1450 700 1390 700 1250 Z";
const Bowl: React.FC<{ dirty?: number; noodles?: boolean }> = ({ dirty = 1, noodles = true }) => (
  <g>
    <rect x={488} y={1438} width={104} height={14} rx={6} fill="#E9DFC8" stroke={INK} strokeWidth={7} />
    <path d={BODY} fill="#FFF8EC" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    {/* vệt sốt, mỡ */}
    <ellipse cx={446} cy={1300} rx={28 * dirty} ry={18 * dirty} fill="#E27A3F" />
    <ellipse cx={640} cy={1402} rx={22 * dirty} ry={13 * dirty} fill="#C94E2E" />
    <ellipse cx={575} cy={1272} rx={36 * dirty} ry={8 * dirty} fill="#E27A3F" />
    <circle cx={470} cy={1400} r={9 * dirty} fill="#E9C46A" />
    <ellipse cx={540} cy={1250} rx={160} ry={26} fill="#E9DFC8" stroke={INK} strokeWidth={8} />
    <ellipse cx={540} cy={1254} rx={120} ry={14} fill="#D8C9A8" />
    {noodles && <path d="M 610 1262 q 12 20 0 40 q -12 18 4 36" fill="none" stroke="#F0D36B" strokeWidth={9} strokeLinecap="round" />}
    {noodles && <path d="M 470 1262 q -10 16 2 28" fill="none" stroke="#F0D36B" strokeWidth={9} strokeLinecap="round" />}
  </g>
);

// ---------- cá vàng ----------
const Fish: React.FC<{ x: number; y: number; dir: number; t: number }> = ({ x, y, dir, t }) => {
  const flap = Math.sin(t * 14) * 9;
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <path d={`M -34 0 L -68 ${-20 + flap} L -68 ${20 + flap} Z`} fill="#FF8A3D" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <ellipse cx={0} cy={0} rx={42} ry={27} fill="#FF9F4A" stroke={INK} strokeWidth={6} />
      <path d="M -6 -26 Q 6 -46 20 -24" fill="#FF8A3D" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <circle cx={20} cy={-5} r={8} fill="#fff" stroke={INK} strokeWidth={4} />
      <circle cx={22} cy={-5} r={3.5} fill={INK} />
      <path d="M 34 8 Q 40 12 34 16" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

export const Ngam: React.FC<EpisodeProps> = (props) => {
  const ep = props.episode;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const mc = memeCam(ep, t);

  const beat = [...ep.beats].reverse().find((b) => b.t <= t + 1e-6) ?? ep.beats[0];
  const level = waterLevel(t);

  // trời ngoài cửa sổ
  const sky = colorAt(
    [[0, "#CDEBF7"], [3.7, "#CDEBF7"], [4.1, "#2A3262"], [5.6, "#2A3262"], [6.0, "#FFD7A0"], [7.6, "#FFD7A0"], [8.0, "#CDEBF7"]],
    t,
  );
  const nightK = interp([[3.7, 0], [4.1, 1], [5.6, 1], [6.0, 0]], t);
  const mornK = interp([[5.8, 0], [6.2, 1], [7.6, 1], [8.0, 0]], t);
  const sunX = 360 - 230 * mornK;
  const sunY = 700 + 140 * mornK;
  const dayAmbient = interp([[3.7, 0], [4.1, 0.38], [5.6, 0.38], [6.0, 0], [100, 0]], t);

  // nước
  const waterCol = colorAt([[0, "#A9DDF2"], [T_NIGHT, "#A9DDF2"], [T_MORN, "#B9B58C"], [T_WEEK, "#93A862"], [9.2, "#6D9A4B"]], t);
  const mossK = prog(t, T_WEEK, 9.5);
  const waterPath = (() => {
    let d = `M ${BX0} ${level}`;
    for (let x = BX0; x <= BX1; x += 35) d += ` L ${x} ${level + 4 * Math.sin(x * 0.025 + t * 2)}`;
    return d + ` L ${BX1} ${BY1} L ${BX0} ${BY1} Z`;
  })();

  // bát cũ thở/lắc nhẹ
  const squash = 1 + 0.018 * Math.sin(t * 2.0);
  const jiggle = beat.expr === "ngu" ? Math.sin(t * 2.4) * 1.2 : 0;

  // bát mới
  const nt = t - T_NEW;
  const newY = nt < 0 ? -300 : nt < 0.5 ? -300 + 1750 * (nt / 0.5) ** 2 : 1450;
  const newRot = nt < 0 ? 0 : nt < 0.5 ? -20 * (nt / 0.5) : -20 + 20 * prog(t, T_LAND, T_LAND + 0.2);
  const showNew = t >= T_NEW;
  const newBounce = t > T_LAND ? Math.abs(damped(t - T_LAND, 3, 7)) * 14 : 0;

  // giọt nước từ vòi
  const dripPhase = (t % 1.0) / 1.0;
  const dripY = 1010 + 380 * dripPhase * dripPhase;
  const dripOn = t < T_BOOM1 && dripPhase < 0.9;

  // cá và cờ
  const ft = t - T_FISH;
  const fishX = BOWL_X + 235 * Math.sin(ft * 1.5);
  const fishY = 1300 + 26 * Math.sin(ft * 3.1) - 90 * (1 - prog(t, T_FISH, T_FISH + 0.5));
  const fishDir = Math.cos(ft * 1.5) >= 0 ? 1 : -1;
  const flagK = springK(t - (T_FISH + 0.6), 2.4, 7);

  // khung đồng hồ nháy đỏ
  const blink = t >= T_NIGHT && t < T_LAND && Math.floor(t * 2) % 2 === 0;
  const timerPop = t >= T_LAND + 0.1 ? 1 + 0.25 * Math.exp(-(t - T_LAND - 0.1) * 8) * Math.cos((t - T_LAND) * 30) : 1;

  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF4DE" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <clipPath id="ng-cua"><rect x={70} y={620} width={370} height={280} rx={14} /></clipPath>
          <clipPath id="ng-bon"><rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} rx={20} /></clipPath>
        </defs>
        <g transform={`translate(${width / 2 + mc.dx} ${height / 2 + mc.dy}) scale(${mc.z}) translate(${-width / 2} ${-height / 2}) translate(540 1250) scale(1.1) translate(-540 -1250)`}>
          {/* tường + gạch */}
          <rect x={-200} y={-200} width={1480} height={2400} fill="#FFF4DE" />
          <rect x={-200} y={960} width={1480} height={560} fill="#BFE8D6" />
          {Array.from({ length: 6 }).map((_, r) => (
            <g key={r}>
              <line x1={-200} x2={1280} y1={960 + r * 90} y2={960 + r * 90} stroke="#9FD3BE" strokeWidth={6} />
              {Array.from({ length: 13 }).map((_, c) => (
                <line key={c} x1={c * 120 + (r % 2 ? 60 : 0)} x2={c * 120 + (r % 2 ? 60 : 0)} y1={960 + r * 90} y2={1050 + r * 90} stroke="#9FD3BE" strokeWidth={6} />
              ))}
            </g>
          ))}
          <line x1={-200} x2={1280} y1={960} y2={960} stroke={INK} strokeWidth={8} />

          {/* cửa sổ */}
          <g>
            <rect x={70} y={620} width={370} height={280} rx={14} fill={sky} />
            <g clipPath="url(#ng-cua)">
              {(1 - nightK) > 0.05 && (
                <circle cx={sunX} cy={sunY} r={40} fill="#FFE27A" stroke={INK} strokeWidth={6} opacity={1 - nightK} />
              )}
              {nightK > 0.05 && (
                <g opacity={nightK}>
                  <circle cx={340} cy={700} r={36} fill="#FFF3C0" stroke={INK} strokeWidth={6} />
                  <circle cx={354} cy={692} r={30} fill="#2A3262" />
                  {[[140, 690], [220, 740], [290, 660], [180, 820], [380, 800]].map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y + Math.sin(t * 3 + i) * 2} r={4} fill="#FFF" />
                  ))}
                </g>
              )}
            </g>
            <rect x={243} y={620} width={14} height={280} fill="#FFFDF6" stroke={INK} strokeWidth={5} />
            <rect x={70} y={750} width={370} height={14} fill="#FFFDF6" stroke={INK} strokeWidth={5} />
            <rect x={70} y={620} width={370} height={280} rx={14} fill="none" stroke={INK} strokeWidth={8} />
            <rect x={50} y={896} width={410} height={22} rx={9} fill="#FFFDF6" stroke={INK} strokeWidth={8} />
          </g>

          {/* đồng hồ đếm ngược */}
          <g transform={`translate(840 690) scale(${timerPop}) translate(-840 -690)`}>
            <rect x={690} y={630} width={300} height={120} rx={20} fill="#2B2B33" stroke={INK} strokeWidth={8} />
            <rect x={705} y={645} width={270} height={90} rx={12} fill={blink ? "#5A1F1F" : "#1B1B21"} />
            <text x={840} y={716} textAnchor="middle" fontFamily="'Courier New', monospace" fontWeight={900} fontSize={84}
              fill={t >= T_NIGHT && t < T_LAND + 0.1 ? "#FF5A4A" : "#7CFFB2"}>{timerText(t)}</text>
          </g>

          {/* vòi nước */}
          <g>
            <rect x={760} y={820} width={44} height={170} rx={12} fill="#C9CED6" stroke={INK} strokeWidth={8} />
            <path d="M 782 840 Q 782 790 730 790 L 590 790 Q 540 790 540 840 L 540 970" fill="none" stroke={INK} strokeWidth={50} strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 782 840 Q 782 790 730 790 L 590 790 Q 540 790 540 840 L 540 970" fill="none" stroke="#C9CED6" strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
            <rect x={522} y={966} width={36} height={22} rx={6} fill="#AEB5BF" stroke={INK} strokeWidth={6} />
            {dripOn && <path d={`M 540 ${dripY - 14} q 9 14 0 22 q -9 -8 0 -22 Z`} fill="#8CCBEA" stroke={INK} strokeWidth={3} />}
          </g>

          {/* bồn inox */}
          <rect x={150} y={1000} width={780} height={500} rx={36} fill="#C9CED6" stroke={INK} strokeWidth={8} />
          <rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} rx={20} fill="#EEF1F5" stroke={INK} strokeWidth={8} />

          <g clipPath="url(#ng-bon)">
            {/* tảo mọc dưới đáy */}
            {mossK > 0 && [230, 290, 760, 820, 860, 620].map((x, i) => {
              const h = (60 + 70 * hash(i + 3)) * mossK;
              const sway = Math.sin(t * 1.5 + i) * 8;
              return <path key={i} d={`M ${x} 1452 Q ${x + sway} ${1452 - h * 0.5} ${x + sway * 1.5} ${1452 - h}`} fill="none" stroke="#3E7A2E" strokeWidth={13} strokeLinecap="round" />;
            })}

            {/* bát cũ */}
            <g transform={`translate(${BOWL_X} 1450) scale(1 ${squash}) rotate(${jiggle}) translate(${-BOWL_X} -1450)`}>
              <Bowl />
            </g>

            {/* bát mới rơi vào */}
            {showNew && (
              <g transform={`translate(790 ${newY - newBounce}) rotate(${newRot}) scale(0.62) translate(-540 -1450)`}>
                <Bowl dirty={1.3} />
              </g>
            )}

            {/* nước */}
            <path d={waterPath} fill={waterCol} opacity={0.58} />
            <path d={`M ${BX0} ${level} ${Array.from({ length: 21 }).map((_, i) => `L ${BX0 + i * 35} ${level + 4 * Math.sin((BX0 + i * 35) * 0.025 + t * 2)}`).join(" ")}`} fill="none" stroke="#FFFFFF" strokeWidth={5} opacity={0.6} />

            {/* bọt nổi lên từ đáy (sau khi ngập) */}
            {t > T_BOOM1 + 0.4 && Array.from({ length: 9 }).map((_, i) => {
              const sp = 30 + hash(i) * 40;
              const span = BY1 - level - 12;
              const y = BY1 - 10 - ((t * sp + hash(i + 9) * 400) % span);
              const x = 240 + hash(i + 20) * 600 + Math.sin(t * 2 + i) * 6;
              return <circle key={i} cx={x} cy={y} r={5 + hash(i + 40) * 8} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.8} />;
            })}

            {/* rêu + bèo trên mặt nước */}
            {mossK > 0 && Array.from({ length: 12 }).map((_, i) => (
              <ellipse key={i} cx={BX0 + 20 + i * 56 + hash(i) * 18} cy={level + 3} rx={26 * mossK} ry={7 * mossK} fill="#5E9A3C" />
            ))}
            {mossK > 0 && Array.from({ length: 8 }).map((_, i) => (
              <circle key={i} cx={BX0 + 50 + i * 85 + hash(i + 5) * 20} cy={level - 4 + Math.sin(t * 2 + i) * 2} r={12 * mossK} fill="#8FD14F" stroke={INK} strokeWidth={4} />
            ))}

            {/* cờ cắm trên mép bát */}
            {t >= T_FISH + 0.6 && (
              <g transform={`translate(690 1250) scale(1 ${Math.min(1.05, flagK)}) translate(-690 -1250)`}>
                <line x1={690} y1={1250} x2={690} y2={1085} stroke={INK} strokeWidth={9} strokeLinecap="round" />
                <path d={`M 690 1090 L 760 1112 L 690 1136 Z`} fill="#E2492F" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
              </g>
            )}

            {/* cá vàng */}
            {t >= T_FISH && <Fish x={fishX} y={fishY} dir={fishDir} t={t} />}
          </g>

          {/* mặt Bát Bẩn vẽ trên nước để luôn đọc được */}
          <g transform={`translate(${BOWL_X} 1450) scale(1 ${squash}) rotate(${jiggle}) translate(${-BOWL_X} -1450)`}>
            <Face expr={beat.expr} fx={540} fy={1350} t={t} />
          </g>

          {/* giọt bắn khi bát mới rơi */}
          {t > T_LAND && t < T_LAND + 0.7 && Array.from({ length: 7 }).map((_, i) => {
            const tau = t - T_LAND;
            const vx = (hash(i + 1) - 0.5) * 420;
            const vy = -360 - hash(i + 2) * 240;
            const x = 790 + vx * tau;
            const y = level + vy * tau + 1100 * tau * tau;
            return <circle key={i} cx={x} cy={y} r={9 - tau * 6} fill="#9BD6F0" stroke={INK} strokeWidth={3} />;
          })}

          {/* tủ dưới bồn */}
          <rect x={-200} y={1500} width={1480} height={500} fill="#D9A066" />
          <line x1={-200} x2={1280} y1={1500} y2={1500} stroke={INK} strokeWidth={8} />
          <rect x={150} y={1500} width={780} height={420} fill="#E8B77F" stroke={INK} strokeWidth={8} />
          <line x1={540} x2={540} y1={1500} y2={1920} stroke={INK} strokeWidth={8} />
          <rect x={500} y={1560} width={14} height={90} rx={6} fill="#C9CED6" stroke={INK} strokeWidth={5} />
          <rect x={566} y={1560} width={14} height={90} rx={6} fill="#C9CED6" stroke={INK} strokeWidth={5} />

          {/* đêm: phủ tối nhẹ toàn cảnh */}
          <rect x={-200} y={-200} width={1480} height={2400} fill="#1B2050" opacity={dayAmbient} />
        </g>
      </svg>
      <MemeOverlay ep={ep} t={t} />
      <Caption ep={ep} t={t} />
      <AmThanh {...props} />
    </AbsoluteFill>
  );
};
