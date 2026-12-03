// Render mp4 một hoặc nhiều tập (chậm; duyệt bằng stills.mjs trước).
// Dùng:  node render.mjs <id> [<id> ...] [--ngang]
//   -> out/<id>.mp4 (dọc 1080x1920)  hoặc  out/<id>-ngang.mp4 (1920x1080)
// Biến môi trường: CONCURRENCY (số luồng), SCALE (0.5/0.75 để xem nhanh), PRESET (mặc định veryfast),
//                  PREVIEW=1 (chỉ 3 giây đầu), BROWSER (đường dẫn Chrome nếu cần)
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { loadInputProps } from "./remotion/lib/inputs.mjs";

const argv = process.argv.slice(2);
const ngang = argv.includes("--ngang");
const ids = argv.filter((a) => !a.startsWith("--"));
if (!ids.length) {
  console.error("Dùng: node render.mjs <id> [<id> ...] [--ngang]");
  process.exit(1);
}
const browserExecutable = process.env.BROWSER || undefined;
const concurrency = process.env.CONCURRENCY ? Number(process.env.CONCURRENCY) : undefined;
const scale = process.env.SCALE ? Number(process.env.SCALE) : 1;
const preset = process.env.PRESET || "veryfast";
const preview = !!process.env.PREVIEW;

const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("remotion/index.ts"), publicDir: path.resolve("public") });
console.log(`Đóng gói xong (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
fs.mkdirSync("out", { recursive: true });

let failed = 0;
for (const id of ids) {
  try {
    const inputProps = loadInputProps(id);
    const composition = await selectComposition({ serveUrl, id: ngang ? "EpisodeNgang" : "Episode", inputProps, browserExecutable });
    const output = path.join("out", `${id}${ngang ? "-ngang" : ""}${preview ? "-preview" : ""}.mp4`);
    let last = -1;
    const t1 = Date.now();
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      x264Preset: preset,
      concurrency,
      scale,
      outputLocation: output,
      inputProps,
      browserExecutable,
      frameRange: preview ? [0, Math.min(89, composition.durationInFrames - 1)] : undefined,
      onProgress: ({ progress }) => {
        const pct = Math.round(progress * 100);
        if (pct !== last) {
          last = pct;
          process.stdout.write(`\r${id}: ${pct}%   `);
        }
      },
    });
    console.log(`\r${id}: xong ${((Date.now() - t1) / 1000).toFixed(0)}s -> ${output}`);
  } catch (e) {
    failed++;
    console.error(`\nLỖI ${id}: ${e && e.message ? e.message.split("\n")[0] : e}`);
  }
}
process.exit(failed ? 2 : 0);
