import { ImageResponse } from "next/og";
import { colors, gradients, type Tone } from "@/styles/tokens";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

/** Shared Open Graph card: tone gradient, wordmark, page title. Satori needs inline styles and flex on every parent. */
export function renderOg(title: string, tone: Tone): ImageResponse {
  const g = gradients[tone];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: `linear-gradient(135deg, ${g.from}, ${g.to})`,
          color: colors.ink,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 999, background: colors.ink, display: "flex" }} />
          <div style={{ fontSize: 44, fontWeight: 700 }}>EduFlow</div>
        </div>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.1, maxWidth: 960 }}>{title}</div>
        <div style={{ display: "flex", fontSize: 28, color: g.ink }}>School-to-home communication your staff can trust.</div>
      </div>
    ),
    ogSize,
  );
}
