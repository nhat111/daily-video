// Bối cảnh theo tên (trường "bg" của tập)
import React from "react";
import { BepNgay } from "./bep-ngay";

export const BACKGROUNDS: Record<string, React.FC> = {
  "bep-ngay": BepNgay,
};
export { GROUND } from "./bep-ngay";
