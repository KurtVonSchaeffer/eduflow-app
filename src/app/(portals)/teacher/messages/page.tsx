import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { listThreads } from "@/features/messages/queries";

export default async function TeacherMessagesPage() {
  const threads = (await listThreads()).filter((t) => t.lastAt);
  return (
    <div>
      <PageHeader title="Messages" subtitle="To write to a parent first, open the learner from My classes." />
      {threads.length === 0 ? (
        <EmptyState illustration="chat" title="No messages yet" body="Messages from your learners' parents appear here." />
      ) : (
        <ThreadList
          threads={threads}
          hrefOf={(t) => `/teacher/messages/${t.studentId}/${t.parentId}`}
          nameOf={(t) => `${t.parentName} (${t.studentName})`}
        />
      )}
    </div>
  );
}
