"use client";

import { startTransition, useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { savePaymentDetails } from "@/features/fees/actions";
import { PAYMENT_DETAILS_MAX } from "@/features/fees/schemas";

export function PaymentDetailsForm({ details }: { details: string | null }) {
  const [state, formAction, pending] = useActionState(savePaymentDetails, null);
  useEffect(() => {
    if (state?.ok) toast({ title: "Payment details saved." });
  }, [state]);
  return (
    <Card title="How parents pay">
      <form
        data-testid="payment-details-form"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <Field
          label="Payment details"
          hint="Shown to parents with their fees, for example the school's bank account and what to use as a reference. Every change is recorded in the audit log."
          error={state && !state.ok ? state.error : undefined}
        >
          <Textarea name="paymentDetails" rows={4} maxLength={PAYMENT_DETAILS_MAX} defaultValue={details ?? ""} />
        </Field>
        <Button type="submit" variant="soft" loading={pending} className="self-start">Save</Button>
      </form>
    </Card>
  );
}
