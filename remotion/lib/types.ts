// Kiểu dữ liệu kịch bản tập (episodes/<id>.json), xem docs/kich-ban.md
export type Beat = {
  t: number;
  dur: number;
  who: string;
  action: string;
  expr: string;
  params?: Record<string, any>;
  pos: [number, number];
  to: [number, number] | null;
  props: string[];
  fx: string[];
  sfx: string[];
  camera: string;
  note?: string;
};

export type EpisodeData = {
  id: string;
  format: "short" | "long" | string;
  duration_s: number;
  loop?: boolean;
  cast: string[];
  bg: string;
  beats: Beat[];
  [k: string]: any;
};

// Một cue âm thanh của phòng âm thanh (public/sfx/cues-<id>.json)
export type SfxCue = {
  sfx: string;
  t: number;
  frame: number;
  until_frame?: number;
  offset?: "t" | number;
  fade_in?: number;
  note?: string;
};

export type EpisodeProps = {
  episode: EpisodeData;
  // Tên các file sfx đang có trong public/sfx (không có đuôi .wav); stills.mjs/render.mjs truyền vào
  sfx: string[];
  // Cue chính xác theo frame của phòng âm thanh (ưu tiên); null thì tự đặt theo trường sfx của beat
  cues?: SfxCue[] | null;
  // Hệ số âm lượng tuyến tính theo tên sfx (public/sfx/volumes.json -> gain)
  gains?: Record<string, number>;
};
