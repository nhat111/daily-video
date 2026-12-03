// Dựng một tập từ episodes/<id>.json: đặt beat lên timeline, vẽ bối cảnh, đạo cụ, nhân vật, hiệu ứng, âm thanh.
// Dùng cho cả khung dọc 1080x1920 (Shorts) và khung ngang 1920x1080 (cùng cảnh, khung nhìn khác).
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { EpisodeProps } from "./lib/types";
import { BACKGROUNDS } from "./lib/backgrounds";
import { Pip } from "./lib/characters/pip";
import { BatInox, BangCaNhan } from "./lib/props";
import { BuiNang, SongKeng } from "./lib/fx";
import {
  bandAt,
  beatIndexAt,
  bowlAt,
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
import { prog, rotPt } from "./lib/math";
import { clipsFromBeats, clipsFromCues } from "./lib/sfx";

// Khung nhìn gốc: dọc thì đúng toạ độ kịch bản; ngang thì phóng 1.3 quanh vùng mặt bếp
const baseView = (w: number, h: number) =>
  h >= w ? { s: w / 1080, c: [540, 960] as [number, number] } : { s: (h / 1080) * 1.3, c: [560, 1110] as [number, number] };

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

export const Episode: React.FC<EpisodeProps> = (props) => {
  const { episode: ep } = props;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const beat = ep.beats[beatIndexAt(ep, t)];
  const allProps = new Set(ep.beats.flatMap((b) => b.props));

  // camera
  const base = baseView(width, height);
  const cam = cameraAt(ep, t);
  const zoom = base.s * cam.zoom;
  const [cx, cy] = cam.zoom !== 1 ? [cam.cx, cam.cy] : base.c;
  const camT = `translate(${width / 2 + cam.dx} ${height / 2 + cam.dy}) scale(${zoom}) translate(${-cx} ${-cy})`;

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
                <BatInox shine={shineAt(ep, t)} sparkle={sparkleAt(ep, t)} />
              </g>
            </g>
          )}

          {/* băng nằm trên mặt bếp (sau Pip) */}
          {band.mode === "nam" && (
            <g transform={`translate(${band.x} ${band.y}) scale(1 0.45)`}>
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
      <AmThanh {...props} />
    </AbsoluteFill>
  );
};
