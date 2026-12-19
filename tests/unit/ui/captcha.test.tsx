import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("next/script", () => ({ default: (props: { src: string }) => <script data-src={props.src} /> }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("renders nothing while no Turnstile site key is set", async () => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
  const { Captcha } = await import("@/components/auth/captcha");
  const { container } = render(<Captcha resetKey={null} />);
  expect(container).toBeEmptyDOMElement();
});

test("renders the Turnstile widget and script when a site key is set", async () => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key-1");
  const { Captcha } = await import("@/components/auth/captcha");
  const { container } = render(<Captcha resetKey={null} />);
  expect(container.querySelector(".cf-turnstile")?.getAttribute("data-sitekey")).toBe("site-key-1");
  expect(container.querySelector("script")?.getAttribute("data-src")).toBe("https://challenges.cloudflare.com/turnstile/v0/api.js");
});
