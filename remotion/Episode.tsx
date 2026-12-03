// Dựng một tập từ episodes/<id>.json: đặt beat lên timeline, vẽ bối cảnh, đạo cụ, nhân vật, hiệu ứng, âm thanh.
// Dùng cho cả khung dọc 1080x1920 (Shorts) và khung ngang 1920x1080 (cùng cảnh, khung nhìn khác).
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { EpisodeProps } from "./lib/types";
import { BACKGROUNDS } from "./lib/backgrounds";
import { Pip } from "./lib/characters/pip";
import { BatInox, BangCaNhan } from "./lib/props";
import { BuiNang, SongKeng, rungCamera, zoomPunch } from "./lib/fx";
import {
  bandAt,
  beatIndexAt,
  bowlAt,
  CAM_RONG,
  cameraAt,
  charStateAt,
  crackAt,
  hits,
  shineAt,
  sparkleAt,
  worldPeriod,
  worldTime,
} from "./lib/director";
import { BAT_X, BAT_Y, GROUND, gapPoint } from "./lib/stage";
import { prog, rotPt, springK } from "./lib/math";
import { clipsFromBeats, clipsFromCues } from "./lib/sfx";

// Khung dọc: zoom của camera áp thẳng lên toạ độ kịch bản (1080 rộng).
// Khung ngang: khung rộng thấy cả cửa sổ (tỉ lệ 1.0, tâm dời phải), khung cận giữ tỉ lệ cận/rộng như bản dọc.
const NGANG_RONG = { s: 1.0, c: [660, 868] as [number, number] };
const view = (w: number, h: number, cam: ReturnType<typeof cameraAt>) => {
  if (h >= w) return { s: (w / 1080) * cam.zoom, c: [cam.cx, cam.cy] as [number, number] };
  const k = h / 1080;
  if (!cam.can) return { s: k * NGANG_RONG.s, c: NGANG_RONG.c };
  return { s: k * NGANG_RONG.s * (cam.zoom / CAM_RONG.zoom), c: [cam.cx, cam.cy] as [number, number] };
};

const AmThanh: React.FC<EpisodeProps> = ({ episode, sfx, cues, gains }) => {
  const clips = cues && cues.length ? clipsFromCues(cues) : clipsFromBeats(episode);
  return (
    <>
      {clips
        .filter((c) => sfx.includes(c.name))
        .map((c, i) => {
          const g = gains?.[c.name] ?? 1;
          return (
            <Sequence key={i} from={c.from} durationInFrames={c.dur} layout="none">
              <Audio
                src={staticFile(`sfx/${c.name}.wav`)}
                loop={c.loop}
                trimBefore={c.trimBefore}
                volume={(f) => (c.fadeIn ? g * Math.min(1, f / c.fadeIn) : g)}
              />
            </Sequence>
          );
        })}
    </>
  );
};

// Chữ meme tiếng Anh: dải y 260–560 (dưới vùng an toàn trên), trắng viền đen dày, pop-in nhẹ.
// Bản ngang đặt ở dải trên cùng, nhỏ hơn.
const Caption: React.FC<{ ep: EpisodeProps["episode"]; t: number }> = ({ ep, t }) => {
  const { width, height } = useVideoConfig();
  const caps: { t: number; dur: number; text: string }[] = ep.captions ?? [];
  const c = caps.find((x) => t >= x.t && t < x.t + x.dur);
  if (!c) return null;
  const portrait = height >= width;
  const k = Math.min(1, (t - c.t) / 0.15);
  const out = Math.min(1, (c.t + c.dur - t) / 0.12);
  const pop = 0.9 + 0.1 * Math.min(1, k * 1.4);
  const size = portrait ? 76 : 64;
  return (
    <div
      style={{
        position: "absolute",
        left: portrait ? 60 : 160,
        right: portrait ? 60 : 160,
        top: portrait ? 260 : 40,
        height: portrait ? 300 : 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        opacity: Math.min(k, out),
        transform: `scale(${pop})`,
        fontFamily: "Impact, 'Arial Black', 'Liberation Sans', sans-serif",
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1.1,
        color: "#fff",
        WebkitTextStroke: `${Math.round(size * 0.16)}px #000`,
        paintOrder: "stroke fill",
        strokeLinejoin: "round",
        textTransform: "uppercase",
      } as React.CSSProperties}
    >
      {c.text}
    </div>
  );
};


// Hiệu ứng meme theo thời gian (episode.memes): flash trắng, rung, zoom punch, chữ dập (stamp).
type Meme = { t: number; type: "flash" | "shake" | "zoom" | "stamp"; dur?: number; amp?: number; z?: number; text?: string; y?: number; rot?: number; color?: string };

const memeCam = (ep: EpisodeProps["episode"], t: number) => {
  const ms: Meme[] = ep.memes ?? [];
  let dx = 0, dy = 0, z = 1;
  for (const m of ms) {
    const tau = t - m.t;
    if (m.type === "shake") { const [a, b] = rungCamera(tau, m.amp ?? 16, m.dur ?? 0.4); dx += a; dy += b; }
    if (m.type === "zoom") z *= zoomPunch(tau, m.z ?? 1.2, m.dur ?? 0.4);
  }
  return { dx, dy, z };
};

