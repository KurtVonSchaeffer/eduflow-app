"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: { reset: (container: HTMLElement) => void };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Cloudflare Turnstile. It adds a one-use `cf-turnstile-response` token to the enclosing form,
 * which Supabase Auth verifies once CAPTCHA is switched on there. Renders nothing without a site key.
 * Pass the form's action state as `resetKey` so a fresh token is issued after every submission.
 */
export function Captcha({ resetKey }: { resetKey: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) window.turnstile?.reset(ref.current);
  }, [resetKey]);
  if (!SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      <div ref={ref} className="cf-turnstile" data-sitekey={SITE_KEY} />
    </>
  );
}
