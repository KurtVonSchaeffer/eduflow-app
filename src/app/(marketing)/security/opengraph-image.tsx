import { ogContentType, ogSize, renderOg } from "@/components/marketing/og";

export const alt = "Security & POPIA · EduFlow";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg("Security & POPIA", "mint");
}
