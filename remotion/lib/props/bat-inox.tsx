// Bát inox: gốc (0, 0) là tâm đáy chạm mặt bếp. Miệng bát ở y = -BAT_H, rộng 2*BAT_RX.
import React from "react";

export const BAT_H = 170;
export const BAT_RX = 160;
export const BAT_RY = 30;
const INK = "#1E1A18";

export type BatProps = {
  shine?: number | null; // -1..1 vị trí vệt sáng lướt ngang thân bát (null = không có)
  sparkle?: number; // 0..1 độ lớn tia lóe hình sao
  sparkleLeft?: boolean; // lóe ở mép trên bên trái (khi cắt cận)
};

export const BatInox: React.FC<BatProps> = ({ shine = null, sparkle = 0, sparkleLeft = false }) => {
  const body = `M ${-BAT_RX} ${-BAT_H} C ${-BAT_RX} -60 -112 -12 -82 -12 L 82 -12 C 112 -12 ${BAT_RX} -60 ${BAT_RX} ${-BAT_H} Z`;
  return (
    <g>
      <defs>
        <clipPath id="bat-than">
          <path d={body} />
        </clipPath>
      </defs>
      {/* chân đế */}
      <rect x={-76} y={-18} width={152} height={18} rx={7} fill="#AEB5BF" stroke={INK} strokeWidth={8} />
      {/* thân */}
      <path d={body} fill="#D3D8DF" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <g clipPath="url(#bat-than)">
        {/* mảng tối bên phải + dải phản chiếu cố định bên trái */}
        <path d={`M 70 ${-BAT_H} C 90 -80 70 -20 40 0 L 200 0 L 200 ${-BAT_H} Z`} fill="#AEB5BF" />
        <path d={`M -120 ${-BAT_H + 20} C -122 -100 -96 -50 -70 -30 L -52 -34 C -80 -60 -96 -110 -94 ${-BAT_H + 20} Z`} fill="#FFFFFF" />
        {/* vệt sáng lướt (lap-lanh-bat) */}
        {shine !== null && (
          <path
            d={`M ${shine * 260 - 30} ${-BAT_H - 10} L ${shine * 260 + 10} ${-BAT_H - 10} L ${shine * 260 - 50} 10 L ${shine * 260 - 90} 10 Z`}
            fill="#FFFFFF"
            opacity={0.85}
          />
        )}
      </g>
      {/* miệng bát: lòng bát tối hơn, mép dày */}
      <ellipse cx={0} cy={-BAT_H} rx={BAT_RX} ry={BAT_RY} fill="#8F97A3" stroke={INK} strokeWidth={8} />
      <path d={`M ${-BAT_RX + 26} ${-BAT_H + 4} Q 0 ${-BAT_H + BAT_RY + 4} ${BAT_RX - 26} ${-BAT_H + 4}`} fill="none" stroke="#C2C8D0" strokeWidth={8} strokeLinecap="round" />
      <path d={`M ${-BAT_RX + 40} ${-BAT_H - 14} Q -60 ${-BAT_H - 24} -20 ${-BAT_H - 25}`} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
      {/* tia lóe hình sao 4 cánh ở mép trên phải */}
      {sparkle > 0.01 && (
        <g transform={`translate(${sparkleLeft ? -110 : BAT_RX - 56} ${sparkleLeft ? -BAT_H - 30 : -BAT_H - 6}) scale(${sparkle}) rotate(${sparkle * 25})`}>
          <path d="M 0 -58 Q 8 -8 58 0 Q 8 8 0 58 Q -8 8 -58 0 Q -8 -8 0 -58 Z" fill="#FFFFFF" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
};
