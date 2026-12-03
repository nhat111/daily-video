// Bố cục sân khấu dùng chung giữa hành động và hiệu ứng: vị trí bát, điểm chạm gáy–mép bát, lăn trên mặt bếp.
import { BAND_LOCAL, EGG_CENTER, EGG_POINTS, GAY, GAY_NORMAL } from "./characters/pip";
import { BANG_H, BANG_W } from "./props/bang-ca-nhan";
import { BAT_H, BAT_RX, BAT_RY } from "./props/bat-inox";
import { GROUND } from "./backgrounds/bep-ngay";
import { rotPt } from "./math";

export { GROUND };

// Bát đặt ở x = 760 (kịch bản ghi ~700): Pip cao 260 đứng ở x 470–500 thì gáy chạm mép trái bát ở góc nghiêng ~7–17 độ.
export const BAT_X = 760;
export const BAT_Y = GROUND;
export const RIM: [number, number] = [BAT_X - BAT_RX, BAT_Y - BAT_H]; // mép trái miệng bát: điểm Pip gõ vào

// Điểm gáy (mép ngoài miếng băng) trong toạ độ thế giới: dùng cho điểm phát sóng, hạt bụi qua khe
const GAY_NGOAI: [number, number] = [GAY[0] + GAY_NORMAL[0] * 22, GAY[1] + GAY_NORMAL[1] * 22];
export const gayWorld = (x: number, rot: number, y = GROUND): [number, number] => {
  const [gx, gy] = rotPt(GAY_NGOAI[0], GAY_NGOAI[1], rot);
  return [x + gx, y + gy];
};

// Đường viền nửa trái của bát (miệng elip + thành bát), đã tính nửa nét viền
const BAT_VIEN: [number, number][] = (() => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 24; // nửa trái elip miệng
    pts.push([BAT_X + (BAT_RX + 4) * Math.cos(a), RIM[1] - (BAT_RY + 4) * Math.sin(a)]);
  }
  for (let i = 0; i <= 20; i++) {
    // thành bát: bezier (-160,-170) (-160,-60) (-112,-12) (-82,-12)
    const k = i / 20;
    const u = 1 - k;
    const bx = u * u * u * -BAT_RX + 3 * u * u * k * -BAT_RX + 3 * u * k * k * -112 + k * k * k * -82;
    const by = u * u * u * -BAT_H + 3 * u * u * k * -60 + 3 * u * k * k * -12 + k * k * k * -12;
    pts.push([BAT_X + bx - 4, BAT_Y + by]);
  }
  return pts;
})();

// Khoảng hở (px) giữa miếng băng ở gáy và bát khi chân Pip ở x, nghiêng rot. Âm = lấn vào bát.
// Băng là hình con nhộng: hai đầu tròn bán kính BANG_H/2 + nửa viền.
const nearest = (x: number, rot: number) => {
  const r = BANG_H / 2 + 4;
  const half = BANG_W / 2 - BANG_H / 2;
  let best = Infinity;
  let mid: [number, number] = [RIM[0], RIM[1]];
  for (const sgn of [-1, 0, 1]) {
    const [lx, ly] = rotPt(sgn * half, 0, BAND_LOCAL.rot);
    const [wx, wy] = rotPt(BAND_LOCAL.x + lx, BAND_LOCAL.y + ly, rot);
    const cx = x + wx;
    const cy = GROUND + wy;
    for (const [px, py] of BAT_VIEN) {
      const d = Math.hypot(px - cx, py - cy);
      if (d - r < best) {
        best = d - r;
        // điểm giữa khe: giữa mép băng và mép bát
        const k = (r + (d - r) / 2) / d;
        mid = [cx + (px - cx) * k, cy + (py - cy) * k];
      }
    }
  }
  return { gap: best, mid };
};
export const gapToBowl = (x: number, rot: number): number => nearest(x, rot).gap;
// Tâm khe hở giữa băng và bát (hạt bụi lọt qua đây)
export const gapPoint = (x: number, rot: number): [number, number] => nearest(x, rot).mid;

// Góc nghiêng để băng ở gáy chạm bát (gap = khe hở px). Chia đôi: khe hở giảm dần khi ngả về phía bát.
export const contactRot = (x: number, gap = 0): number => {
  const target = gap > 0 ? gap : -3; // chạm: lấn nhẹ 3px cho cảm giác "đập"
  let a = -40;
  let b = 60;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (gapToBowl(x, m) > target) a = m;
    else b = m;
  }
  return (a + b) / 2;
};

// Khi lăn quanh tâm thân: khoảng cách từ tâm xuống điểm thấp nhất của vỏ trứng ở góc xoay phi
export const supportDist = (phi: number): number => {
  let m = 0;
  for (const [px, py] of EGG_POINTS) {
    const [, ry] = rotPt(px - EGG_CENTER[0], py - EGG_CENTER[1], phi);
    if (ry > m) m = ry;
  }
  return m + 4; // + nửa viền
};

// Góc xoay (lăn sang trái, ngược chiều kim đồng hồ) để gáy chĩa thẳng xuống đất
export const rotGayXuong = (): number => {
  const a = (Math.atan2(GAY[1] - EGG_CENTER[1], GAY[0] - EGG_CENTER[0]) * 180) / Math.PI;
  return 90 - a - 360;
};
