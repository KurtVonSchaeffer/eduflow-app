import "server-only";
import { createHash } from "node:crypto";

/** Hash of the client IP (peppered) for link-code rate limiting; raw IPs are never stored. */
export function hashIp(headers: Headers): string {
  const pepper = process.env.LINK_CODE_PEPPER;
  if (!pepper) throw new Error("Invalid environment: LINK_CODE_PEPPER");
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
  return createHash("sha256").update(ip + pepper).digest("hex");
}
