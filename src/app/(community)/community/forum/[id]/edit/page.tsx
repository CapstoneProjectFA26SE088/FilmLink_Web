import { notFound, redirect } from "next/navigation";
import { ForumEditQuestion } from "@/components/shared/community/forum/question-form";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Sửa câu hỏi | FPT-Film" };

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
	const threadId = Number((await params).id);
	if (!Number.isInteger(threadId) || threadId <= 0) notFound();
	if (!(await hasSession())) redirect("/login");
	return <ForumEditQuestion threadId={threadId} />;
}
