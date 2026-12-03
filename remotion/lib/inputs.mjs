// Dùng chung cho stills.mjs / render.mjs: đọc kịch bản + danh sách sfx + cue + âm lượng thành inputProps.
import fs from "node:fs";
import path from "node:path";

export function loadInputProps(id) {
  const ef = path.join("episodes", `${id}.json`);
  if (!fs.existsSync(ef)) throw new Error(`Không thấy ${ef}`);
  const episode = JSON.parse(fs.readFileSync(ef, "utf8"));
  const dir = path.join("public", "sfx");
  const sfx = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith(".wav")).map((f) => f.slice(0, -4))
    : [];
  const cf = path.join(dir, `cues-${id}.json`);
  const cues = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, "utf8")).cues ?? null : null;
  const vf = path.join(dir, "volumes.json");
  const gains = {};
  if (fs.existsSync(vf)) {
    const v = JSON.parse(fs.readFileSync(vf, "utf8")).sfx ?? {};
    for (const [k, o] of Object.entries(v)) if (typeof o.gain === "number") gains[k] = o.gain;
  }
  if (!sfx.length) console.warn("Chưa có public/sfx/*.wav -> không có âm thanh (chạy: python make_sfx.py)");
  else if (!cues) console.warn(`Không có public/sfx/cues-${id}.json -> đặt âm theo trường sfx của beat`);
  return { episode, sfx, cues, gains };
}
