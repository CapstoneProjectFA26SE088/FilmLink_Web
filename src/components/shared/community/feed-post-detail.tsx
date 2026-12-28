"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { feedApi, feedErrorMessage, feedQueryKeys, isFeedPostMissing } from "@/lib/feed-api";
import { CommunityTabs } from "./community-tabs";
import { FeedPostCard } from "./feed-post-card";
import styles from "./feed-post-detail.module.css";

/** Backend links comment notifications to `/community/posts/{id}#comments`. */
const COMMENTS_ID = "comments";

/** One post on its own page, opened from a notification or a shared link. Comments are open from the start. */
export function FeedPostDetail({ postId, signedIn }: { postId: number; signedIn: boolean }) {
	const feedHref = signedIn ? "/community" : "/?section=community";
	const query = useQuery({
		queryKey: feedQueryKeys.post(postId),
		queryFn: () => feedApi.post(postId, !signedIn),
		// Opened to see what just happened, so never start from the like count of an earlier visit.
		gcTime: 0,
		retry: (count, error) => !isFeedPostMissing(error) && count < 2,
	});
	const missing = isFeedPostMissing(query.error);
	const ready = Boolean(query.data) && !missing;

	useEffect(() => {
		// The browser looks for the anchor before the post has loaded, so jump once it is there.
		if (ready && window.location.hash === `#${COMMENTS_ID}`) document.getElementById(COMMENTS_ID)?.scrollIntoView();
	}, [ready]);

	return (
		<section className={styles.page}>
			<CommunityTabs active="feed" signedIn={signedIn} />
			<Link className={styles.back} href={feedHref}>
				<ArrowLeft aria-hidden="true" />
				Bảng tin
			</Link>
			<h1 className="sr-only">Bài đăng</h1>
			{missing ? (
				<StatePanel
					variant="empty"
					title="Bài này không còn hiển thị"
					description="Bài đã bị gỡ hoặc đang bị ẩn."
					action={<Link className={buttonVariants()} href={feedHref}>Xem bài khác</Link>}
				/>
			) : query.data ? (
				<FeedPostCard post={query.data} signedIn={signedIn} openCommentsId={COMMENTS_ID} />
			) : query.isError ? (
				<StatePanel variant="error" title="Không tải được bài đăng" description={feedErrorMessage(query.error)} onRetry={() => void query.refetch()} />
			) : (
				<StatePanel variant="loading" rows={4} label="Đang tải bài đăng…" />
			)}
		</section>
	);
}
