// Ảnh tĩnh các khoảnh khắc chính của một tập để duyệt nhanh (không render mp4).
// Dùng:  node stills.mjs <id> [<id> ...] [--ngang] [--t 1.2,3.4]
//   --ngang     chụp bản ngang 1920x1080 (mặc định: dọc 1080x1920)
//   --t a,b,c   thêm thời điểm (giây)
// Biến môi trường: SCALE (mặc định 0.5), BROWSER (đường dẫn Chrome/Chromium nếu Remotion không tự tải được)
// Kết quả: stills/<id>/t<giây>-<nhãn>.png  +  stills/<id>-tong.png (ghép lưới để xem một lần)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { loadInputProps } from "./remotion/lib/inputs.mjs";

const argv = process.argv.slice(2);
const ngang = argv.includes("--ngang");
const ti = argv.indexOf("--t");
const extraT = ti >= 0 ? argv[ti + 1].split(",").map(Number) : [];
const ids = argv.filter((a, i) => !a.startsWith("--") && !(ti >= 0 && i === ti + 1));
if (!ids.length) {
  console.error("Dùng: node stills.mjs <id> [--ngang] [--t 1.2,3.4]");
  process.exit(1);
}
const browserExecutable = process.env.BROWSER || undefined;
const scale = process.env.SCALE ? Number(process.env.SCALE) : 0.5;
const FPS = 30;

// Các thời điểm then chốt suy từ kịch bản
function keyTimes(ep) {
  const pts = [[0, "khung-dau"]];
  const end = ep.duration_s - 0.05;
  ep.beats.forEach((b, i) => {
    const p = b.params ?? {};
    const n = String(i + 1).padStart(2, "0");
    pts.push([b.t + b.dur / 2, `giua-beat${n}`]);
    if (p.t_cham !== undefined) {
      pts.push([p.t_cham, `cham-${p.cham}`]);
      if (p.cham === "khe") pts.push([p.t_cham + 0.2, "sau-tink"]);
    }
    if (p.t_de_bang !== undefined) pts.push([p.t_de_bang + 0.2, "dan-bang"]);
    if (p.khe_ho_px !== undefined) pts.push([b.t + 0.1, "khe"]);
    const prev = ep.beats[i - 1];
    if (prev?.params?.cham === "cac") pts.push([b.t + 0.2, "bang-bay"]);
  });
  pts.push([end, "khung-cuoi"]);
  for (const t of extraT) pts.push([t, "them"]);
  // gộp các điểm trùng frame
  const seen = new Map();
  for (const [t, name] of pts) {
    const f = Math.min(Math.round(t * FPS), Math.round(ep.duration_s * FPS) - 1);
    if (!seen.has(f)) seen.set(f, name);
  }
  return [...seen.entries()].sort((a, b) => a[0] - b[0]);
}

const serveUrl = await bundle({ entryPoint: path.resolve("remotion/index.ts"), publicDir: path.resolve("public") });

for (const id of ids) {
  let inputProps;
  try {
    inputProps = loadInputProps(id);
  } catch (e) {
    console.error(`BỎ QUA ${id}: ${e.message}`);
    continue;
  }
  const compId = ngang ? "EpisodeNgang" : "Episode";
  const composition = await selectComposition({ serveUrl, id: compId, inputProps, browserExecutable });
  const name = ngang ? `${id}-ngang` : id;
  const dir = path.join("stills", name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [frame, label] of keyTimes(inputProps.episode)) {
    const sec = (frame / FPS).toFixed(2).padStart(5, "0");
    const output = path.join(dir, `t${sec}-${label}.png`);
    await renderStill({ composition, serveUrl, frame, output, inputProps, scale, browserExecutable });
    files.push(output);
  }
  // ghép lưới (cần ffmpeg; không có thì bỏ qua)
  try {
    const cols = 6;
    const rows = Math.ceil(files.length / cols);
    const list = path.join(dir, "_ds.txt");
    fs.writeFileSync(list, files.map((f) => `file '${path.resolve(f).replace(/\\/g, "/")}'`).join("\n"));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
      "-vf", `scale=iw/2:ih/2,tile=${cols}x${rows}:padding=6:color=white`, "-frames:v", "1", path.join("stills", `${name}-tong.png`)]);
    fs.rmSync(list);
  } catch {}
  console.log(`${name}: ${files.length} ảnh -> ${dir}${path.sep}`);
}
