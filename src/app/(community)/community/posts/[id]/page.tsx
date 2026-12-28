import { notFound } from "next/navigation";
import { FeedPostDetail } from "@/components/shared/community/feed-post-detail";
import { hasSession } from "@/lib/server/auth-bff";

export const metadata = { title: "Bài đăng | FPT-Film" };

export default async function FeedPostPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const postId = Number(id);
	if (!Number.isInteger(postId) || postId <= 0) notFound();
	return <FeedPostDetail key={postId} postId={postId} signedIn={await hasSession()} />;
}