const MemeOverlay: React.FC<{ ep: EpisodeProps["episode"]; t: number }> = ({ ep, t }) => {
  const { width, height } = useVideoConfig();
  const portrait = height >= width;
  const ms: Meme[] = ep.memes ?? [];
  return (
    <>
      {ms.map((m, i) => {
        const tau = t - m.t;
        if (m.type === "flash") {
          const d = m.dur ?? 0.18;
          if (tau < 0 || tau > d) return null;
          return <AbsoluteFill key={i} style={{ background: m.color ?? "#fff", opacity: (1 - tau / d) * 0.85 }} />;
        }
        if (m.type === "stamp") {
          const d = m.dur ?? 1.0;
          if (tau < 0 || tau > d) return null;
          const k = springK(tau, 2.6, 9);
          const scale = 2.4 - 1.4 * Math.min(1, k);
          const out = Math.min(1, (d - tau) / 0.1);
          const size = portrait ? 120 : 90;
          return (
            <div key={i} style={{
              position: "absolute", left: 40, right: 40, top: m.y ?? (portrait ? 640 : 300), textAlign: "center",
              transform: `rotate(${m.rot ?? -7}deg) scale(${scale})`, opacity: Math.min(1, tau / 0.04) * out,
              fontFamily: "Impact, 'Arial Black', 'Liberation Sans', sans-serif", fontWeight: 900, fontSize: size,
              lineHeight: 1, color: m.color ?? "#FFE23A", WebkitTextStroke: `${Math.round(size * 0.14)}px #000`,
              paintOrder: "stroke fill", strokeLinejoin: "round", textTransform: "uppercase",
            } as React.CSSProperties}>{m.text}</div>
          );
        }
        return null;
      })}
    </>
  );
};

export const Episode: React.FC<EpisodeProps> = (props) => {
  const { episode: ep } = props;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const beat = ep.beats[beatIndexAt(ep, t)];
  const allProps = new Set(ep.beats.flatMap((b) => b.props));

  // camera
  const cam = cameraAt(ep, t);
  const v = view(width, height, cam);
  const mc = memeCam(ep, t);
  const zoom = v.s * mc.z;
  const [cx, cy] = v.c;
  const camT = `translate(${width / 2 + cam.dx + mc.dx} ${height / 2 + cam.dy + mc.dy}) scale(${zoom}) translate(${-cx} ${-cy})`;

  const Bg = BACKGROUNDS[ep.bg] ?? BACKGROUNDS["bep-ngay"];
  const hs = hits(ep);
  const w = worldTime(ep, t);
  const period = worldPeriod(ep);
  const bowl = bowlAt(ep, t);
  const band = bandAt(ep, t);
  const pip = ep.cast.includes("pip") ? charStateAt(ep, "pip", t) : null;

  // hạt bụi lọt qua khe (beat có khe_ho_px)
  let khe: { x: number; y: number; k: number } | null = null;
  if (pip && beat.params?.khe_ho_px !== undefined && beat.fx.includes("bui-nang")) {
    const g = gapPoint(pip.x, pip.rot);
    khe = { x: g[0], y: g[1], k: prog(t, beat.t, beat.t + beat.dur) };
  }

  // tâm thân Pip (cho bóng đổ)
  const pipCenter = pip ? (() => {
    const [ox, oy] = rotPt(0, -130, pip.rot);
    return [pip.x + ox, pip.y + oy];
  })() : null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#FFF4DE" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <g transform={camT}>
          <Bg />
          <SongKeng hits={hs} t={t} />
          <BuiNang w={w} period={period} hits={hs} t={t} />

          {/* bát inox + bóng */}
          {allProps.has("bat-inox") && (
            <g>
              <ellipse cx={BAT_X} cy={BAT_Y + 2} rx={150 - bowl.hop} ry={16} fill="#00000022" />
              <g transform={`translate(${BAT_X} ${BAT_Y - bowl.hop}) rotate(${bowl.rot})`}>
                <BatInox shine={shineAt(ep, t)} sparkle={sparkleAt(ep, t).k} sparkleLeft={sparkleAt(ep, t).left} />
              </g>
            </g>
          )}

          {/* băng nằm trên mặt bếp (sau Pip) */}
          {band.mode === "nam" && (
            <g transform={`translate(${band.x} ${band.y}) rotate(-7) scale(1 0.62)`}>
              <BangCaNhan />
            </g>
          )}

          {/* Pip */}
          {pip && pipCenter && (
            <g>
              <ellipse
                cx={pipCenter[0]}
                cy={GROUND + 2}
                rx={Math.max(40, 92 - (GROUND - pip.y) * 0.25)}
                ry={13}
                fill="#00000022"
              />
              <g
                transform={
                  pip.gsx !== undefined
                    ? `translate(${pip.gpx} ${GROUND}) scale(${pip.gsx} ${pip.gsy}) translate(${-(pip.gpx ?? 0)} ${-GROUND})`
                    : undefined
                }
              >
                <g transform={`translate(${pip.x} ${pip.y}) rotate(${pip.rot})`}>
                  <Pip
                    face={pip.face}
                    squash={pip.squash}
                    stretchX={pip.stretchX}
                    skew={pip.skew}
                    legs={pip.legs}
                    legPhase={pip.legPhase}
                    sweat={pip.sweat}
                    rung={pip.rung}
                    band={allProps.has("bang-ca-nhan") && band.mode === "dinh"}
                    crack={crackAt(ep, t)}
                  />
                </g>
              </g>
            </g>
          )}

          {/* băng đang bay (trước Pip) */}
          {band.mode === "bay" && (
            <g transform={`translate(${band.x} ${band.y}) rotate(${band.rot}) scale(1 ${1 - 0.55 * band.flat})`}>
              <BangCaNhan />
            </g>
          )}

          {khe && <BuiNang w={0} period={1} hits={[]} t={t} khe={khe} />}
        </g>
      </svg>
      <MemeOverlay ep={ep} t={t} />
      <Caption ep={ep} t={t} />
      <AmThanh {...props} />
    </AbsoluteFill>
  );
};
