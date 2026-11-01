/**
 * Design tokens — the source of truth for the contrast test.
 * Mirrored in src/app/globals.css (`:root` and `@theme inline`); keep both in sync.
 */
export type Tone = "mint" | "rose" | "peach" | "lavender" | "sky";

export const tones: Tone[] = ["mint", "rose", "peach", "lavender", "sky"];

export const colors = {
  canvas: "#F6F7F9",
  surface: "#FFFFFF",
  surfaceMuted: "#EEF0F3",
  ink: "#0E1116",
  inkMuted: "#5B6270",
  line: "#E3E6EB",
  danger: "#C42B2B",
  dangerSoft: "#FDECEC",
  success: "#1F7A4D",
  successSoft: "#E7F6EE",
} as const;

export const gradients: Record<Tone, { from: string; to: string; ink: string }> = {
  mint: { from: "#C8F3DC", to: "#8BE4B6", ink: "#11633C" },
  rose: { from: "#FFD6E5", to: "#FFA3C4", ink: "#9E1449" },
  peach: { from: "#FFE2CB", to: "#FFB47F", ink: "#853709" },
  lavender: { from: "#E3DBFF", to: "#BBA8FF", ink: "#4527B0" },
  sky: { from: "#D4EDFF", to: "#8FCDFF", ink: "#13568F" },
};

type Pair = { fg: string; bg: string; min: number; label: string };

export const textPairs: Pair[] = [
  ...(["canvas", "surface", "surfaceMuted"] as const).flatMap((bg) => [
    { fg: colors.ink, bg: colors[bg], min: 4.5, label: `ink on ${bg}` },
    { fg: colors.inkMuted, bg: colors[bg], min: 4.5, label: `inkMuted on ${bg}` },
  ]),
  ...tones.flatMap((t) => [
    { fg: colors.ink, bg: gradients[t].from, min: 4.5, label: `ink on ${t} from` },
    { fg: colors.ink, bg: gradients[t].to, min: 4.5, label: `ink on ${t} to` },
    // Accent ink is used for icons and chip text on the light stop.
    { fg: gradients[t].ink, bg: gradients[t].from, min: 4.5, label: `${t} ink on ${t} from` },
  ]),
  { fg: colors.danger, bg: colors.dangerSoft, min: 4.5, label: "danger on dangerSoft" },
  { fg: colors.success, bg: colors.successSoft, min: 4.5, label: "success on successSoft" },
  { fg: colors.surface, bg: colors.ink, min: 4.5, label: "white on ink" },
];
