"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { removeSubscription, saveSubscription } from "@/features/push/actions";
import { useT } from "@/lib/i18n/client";

type State = "checking" | "unsupported" | "off" | "on";

/** Settings card that turns notifications on or off for this phone or computer. Show it only when pushEnv() is set. */
export function PhoneNotifications() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  return publicKey ? <DeviceSwitch publicKey={publicKey} /> : null;
}

function DeviceSwitch({ publicKey }: { publicKey: string }) {
  const t = useT();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return setState("unsupported");
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const subscription = await registration.pushManager.getSubscription();
      // Saved again in case someone else used this device without signing out.
      setState(subscription && (await saveSubscription(subscription.toJSON())).ok ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    if ((await Notification.requestPermission()) !== "granted") {
      return toast({ title: t("Notifications are blocked. Allow them for EduFlow in your browser's settings."), tone: "danger" });
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
    const result = await saveSubscription(subscription.toJSON());
    if (!result.ok) {
      await subscription.unsubscribe();
      return toast({ title: t.message(result.error), tone: "danger" });
    }
    setState("on");
  }

  async function turnOff() {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      await removeSubscription(subscription.endpoint);
    }
    setState("off");
  }

  async function toggle() {
    setBusy(true);
    try {
      await (state === "on" ? turnOff() : turnOn());
    } catch {
      toast({ title: t("That didn't work. Please try again."), tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t("Notifications on this device")}>
      <div className="flex flex-col gap-4" data-testid="phone-notifications">
        {state === "unsupported" ? (
          <p className="text-sm text-ink-muted">
            {t("On an iPhone or iPad, first tap Share, then Add to Home Screen. Open EduFlow from there and come back to this page. Other browsers may not support notifications.")}
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-muted">
              {state === "on"
                ? t("On. You get a notification here whenever we email you. Signing out turns it off.")
                : t("Get a notification here whenever we email you. It can show your child's or a learner's first name on your lock screen.")}
            </p>
            <Button type="button" variant={state === "on" ? "soft" : undefined} loading={busy} disabled={state === "checking"} onClick={toggle} className="self-start">
              {state === "on" ? t("Turn off") : t("Turn on")}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
