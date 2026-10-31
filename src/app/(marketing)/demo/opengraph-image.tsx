import { ogContentType, ogSize, renderOg } from "@/components/marketing/og";

export const alt = "Request a demo · EduFlow";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg("Request a demo", "peach");
}
