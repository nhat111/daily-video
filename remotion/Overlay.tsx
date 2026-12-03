// Phần dùng chung cho mọi tập: âm thanh, chữ meme (caption) và hiệu ứng meme (flash, rung, zoom, chữ dập).
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import type { EpisodeProps } from "./lib/types";
import { rungCamera, zoomPunch } from "./lib/fx";
import { springK } from "./lib/math";
import { clipsFromBeats, clipsFromCues } from "./lib/sfx";

export const AmThanh: React.FC<EpisodeProps> = ({ episode, sfx, cues, gains }) => {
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
export const Caption: React.FC<{ ep: EpisodeProps["episode"]; t: number }> = ({ ep, t }) => {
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

export const memeCam = (ep: EpisodeProps["episode"], t: number) => {
  const ms: Meme[] = ep.memes ?? [];
  let dx = 0, dy = 0, z = 1;
  for (const m of ms) {
    const tau = t - m.t;
    if (m.type === "shake") { const [a, b] = rungCamera(tau, m.amp ?? 16, m.dur ?? 0.4); dx += a; dy += b; }
    if (m.type === "zoom") z *= zoomPunch(tau, m.z ?? 1.2, m.dur ?? 0.4);
  }
  return { dx, dy, z };
};

export const MemeOverlay: React.FC<{ ep: EpisodeProps["episode"]; t: number }> = ({ ep, t }) => {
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

