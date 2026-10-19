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
    <main className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-8 space-y-6 text-center">
        <h1 className="font-headline text-2xl font-extrabold text-on-surface tracking-tight">
          {valid ? HEADINGS[type!] : "This link is incomplete"}
        </h1>
        {valid ? (
          <form action={verifyEmailLink} className="space-y-4">
            <input type="hidden" name="token_hash" value={tokenHash} />
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="next" value={safeNext(next) ?? "/"} />
            <button
              type="submit"
              className="w-full bg-gradient-to-br from-black to-[#131b2e] text-white font-headline font-bold py-4 rounded-xl"
            >
              Continue
            </button>
          </form>
        ) : (
          <p className="text-sm text-on-surface-variant">Please open the latest email from EduFlow and use its button.</p>
        )}
      </div>
    </main>
  );
}
