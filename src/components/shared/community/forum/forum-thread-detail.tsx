"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Lock, Pencil, Trash2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { formatDate, formatRelative } from "@/lib/format";
import { forumApi, forumErrorMessage, forumQueryKeys, isForumThreadMissing, type ForumThread } from "@/lib/forum-api";
import { forumTips, forumTopicLabel, parseForumTopic } from "@/lib/forum-rules";
import { CommunityTabs } from "../community-tabs";
import { ForumAskLink, ForumMembersOnly } from "./ask-link";
import { FilmRoll } from "./film-roll";
import { ForumAuthorName, ForumAvatar } from "./forum-author";
import { RemoveButton } from "./remove-button";
import { ThreadAnswers } from "./thread-answers";
import forum from "./forum.module.css";
import styles from "./thread-detail.module.css";

const RELATED_SIZE = 5;

export function ForumThreadDetail({ threadId, signedIn }: { threadId: number; signedIn: boolean }) {
	const query = useQuery({
		queryKey: forumQueryKeys.thread(threadId, !signedIn),
		queryFn: () => forumApi.thread(threadId, !signedIn),
		retry: (count, error) => !isForumThreadMissing(error) && count < 2,
	});

	return (
		<section className={forum.page}>
			<CommunityTabs active="forum" signedIn={signedIn} />
			<Link className={forum.back} href="/community/forum">
				<ArrowLeft aria-hidden="true" />
				Mọi câu hỏi
			</Link>
			{query.data ? (
				<div className={styles.layout}>
					<div className={styles.main}>
						<Question thread={query.data} />
						<ThreadAnswers thread={query.data} signedIn={signedIn} />
					</div>
					<Side thread={query.data} signedIn={signedIn} />
				</div>
			) : !query.isError ? (
				<StatePanel variant="loading" rows={4} label="Đang tải câu hỏi…" />
			) : isForumThreadMissing(query.error) ? (
				<StatePanel
					variant="empty"
					title="Câu hỏi này không còn hiển thị"
					description="Người hỏi đã gỡ, hoặc kiểm duyệt viên đã ẩn."
					action={
						<Link className={buttonVariants()} href="/community/forum">
							Xem câu hỏi khác
						</Link>
					}
				/>
			) : (
				<StatePanel
					variant="error"
					title="Không tải được câu hỏi"
					description={forumErrorMessage(query.error)}
					onRetry={() => void query.refetch()}
				/>
			)}
		</section>
	);
}

function Question({ thread }: { thread: ForumThread }) {
	const router = useRouter();
	const queryClient = useQueryClient();

	function removed() {
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.lists });
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.mine });
		router.replace("/community/forum/mine");
	}

	return (
		<article className={styles.card}>
			<div className={styles.question}>
				<div className={styles.head}>
					<div className={styles.asker}>
						<span className={styles.face}>
							<ForumAvatar author={thread.author} />
						</span>
						<div>
							<div className={styles.name}>
								<ForumAuthorName author={thread.author} />
							</div>
							<time dateTime={thread.createdAt} title={formatDate(thread.createdAt)}>
								Hỏi {formatRelative(thread.createdAt)}
							</time>
						</div>
					</div>
					<Link className={styles.topic} href={`/community/forum?topic=${thread.topic}`}>
						<FilmRoll topic={thread.topic} />
						{forumTopicLabel(thread.topic)}
					</Link>
				</div>
				<h1>{thread.title}</h1>
				<div className={styles.content}>{thread.content}</div>
				{thread.locked ? (
					<p className={styles.notice}>
						<Lock aria-hidden="true" />
						Kiểm duyệt viên đã khóa câu hỏi này. Bạn vẫn đọc được, nhưng không ai trả lời thêm được.
					</p>
				) : null}
			</div>
			{thread.deletable ? (
				<div className={styles.tools}>
					{thread.editable ? (
						<Link href={`/community/forum/${thread.id}/edit`}>
							<Pencil aria-hidden="true" />
							Sửa câu hỏi
						</Link>
					) : null}
					<RemoveButton
						label="Gỡ câu hỏi"
						icon={<Trash2 aria-hidden="true" />}
						title="Gỡ câu hỏi này?"
						description="Câu hỏi và mọi câu trả lời sẽ không còn hiển thị. Bạn không tự khôi phục được."
						onRemove={() => forumApi.removeThread(thread.id)}
						onRemoved={removed}
					/>
				</div>
			) : null}
		</article>
	);
}

/** Cột bên: người hỏi đang chờ thì được gợi ý bổ sung; kèm câu hỏi cùng chủ đề. Tải gợi ý lỗi thì bỏ qua. */
function Side({ thread, signedIn }: { thread: ForumThread; signedIn: boolean }) {
	const topic = parseForumTopic(thread.topic);
	// Lấy dư một để bỏ chính câu đang xem.
	const filter = { topic, size: RELATED_SIZE + 1 };
	const query = useQuery({
		queryKey: forumQueryKeys.list(filter, !signedIn),
		queryFn: () => forumApi.threads(filter, !signedIn),
		enabled: Boolean(topic),
		staleTime: 60_000,
	});
	const related = query.data?.content.filter((item) => item.id !== thread.id).slice(0, RELATED_SIZE) ?? [];
	const topicName = forumTopicLabel(thread.topic).toLocaleLowerCase("vi-VN");
	const waiting = Boolean(thread.editable) && thread.answerCount === 0;

	const askPanel = (
		<section className={styles.panel}>
			<h2>Bạn cũng đang thắc mắc?</h2>
			<p>Hỏi người đã chụp, tráng và scan trước bạn.</p>
			<ForumAskLink signedIn={signedIn} className="" />
		</section>
	);

	return (
		<aside className={styles.side}>
			{waiting ? (
				<section className={styles.panel}>
					<h2>Để sớm có trả lời</h2>
					<p>Câu hỏi về {topicName} nên nói rõ:</p>
					<ul>
						{forumTips(topic).map((tip) => (
							<li key={tip}>{tip}</li>
						))}
					</ul>
					<Link href={`/community/forum/${thread.id}/edit`}>Bổ sung vào câu hỏi</Link>
				</section>
			) : null}
			{related.length ? (
				<section className={styles.related}>
					<h2>Câu hỏi khác về {topicName}</h2>
					<ul>
						{related.map((item) => (
							<li key={item.id}>
								<Link href={`/community/forum/${item.id}`}>{item.title}</Link>
								<span>{item.answerCount ? `${item.answerCount} trả lời` : "Chưa ai trả lời"}</span>
							</li>
						))}
					</ul>
				</section>
			) : waiting || query.isLoading ? null : signedIn ? (
				<ForumMembersOnly>{askPanel}</ForumMembersOnly>
			) : (
				askPanel
			)}
		</aside>
	);
}
