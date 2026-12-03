import React from "react";
import { Composition } from "remotion";
import { Episode } from "./Episode";
import type { EpisodeData, EpisodeProps } from "./lib/types";
import s001 from "../episodes/s001.json";

// Props mặc định để mở Remotion Studio xem ngay tập s001 (stills.mjs/render.mjs truyền tập khác qua inputProps)
const defaultProps: EpisodeProps = { episode: s001 as unknown as EpisodeData, sfx: [], cues: null };

const meta = ({ props }: { props: EpisodeProps }) => ({
  durationInFrames: Math.max(1, Math.round(props.episode.duration_s * 30)),
});

export const Root: React.FC = () => (
  <>
    {/* Shorts dọc 1080x1920 */}
    <Composition
      id="Episode"
      component={Episode}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={315}
      defaultProps={defaultProps}
      calculateMetadata={meta}
    />
    {/* Khung ngang 1920x1080 (tập dài / bản ngang) */}
    <Composition
      id="EpisodeNgang"
      component={Episode}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={315}
      defaultProps={defaultProps}
      calculateMetadata={meta}
    />
  </>
);
