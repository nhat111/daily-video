// Hiệu ứng dựng (vẽ bằng code, không ảnh): sóng keng, bụi nắng, rung camera, zoom punch, đường tốc độ,
// hơi nóng, sao xoay, khói. Tất cả là hàm của thời gian, không dùng CSS animation.
import React from "react";
import { hash, lerp, prog } from "./math";
import type { Hit } from "./director";

const INK = "#1E1A18";

// Danh sách tên fx có trong thư viện (trường "fx" của beat)
export const FX_NAMES = [
  "song-keng",
  "rung-thach",
  "bat-rung",
  "bui-nang",
  "lap-lanh-bat",
  "dung-hinh",
  "giot-mo-hoi",
  "rung-camera",
  "zoom-punch",
  "duong-toc-do",
  "hoi-nong",
  "sao-xoay",
  "khoi",
] as const;

// ---------- song-keng: vòng sóng âm lan từ điểm chạm ----------
export const SongKeng: React.FC<{ hits: Hit[]; t: number }> = ({ hits, t }) => (
  <g fill="none">
    {hits.flatMap((h, hi) =>
      Array.from({ length: h.rings }, (_, i) => {
        const age = t - h.t - i * 0.09;
        if (age < 0 || age > h.life) return null;
        const r = 34 + h.speed * age;
        let o: number;
        let w: number;
        if (h.kind === "khe") {
          // sóng tink: giữ dày và rõ ~1s (nối sang khung đầu với độ đục ~70%), rồi tắt trong 0.4s cuối
          const hold = h.life - 0.4;
          o = age < hold ? 1 - 0.3 * (age / hold) : 0.7 * (1 - (age - hold) / 0.4);
          w = Math.max(10, h.width * (1 - 0.45 * (age / hold)));
        } else {
          o = 1 - Math.pow(age / h.life, 2);
          w = h.width * (1 - 0.4 * (age / h.life));
        }
        return (
          <g key={`${hi}-${i}`} opacity={o}>
            <circle cx={h.x} cy={h.y} r={r} stroke={INK} strokeWidth={w + 6} />
            <circle cx={h.x} cy={h.y} r={r} stroke="#FFFFFF" strokeWidth={w} />
          </g>
        );
      })
    )}
  </g>
);

// ---------- bui-nang: hạt bụi trôi trong vệt nắng ----------
// w: thời gian thế giới (đứng hình thì w đứng), period: chu kỳ để khung cuối nối khung đầu
export const BuiNang: React.FC<{
  w: number;
  period: number;
  hits: Hit[];
  t: number;
  khe?: { x: number; y: number; k: number } | null; // hạt bụi lọt qua khe (k 0..1)
}> = ({ w, period, hits, t, khe }) => {
  const N = 26;
  const parts = [];
  for (let i = 0; i < N; i++) {
    const x0 = 280 + hash(i) * 740;
    const y0 = 460 + hash(i + 50) * 760;
    const r = 4.5 + hash(i + 99) * 5;
    const k1 = 1 + Math.floor(hash(i + 7) * 3);
    const k2 = 1 + Math.floor(hash(i + 13) * 2);
    const ph = hash(i + 21) * Math.PI * 2;
    const f = ((w / period) * k2 + hash(i + 33)) % 1;
    let x = x0 + 34 * Math.sin((2 * Math.PI * k1 * w) / period + ph);
    let y = y0 - f * 180;
    // sóng keng mạnh đẩy bụi dạt ra
    for (const h of hits) {
      if (!h.push) continue;
      const age = t - h.t;
      if (age < 0 || age > 2) continue;
      const dx = x - h.x;
      const dy = y - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = 34 + h.speed * Math.min(age, h.life);
      if (reach > d) {
        const amt = 70 * Math.exp(-(reach - d) / 400) * Math.exp(-age * 1.2);
        x += (dx / d) * amt;
        y += (dy / d) * amt;
      }
    }
    const o = Math.sin(Math.PI * f) * 0.9;
    parts.push(<circle key={i} cx={x} cy={y} r={r} fill="#FFFBE6" stroke="#E8C56A" strokeWidth={2} opacity={o} />);
  }
  return (
    <g>
      {parts}
      {khe && (
        <circle
          cx={khe.x + lerp(-4, 4, khe.k)}
          cy={khe.y + lerp(-60, 60, khe.k)}
          r={5}
          fill="#FFFBE6"
          stroke="#C99A2E"
          strokeWidth={3}
        />
      )}
    </g>
  );
};

