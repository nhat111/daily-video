// Vết nứt hoạt hình: 3 nhánh zigzag toả từ gốc (0, 0) vào trong thân (về phía trái).
// doDai 0..1: độ dài đã lan. Nét 10px (dày hơn viền 8px để đọc được ở khung rộng).
import React from "react";

// Nhánh đi lên đỉnh, ngắn sang trái, xuống dọc lưng: tránh đè lên mắt khi Pip quay mặt sang phải nhìn bát
const NHANH: [number, number][][] = [
  [[6, 0], [-12, -12], [-4, -28], [-24, -40], [-18, -58]],
  [[6, 0], [-14, 6], [-24, -6], [-44, 2]],
  [[6, 0], [-6, 16], [6, 32], [-8, 46], [0, 64]],
];

const cat = (pts: [number, number][], k: number) => {
  // Lấy phần đầu đường gấp khúc theo tỉ lệ độ dài k
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  let left = total * k;
  const out: [number, number][] = [pts[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left >= seg[i]) {
      out.push(pts[i + 1]);
      left -= seg[i];
    } else {
      const f = left / seg[i];
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
      break;
    }
  }
  return out;
};

export const VetNut: React.FC<{ doDai: number }> = ({ doDai }) => (
  <g fill="none" stroke="#1E1A18" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round">
    {NHANH.map((n, i) => {
      // các nhánh lan lệch nhau một chút cho có nhịp
      const k = Math.max(0, Math.min(1, doDai * 1.25 - i * 0.12));
      if (k <= 0) return null;
      const p = cat(n, k);
      return <path key={i} d={"M " + p.map((q) => q.join(" ")).join(" L ")} />;
    })}
  </g>
);
