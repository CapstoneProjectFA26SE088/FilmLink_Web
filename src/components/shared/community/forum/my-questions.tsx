"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessagesSquare } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { buttonVariants } from "@/components/ui/button";
import { forumApi, forumErrorMessage, forumQueryKeys } from "@/lib/forum-api";
import { CommunityTabs } from "../community-tabs";
import { ForumPagination } from "./forum-pagination";
import { ReelSkeleton } from "./reel-skeleton";
import { RemoveButton } from "./remove-button";
import { ThreadRow } from "./thread-row";
import styles from "./forum.module.css";

/** Câu hỏi của người đang đăng nhập, gồm cả câu đang bị ẩn. */
export function MyQuestions() {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(0);
	const [notice, setNotice] = useState<string>();
	const query = useQuery({
		queryKey: [...forumQueryKeys.mine, page],
		queryFn: () => forumApi.myThreads(page),
		placeholderData: keepPreviousData,
	});
	const threads = query.data?.content ?? [];

	function removed(title: string) {
		setNotice(`Đã gỡ “${title}”.`);
		// Gỡ câu cuối cùng của trang thì lùi một trang để không rơi vào trang trống.
		if (threads.length === 1 && page > 0) setPage(page - 1);
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.mine });
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.lists });
	}

	return (
		<section className={styles.page}>
			<CommunityTabs active="forum" signedIn />
			<Link className={styles.back} href="/community/forum">
				<ArrowLeft aria-hidden="true" />
				Mọi câu hỏi
			</Link>
			<header className={styles.header}>
				<div>
					<h1>Câu hỏi của tôi</h1>
					{query.data ? <p>{query.data.totalElements ? `${query.data.totalElements} câu hỏi, mới nhất ở trên.` : "Bạn chưa hỏi câu nào."}</p> : null}
				</div>
				<Link className={styles.ask} href="/community/forum/new">
					Đặt câu hỏi
				</Link>
			</header>
			{notice ? <InlineMessage tone="success" className="mb-4">{notice}</InlineMessage> : null}

			{query.isError && !query.data ? (
				<StatePanel
					variant="error"
					title="Không tải được câu hỏi của bạn"
					description={forumErrorMessage(query.error)}
					onRetry={() => void query.refetch()}
				/>
			) : query.isPending ? (
				<ReelSkeleton rows={3} />
			) : threads.length ? (
				<ul className={styles.reel} data-stale={query.isPlaceholderData || undefined}>
					{threads.map((thread) => (
						<ThreadRow
							key={thread.id}
							thread={thread}
							actions={
								<>
									{thread.locked || thread.status === "HIDDEN" ? null : <Link href={`/community/forum/${thread.id}/edit`}>Sửa</Link>}
									<RemoveButton
										label="Gỡ câu hỏi"
										title="Gỡ câu hỏi này?"
										description="Câu hỏi và mọi câu trả lời sẽ không còn hiển thị. Bạn không tự khôi phục được."
										onRemove={() => forumApi.removeThread(thread.id)}
										onRemoved={() => removed(thread.title)}
									/>
								</>
							}
						/>
					))}
				</ul>
			) : (
				<StatePanel
					variant="empty"
					icon={MessagesSquare}
					title="Chưa có câu hỏi nào"
					description="Đang phân vân chọn phim, máy hay lab? Hỏi người đã chụp trước bạn."
					action={
						<Link className={buttonVariants()} href="/community/forum/new">
							Đặt câu hỏi
						</Link>
					}
				/>
			)}
			{query.data ? <ForumPagination page={page} data={query.data} disabled={query.isPlaceholderData} onChange={setPage} /> : null}
		</section>
	);
}
