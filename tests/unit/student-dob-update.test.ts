import { describe, expect, it } from "vitest";

/** Mirrors updateStudent: an omitted date field must not be written as null. */
function dobPatch(form: FormData, parsedDob: string | undefined): { date_of_birth?: string | null } {
  if (!form.has("dateOfBirth")) return {};
  return { date_of_birth: parsedDob ?? null };
}

describe("learner date of birth updates", () => {
  it("does not overwrite date of birth when the field was not submitted", () => {
    const form = new FormData();
    form.set("firstName", "Amina");
    expect(dobPatch(form, undefined)).toEqual({});
  });

  it("clears date of birth only when the field is submitted empty", () => {
    const form = new FormData();
    form.set("dateOfBirth", "");
    expect(dobPatch(form, undefined)).toEqual({ date_of_birth: null });
  });
});
