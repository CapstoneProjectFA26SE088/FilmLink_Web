import { notFound } from "next/navigation";
import { ForumThreadDetail } from "@/components/shared/community/forum/forum-thread-detail";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Câu hỏi | FPT-Film" };

export default async function ForumThreadPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const threadId = Number(id);
	if (!Number.isInteger(threadId) || threadId <= 0) notFound();
	return <ForumThreadDetail key={threadId} threadId={threadId} signedIn={await hasSession()} />;
}
