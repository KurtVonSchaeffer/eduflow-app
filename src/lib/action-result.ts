import type { ZodError } from "zod";

export type FieldErrors = Record<string, string[]>;
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export type ActionFailure = { ok: false; error: string; fieldErrors?: FieldErrors };

export const SESSION_EXPIRED = "Your session has expired. Please sign in again.";

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: string, fieldErrors?: FieldErrors): ActionFailure {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}

export function isActionFailure(x: unknown): x is ActionFailure {
  return typeof x === "object" && x !== null && (x as { ok?: unknown }).ok === false;
}

export function fromZodError(err: ZodError): ActionFailure {
  const fieldErrors: FieldErrors = {};
  for (const issue of err.issues) {
    const key = issue.path.map(String).join(".");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fail("Please check the highlighted fields.", fieldErrors);
}

export function fromDbError(err: { code?: string; message: string }): ActionFailure {
  switch (err.code) {
    case "23505":
      return fail("That already exists.");
    case "42501":
      return fail("You do not have permission to do that.");
    case "P0001":
      return fail(err.message);
    default:
      console.error(err);
      return fail("Something went wrong. Please try again.");
  }
}
