import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Conversation } from "@/features/messages/components/Conversation";
import { MessageForm } from "@/features/messages/components/MessageForm";
import { messageOpening } from "@/features/messages/about";
import { getThread, isDirectContactOn, listMessages } from "@/features/messages/queries";
import { requireRole } from "@/lib/auth";

export default async function ParentConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ about?: string | string[] }>;
}) {
  const [{ studentId }, me] = await Promise.all([params, requireRole("parent")]);
  const thread = await getThread(studentId, me.id); // only the parent's own children
  if (!thread) notFound();
  const { about } = await searchParams;
  const [messages, canSend, opening] = await Promise.all([listMessages(studentId, me.id), isDirectContactOn(), messageOpening(about, studentId)]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${thread.studentName}'s teachers`}
        subtitle="All of your child's class teachers and the school office can read this. For anything urgent, phone the school."
        backHref="/parent/messages"
      />
      <Conversation messages={messages} side="parent" />
      <MessageForm studentId={studentId} parentId={me.id} unread={thread.unread} lastId={messages.at(-1)?.id} canSend={canSend} opening={opening} />
    </div>
  );
}
