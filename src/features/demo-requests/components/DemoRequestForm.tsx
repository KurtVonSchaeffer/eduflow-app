"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitDemoRequest } from "@/features/demo-requests/actions";
import { LEARNER_BAND_LABEL, LEARNER_BANDS } from "@/features/demo-requests/schemas";
import { cardClass, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";

export function DemoRequestForm() {
  const [state, formAction, pending] = useActionState(submitDemoRequest, null);

  if (state?.ok) {
    return (
      <div className={`${cardClass} text-center space-y-2`} role="status">
        <span className="material-symbols-outlined text-4xl text-primary">check_circle</span>
        <p className="font-headline text-lg font-bold text-on-surface">Thanks — we&apos;ll be in touch within two working days.</p>
      </div>
    );
  }

  const fieldError = (name: string) => (state && !state.ok ? state.fieldErrors?.[name]?.[0] : undefined);
  const formError = state && !state.ok && !state.fieldErrors ? state.error : null;
  const err = (name: string) => {
    const e = fieldError(name);
    return e ? <p className="mt-1 text-xs font-semibold text-[#93000a]">{e}</p> : null;
  };

  return (
    <form action={formAction} className={`${cardClass} space-y-4`} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="fullName" className={labelClass}>Your name</label>
          <input id="fullName" name="fullName" autoComplete="name" required className={fieldClass} />
          {err("fullName")}
        </div>
        <div>
          <label htmlFor="role" className={labelClass}>Your role</label>
          <input id="role" name="role" required placeholder="Principal, Deputy, Bursar…" className={fieldClass} />
          {err("role")}
        </div>
      </div>
      <div>
        <label htmlFor="schoolName" className={labelClass}>School</label>
        <input id="schoolName" name="schoolName" autoComplete="organization" required className={fieldClass} />
        {err("schoolName")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className={labelClass}>Work email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className={fieldClass} />
          {err("email")}
        </div>
        <div>
          <label htmlFor="phone" className={labelClass}>Phone (optional)</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" className={fieldClass} />
          {err("phone")}
        </div>
      </div>
      <div>
        <label htmlFor="learnerBand" className={labelClass}>Number of learners</label>
        <select id="learnerBand" name="learnerBand" required defaultValue="" className={fieldClass}>
          <option value="" disabled>Choose…</option>
          {LEARNER_BANDS.map((b) => (
            <option key={b} value={b}>{LEARNER_BAND_LABEL[b]}</option>
          ))}
        </select>
        {err("learnerBand")}
      </div>
      <div>
        <label htmlFor="message" className={labelClass}>Anything we should know? (optional)</label>
        <textarea id="message" name="message" rows={4} className={fieldClass} />
        {err("message")}
      </div>

      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm text-on-surface">
          <input type="checkbox" name="consent" className="mt-1" />
          <span>
            I agree that EduFlow may use these details to contact me about a demo, as described in the{" "}
            <Link href="/privacy" className="font-semibold text-primary hover:underline">privacy policy</Link>.
          </span>
        </label>
        {err("consent")}
      </div>

      {formError && <p role="alert" className="text-sm font-semibold text-[#93000a]">{formError}</p>}
      <button type="submit" disabled={pending} className={`${primaryButtonClass} w-full`}>
        {pending ? "Sending…" : "Request a demo"}
      </button>
    </form>
  );
}
