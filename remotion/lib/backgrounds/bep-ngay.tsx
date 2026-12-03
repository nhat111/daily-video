// Bối cảnh bep-ngay: tường kem, gạch ốp mint, mặt bếp gỗ, cửa sổ nắng phía sau, bếp từ mép trái.
// Vẽ trong toạ độ thế giới của khung dọc 1080x1920, kéo rộng sang hai bên (x -900..1980) để khung ngang dùng được.
// Mặt bếp: mặt trên y 1190..1320 (đồ vật đứng ở y = GROUND = 1250), mặt trước tủ từ 1320 xuống.
import React from "react";

export const GROUND = 1250;
const INK = "#1E1A18";
const X0 = -900;
const X1 = 1980;
const W = X1 - X0;

export const BepNgay: React.FC = () => {
  const tiles: React.ReactNode[] = [];
  // đường ron gạch: ô 120x90, so le từng hàng
  for (let r = 0; r < 5; r++) {
    const y = 770 + r * 90;
    tiles.push(<line key={`h${r}`} x1={X0} x2={X1} y1={y} y2={y} stroke="#9FD3BE" strokeWidth={6} />);
    for (let c = -8; c < 18; c++) {
      const x = c * 120 + (r % 2 ? 60 : 0);
      tiles.push(<line key={`v${r}-${c}`} x1={x} x2={x} y1={y} y2={y + 90} stroke="#9FD3BE" strokeWidth={6} />);
    }
  }
  return (
    <g>
      {/* tường kem */}
      <rect x={X0} y={-200} width={W} height={2400} fill="#FFF4DE" />
      {/* cửa sổ: trời xanh nhạt, khung trắng kem, viền đen */}
      <g>
        <rect x={250} y={330} width={580} height={400} rx={18} fill="#CDEBF7" stroke={INK} strokeWidth={8} />
        <circle cx={700} cy={430} r={60} fill="#FFE7A0" />
        <path d="M 290 690 Q 360 640 430 680 Q 500 630 580 690 Z" fill="#E9F6FB" />
        <rect x={530} y={330} width={20} height={400} fill="#FFFDF6" stroke={INK} strokeWidth={6} />
        <rect x={250} y={520} width={580} height={20} fill="#FFFDF6" stroke={INK} strokeWidth={6} />
        <rect x={250} y={330} width={580} height={400} rx={18} fill="none" stroke={INK} strokeWidth={8} />
        {/* bậu cửa */}
        <rect x={226} y={722} width={628} height={26} rx={10} fill="#FFFDF6" stroke={INK} strokeWidth={8} />
      </g>
      {/* gạch ốp mint */}
      <rect x={X0} y={770} width={W} height={430} fill="#BFE8D6" />
      {tiles}
      <line x1={X0} x2={X1} y1={770} y2={770} stroke={INK} strokeWidth={8} />
      {/* vệt nắng từ cửa sổ hắt xuống mặt bếp (một lớp mờ, không gradient) */}
      <path d="M 260 748 L 830 748 L 1080 1250 L 420 1250 Z" fill="#FFFBEA" opacity={0.35} />
      {/* bếp từ ở mép trái (chỉ là tấm kính đen) */}
      <rect x={-500} y={1172} width={640} height={36} rx={10} fill="#2C2C33" stroke={INK} strokeWidth={8} />
      <ellipse cx={20} cy={1190} rx={70} ry={8} fill="none" stroke="#55555F" strokeWidth={4} />
      {/* mặt bếp gỗ */}
      <rect x={X0} y={1200} width={W} height={120} fill="#D9A066" />
      <path d={`M ${X0} 1236 L ${X1} 1236 M ${X0} 1282 L ${X1} 1282`} stroke="#C98E55" strokeWidth={5} />
      <line x1={X0} x2={X1} y1={1200} y2={1200} stroke={INK} strokeWidth={8} />
      {/* cạnh trước mặt bếp */}
      <rect x={X0} y={1316} width={W} height={34} fill="#C4864F" stroke={INK} strokeWidth={8} />
      {/* cánh tủ bên dưới */}
      <rect x={X0} y={1350} width={W} height={900} fill="#E6B47E" />
      {[-700, -200, 40, 560, 1080, 1600].map((x, i) => (
        <g key={i}>
          <rect x={x + 30} y={1390} width={460} height={560} rx={16} fill="#EDC08E" stroke={INK} strokeWidth={8} />
          <rect x={x + (i % 2 ? 60 : 410)} y={1450} width={20} height={90} rx={10} fill="#C4864F" stroke={INK} strokeWidth={6} />
        </g>
      ))}
    </g>
  );
};
