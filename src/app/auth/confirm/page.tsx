import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { verifyEmailLink } from "@/features/auth/actions";
import { safeNext } from "@/features/auth/schemas";

const HEADINGS: Record<string, string> = {
  invite: "Accept your invitation",
  recovery: "Reset your password",
  signup: "Confirm your email",
};

/**
 * Email links land here instead of verifying on GET: mail scanners (e.g. Outlook Safe Links) open
 * links before people do, which would use up the one-time token. Verification runs on the button press.
 */
export default async function ConfirmEmailLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const { token_hash: tokenHash, type, next } = await searchParams;
  const valid = !!tokenHash && !!type && type in HEADINGS;
  return (
    <AuthShell
      title={valid ? HEADINGS[type!] : "This link is incomplete"}
      subtitle={valid ? "Press continue to finish." : "Please open the latest email from EduFlow and use its button."}
      tone="peach"
      illustration={valid ? "check" : "bell"}
    >
      {valid && (
        <form action={verifyEmailLink}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="next" value={safeNext(next) ?? "/"} />
          <Button type="submit" fullWidth size="lg">
            Continue
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
