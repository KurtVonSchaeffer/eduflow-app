import { Checkbox } from "@/components/ui/field";

/** The tick box on every form that links a parent to a child. */
export function AcceptPrivacy({ error }: { error?: string }) {
  return (
    <div>
      <Checkbox
        name="acceptPrivacy"
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "accept-privacy-error" : undefined}
        label={
          <>
            I am this child&apos;s parent or guardian, and I have read and accept the{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">privacy policy</a>.
          </>
        }
      />
      {error && <p id="accept-privacy-error" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
