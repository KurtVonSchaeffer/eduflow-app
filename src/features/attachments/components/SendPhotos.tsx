"use client";

import { Camera } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, FormError } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { shrinkPhoto, uploadAttachment } from "@/features/attachments/upload";
import { plural } from "@/lib/format";

export type PhotoLearner = { id: string; name: string };

/**
 * Take or choose photos, tick who is in them, send. Each ticked learner's parents get their own
 * copy, so no family sees which other learners it was sent to.
 */
export function SendPhotos({ learners }: { learners: PhotoLearner[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  /** "learner:photo number" already sent, so trying again after a failure doesn't send them twice. */
  const sent = useRef(new Set<string>());
  const only = learners.length === 1 ? learners[0] : null;
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;
    const usable = (await Promise.all(picked.map(shrinkPhoto))).filter((f): f is File => f !== null);
    sent.current = new Set();
    setPhotos(usable);
    setChosen(only ? [only.id] : []);
    setError(usable.length < picked.length ? `${plural(picked.length - usable.length, "file")} could not be read as a photo.` : null);
    setOpen(true);
  }

  async function sendAll(): Promise<string | null> {
    for (const id of chosen) {
      for (const [index, photo] of photos.entries()) {
        const key = `${id}:${index}`;
        if (sent.current.has(key)) continue;
        const result = await uploadAttachment({ kind: "learner", id }, photo, 0);
        if (typeof result === "string") return `Not sent to ${learners.find((l) => l.id === id)?.name}'s parents: ${result}`;
        sent.current.add(key);
      }
    }
    return null;
  }

  async function onSend() {
    setSending(true);
    const problem = await sendAll().catch(() => "Something went wrong. Please try again.");
    setSending(false);
    setError(problem);
    router.refresh();
    if (problem) return;
    setOpen(false);
    toast({ title: `${plural(photos.length, "photo")} sent.` });
  }

  return (
    <>
      <input ref={input} type="file" accept="image/*" multiple hidden data-testid="photo-input" onChange={onPick} />
      <Dialog
        open={open}
        // The button opens the camera or photo library; the dialog opens once there are photos.
        onOpenChange={(next) => (next ? input.current?.click() : !sending && setOpen(false))}
        trigger={
          <Button type="button" variant="soft">
            <Camera aria-hidden className="size-4" />
            Send photos
          </Button>
        }
        title={only ? `Send to ${only.name}'s parents` : "Who is in the photo?"}
        description="Parents see it straight away, without a review."
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink">{plural(photos.length, "photo")} ready</p>
          {!only && (
            <fieldset className="max-h-[45dvh] overflow-y-auto" disabled={sending}>
              <legend className="sr-only">Learners in the photo</legend>
              {learners.map((l) => (
                <Checkbox
                  key={l.id}
                  label={l.name}
                  checked={chosen.includes(l.id)}
                  onChange={(e) => setChosen(e.target.checked ? [...chosen, l.id] : chosen.filter((id) => id !== l.id))}
                />
              ))}
            </fieldset>
          )}
          <FormError message={error ?? undefined} />
          <Button type="button" loading={sending} disabled={photos.length === 0 || chosen.length === 0} onClick={onSend}>
            {only || chosen.length === 0 ? "Send" : `Send to the parents of ${plural(chosen.length, "learner")}`}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
