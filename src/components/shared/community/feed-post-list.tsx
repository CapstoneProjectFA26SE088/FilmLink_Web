"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { feedApi, feedErrorMessage, feedQueryKeys } from "@/lib/feed-api";
import { FeedPostCard } from "./feed-post-card";

/** Paged posts for one source: the signed-in user's own posts, or a lab's public posts. */
export function FeedPostList({
	source,
	signedIn,
	emptyText,
}: {
	source: { kind: "mine" } | { kind: "lab"; labId: number };
	signedIn: boolean;
	emptyText: string;
}) {
	const [page, setPage] = useState(0);
	const key = source.kind === "mine" ? feedQueryKeys.mine : feedQueryKeys.lab(source.labId);
	const query = useQuery({
		queryKey: [...key, page],
		queryFn: () => (source.kind === "mine" ? feedApi.myPosts(page) : feedApi.labPosts(source.labId, page)),
		placeholderData: keepPreviousData,
	});

	if (query.isError) {
		return <StatePanel variant="error" title="Không tải được bài đăng" description={feedErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
	}
	if (!query.data) return <StatePanel variant="loading" rows={2} label="Đang tải bài đăng…" />;
	if (query.data.content.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

	return (
		<div className="grid gap-3">
			{query.data.content.map((post) => <FeedPostCard key={post.id} post={post} signedIn={signedIn} />)}
			{page > 0 || query.data.hasNext ? (
				<div className="flex justify-end gap-2">
					<Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
					<Button size="sm" variant="outline" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
				</div>
			) : null}
		</div>
	);
}
