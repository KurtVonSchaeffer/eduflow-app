import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Conversation } from "@/features/messages/components/Conversation";
import { MessageForm } from "@/features/messages/components/MessageForm";
import { getThread, isDirectContactOn, listMessages } from "@/features/messages/queries";

export default async function TeacherConversationPage({ params }: { params: Promise<{ studentId: string; parentId: string }> }) {
  const { studentId, parentId } = await params;
  const thread = await getThread(studentId, parentId); // only learners this teacher teaches
  if (!thread) notFound();
  const [messages, canSend] = await Promise.all([listMessages(studentId, parentId), isDirectContactOn()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={thread.parentName}
        subtitle={`About ${thread.studentName}. The learner's other class teachers and the school office can read this.`}
        backHref="/teacher/messages"
      />
      <Conversation messages={messages} side="school" />
      <MessageForm studentId={studentId} parentId={parentId} unread={thread.unread} lastId={messages.at(-1)?.id} canSend={canSend} />
    </div>
  );
}