// ---------- Hiệu ứng chung cho các tập sau ----------

// Rung camera: trả về độ lệch (px) theo thời gian kể từ lúc bắt đầu
export const rungCamera = (tau: number, amp = 14, dur = 0.4): [number, number] => {
  if (tau < 0 || tau > dur) return [0, 0];
  const k = 1 - tau / dur;
  return [Math.sin(tau * 95) * amp * k, Math.cos(tau * 120) * amp * 0.7 * k];
};

// Zoom punch: hệ số phóng (vào nhanh 0.1s, giữ, nhả)
export const zoomPunch = (tau: number, z = 1.2, hold = 0.4) => {
  if (tau < 0) return 1;
  const zin = prog(tau, 0, 0.1);
  const zout = prog(tau, 0.1 + hold, 0.6 + hold);
  return 1 + (z - 1) * zin * (1 - zout * zout);
};

// Đường tốc độ phía sau vật đang chạy (dir = 1 chạy sang phải)
export const DuongTocDo: React.FC<{ x: number; y: number; dir?: number; t: number }> = ({ x, y, dir = 1, t }) => (
  <g stroke={INK} strokeWidth={8} strokeLinecap="round" opacity={0.8}>
    {[0, 1, 2, 3].map((i) => {
      const len = 60 + 40 * hash(i + Math.floor(t * 15));
      const yy = y - 90 + i * 55;
      const x0 = x - dir * (120 + 20 * i);
      return <line key={i} x1={x0} y1={yy} x2={x0 - dir * len} y2={yy} />;
    })}
  </g>
);

// Hơi nóng: ba sợi lượn sóng bốc lên
export const HoiNong: React.FC<{ x: number; y: number; t: number; k?: number }> = ({ x, y, t, k = 1 }) => (
  <g fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" opacity={0.85 * k}>
    {[-1, 0, 1].map((i) => {
      const ph = t * 6 + i * 2;
      const xx = x + i * 50;
      return (
        <path
          key={i}
          d={`M ${xx} ${y} q ${14 * Math.sin(ph)} -30 0 -60 q ${-14 * Math.sin(ph)} -30 0 -60`}
          transform={`translate(0 ${-((t * 60 + i * 20) % 40)})`}
        />
      );
    })}
  </g>
);

// Sao xoay quanh đầu (choáng)
export const SaoXoay: React.FC<{ x: number; y: number; t: number; n?: number }> = ({ x, y, t, n = 3 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const a = t * 5 + (i * 2 * Math.PI) / n;
      const sx = x + Math.cos(a) * 90;
      const sy = y + Math.sin(a) * 26;
      return (
        <path
          key={i}
          transform={`translate(${sx} ${sy}) scale(${0.8 + 0.2 * Math.sin(a)})`}
          d="M 0 -22 L 6 -7 L 22 -7 L 9 3 L 14 19 L 0 9 L -14 19 L -9 3 L -22 -7 L -6 -7 Z"
          fill="#F2C14E"
          stroke={INK}
          strokeWidth={5}
          strokeLinejoin="round"
        />
      );
    })}
  </g>
);

// Khói: các cụm tròn bay lên và tan
export const Khoi: React.FC<{ x: number; y: number; tau: number; n?: number }> = ({ x, y, tau, n = 4 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const a = tau - i * 0.12;
      if (a < 0 || a > 1.2) return null;
      const r = 20 + a * 40;
      return (
        <circle
          key={i}
          cx={x + (i - n / 2) * 18 + a * 20 * (i % 2 ? 1 : -1)}
          cy={y - a * 160}
          r={r}
          fill="#EDEDED"
          stroke={INK}
          strokeWidth={6}
          opacity={1 - a / 1.2}
        />
      );
    })}
  </g>
);
