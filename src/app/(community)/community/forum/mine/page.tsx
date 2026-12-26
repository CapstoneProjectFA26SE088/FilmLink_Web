import { redirect } from "next/navigation";
import { MyQuestions } from "@/components/shared/community/forum/my-questions";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Câu hỏi của tôi | FPT-Film" };

export default async function MyQuestionsPage() {
	if (!(await hasSession())) redirect("/login");
	return <MyQuestions />;
}
