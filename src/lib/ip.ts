import "server-only";
import { createHash } from "node:crypto";

/** IPv6 clients are grouped by /64 (one customer's range); IPv4 addresses are used as-is. */
function rateLimitKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** Hash of the client IP (peppered) for link-code rate limiting; raw IPs are never stored. */
export function hashIp(headers: Headers): string {
  const pepper = process.env.LINK_CODE_PEPPER;
  if (!pepper) throw new Error("Invalid environment: LINK_CODE_PEPPER");
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
  return createHash("sha256").update(rateLimitKey(ip) + pepper).digest("hex");
}

/** Rate-limit key for signed-in parents adding a child: per account, so shared IPs don't lock families out. */
export function hashParent(parentId: string): string {
  const pepper = process.env.LINK_CODE_PEPPER;
  if (!pepper) throw new Error("Invalid environment: LINK_CODE_PEPPER");
  return createHash("sha256").update(`parent:${parentId}${pepper}`).digest("hex");
}

/** Rate-limit key for an email address (sign-in, password reset); raw emails are never stored. */
export function hashEmail(email: string): string {
  const pepper = process.env.LINK_CODE_PEPPER;
  if (!pepper) throw new Error("Invalid environment: LINK_CODE_PEPPER");
  return createHash("sha256").update(`email:${email.trim().toLowerCase()}${pepper}`).digest("hex");
}
