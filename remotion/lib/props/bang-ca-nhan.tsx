// Băng cá nhân của Pip: màu cam #E8935A, gạc trắng có chấm lỗ ở giữa, viền 8px (bible).
// Vẽ quanh tâm (0, 0), trục dài nằm ngang. Dùng chung cho băng dán ở gáy, băng đang bay, băng nằm trên mặt bếp.
import React from "react";

export const BANG_W = 84;
export const BANG_H = 38;

export const BangCaNhan: React.FC<{ w?: number; h?: number }> = ({ w = BANG_W, h = BANG_H }) => (
  <g>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill="#E8935A" stroke="#1E1A18" strokeWidth={8} />
    <rect x={-w * 0.2} y={-h / 2 + 7} width={w * 0.4} height={h - 14} rx={4} fill="#FFFFFF" stroke="#1E1A18" strokeWidth={4} />
    {[-1, 0, 1].map((i) => (
      <circle key={i} cx={i * w * 0.1} cy={0} r={2.6} fill="#E8935A" />
    ))}
  </g>
);
