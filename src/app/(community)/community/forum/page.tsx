import { Suspense } from "react";
import { ForumThreads } from "@/components/shared/community/forum/forum-threads";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Diễn đàn | FPT-Film" };

export default async function ForumPage() {
	return (
		<Suspense fallback={null}>
			<ForumThreads signedIn={await hasSession()} />
		</Suspense>
	);
}
