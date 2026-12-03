// Hàm toán nhỏ dùng chung cho hành động, hiệu ứng (không phụ thuộc React).
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// Tiến độ 0..1 của t trong đoạn [a, b]
export const prog = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeIn = (k: number) => k * k * k;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
// Vượt quá đích rồi về (overshoot), s càng lớn càng vọt
export const easeOutBack = (k: number, s = 1.7) => {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
};
// Lò xo tắt dần: 0 -> 1 có nảy, tính theo giây kể từ lúc bắt đầu
export const springK = (sec: number, freq = 3, damp = 6) =>
  sec <= 0 ? 0 : 1 - Math.exp(-damp * sec) * Math.cos(2 * Math.PI * freq * sec);
// Dao động tắt dần quanh 0 (rung, lắc)
export const damped = (sec: number, freq: number, damp: number) =>
  sec < 0 ? 0 : Math.exp(-damp * sec) * Math.sin(2 * Math.PI * freq * sec);
// Nhiễu giả ngẫu nhiên ổn định theo seed (để mỗi khung giống nhau giữa các lần render)
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;
// Xoay điểm (x, y) quanh gốc theo độ (chiều kim đồng hồ trên màn hình, giống SVG rotate)
export const rotPt = (x: number, y: number, d: number): [number, number] => {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [x * c - y * s, x * s + y * c];
};
// Chuẩn hoá góc về (-180, 180]
export const normDeg = (d: number) => {
  let r = d % 360;
  if (r > 180) r -= 360;
  if (r <= -180) r += 360;
  return r;
};
