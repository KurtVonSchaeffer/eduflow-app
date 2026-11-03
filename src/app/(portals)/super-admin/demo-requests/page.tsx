import { PageHeader } from "@/components/ui/page-header";
import { DemoRequestTable } from "@/features/demo-requests/components/DemoRequestTable";
import { listDemoRequests } from "@/features/demo-requests/queries";
import { formatDateTime } from "@/lib/format";

export default async function DemoRequestsPage() {
  const requests = await listDemoRequests();
  const whenById = Object.fromEntries(requests.map((r) => [r.id, formatDateTime(r.created_at)]));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Demo requests" subtitle="From the request-a-demo form on the product site, newest first." />
      <DemoRequestTable requests={requests} whenById={whenById} />
    </div>
  );
}
