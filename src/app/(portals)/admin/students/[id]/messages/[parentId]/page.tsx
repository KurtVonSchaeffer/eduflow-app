import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Conversation } from "@/features/messages/components/Conversation";
import { getThread, listMessages } from "@/features/messages/queries";

/** Read-only: administrators oversee conversations but don't take part. */
export default async function AdminConversationPage({ params }: { params: Promise<{ id: string; parentId: string }> }) {
  const { id, parentId } = await params;
  const thread = await getThread(id, parentId);
  if (!thread) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={thread.parentName} subtitle={`Messages with ${thread.studentName}'s class teachers.`} backHref={`/admin/students/${id}`} />
      <Conversation messages={await listMessages(id, parentId)} side="school" />
    </div>
  );
}
