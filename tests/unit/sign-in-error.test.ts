import { describe, expect, it } from "vitest";
import { signInErrorMessage } from "@/features/auth/schemas";

describe("signInErrorMessage", () => {
  it("blames the email or password only when the credentials are wrong", () => {
    expect(signInErrorMessage({ code: "invalid_credentials" })).toBe("Incorrect email or password.");
  });

  it("does not blame the password when the sign-in service is down or busy", () => {
    for (const error of [{ code: undefined }, { code: "unexpected_failure" }, { code: "over_request_rate_limit" }]) {
      expect(signInErrorMessage(error), String(error.code)).toBe("We couldn't sign you in right now. Please try again in a few minutes.");
    }
  });
});
