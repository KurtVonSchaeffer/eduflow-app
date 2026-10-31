import { DemoRequestTable } from "@/features/demo-requests/components/DemoRequestTable";
import { listDemoRequests } from "@/features/demo-requests/queries";
import { formatDateTime } from "@/lib/format";

export default async function DemoRequestsPage() {
  const requests = await listDemoRequests();
  const whenById = Object.fromEntries(requests.map((r) => [r.id, formatDateTime(r.created_at)]));
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Demo requests</h1>
        <p className="text-sm text-on-surface-variant mt-1">From the request-a-demo form on the product site, newest first.</p>
      </header>
      <DemoRequestTable requests={requests} whenById={whenById} />
    </div>
  );
}
