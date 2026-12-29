import { ogContentType, ogSize, renderOg } from "@/components/marketing/og";

export const alt = "EduFlow";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg("Registers, marks, homework and permission slips in one place.", "lavender");
}
