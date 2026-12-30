import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { sastToday } from "@/features/attendance/logic";
import type { Tables } from "@/lib/database.types";
import { crmApiKey } from "@/lib/env";
import { isViewOnly } from "./suspension";

/** The only columns the CRM sees: nothing about a school's people. */
export const CRM_COLUMNS = "id, name, slug, read_only_from";

type CrmSchool = {
  id: string;
  name: string;
  slug: string;
  status: "active" | "scheduled" | "suspended";
  readOnlyFrom: string | null;
};

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Whether a request carries the CRM's key. Never when no key is set. */
export function isCrm(request: Request): boolean {
  const key = crmApiKey();
  return key !== null && timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${key}`));
}

export function crmJson(body: object, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function crmUnauthorized(): Response {
  return crmJson({ error: "Unauthorized." }, 401);
}

export function crmDbError(error: unknown): Response {
  console.error("crm: database error", error);
  return crmJson({ error: "Something went wrong. Try again." }, 500);
}

export function toCrmSchool(school: Pick<Tables<"schools">, "id" | "name" | "slug" | "read_only_from">): CrmSchool {
  const { id, name, slug, read_only_from: readOnlyFrom } = school;
  if (readOnlyFrom === null) return { id, name, slug, status: "active", readOnlyFrom };
  return { id, name, slug, status: isViewOnly(readOnlyFrom, sastToday(new Date())) ? "suspended" : "scheduled", readOnlyFrom };
}
