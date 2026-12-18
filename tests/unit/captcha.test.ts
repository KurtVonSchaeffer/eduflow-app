import { describe, expect, it } from "vitest";
import { captchaTokenFrom } from "@/features/auth/schemas";

describe("captchaTokenFrom", () => {
  it("reads the token Turnstile adds to the form", () => {
    const form = new FormData();
    form.set("cf-turnstile-response", "token-123");
    expect(captchaTokenFrom(form)).toBe("token-123");
  });

  it("is undefined when the form has no token (CAPTCHA switched off)", () => {
    expect(captchaTokenFrom(new FormData())).toBeUndefined();
    const empty = new FormData();
    empty.set("cf-turnstile-response", "");
    expect(captchaTokenFrom(empty)).toBeUndefined();
  });
});
