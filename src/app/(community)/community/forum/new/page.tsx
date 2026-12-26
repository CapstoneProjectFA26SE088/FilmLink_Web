import { redirect } from "next/navigation";
import { ForumNewQuestion } from "@/components/shared/community/forum/question-form";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Đặt câu hỏi | FPT-Film" };

export default async function NewQuestionPage() {
	if (!(await hasSession())) redirect("/login");
	return <ForumNewQuestion />;
}
