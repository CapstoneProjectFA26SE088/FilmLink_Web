"use client";

import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatRelative } from "@/lib/format";
import {
	forumApi,
	forumErrorMessage,
	forumQueryKeys,
	type ForumAnswer,
	type ForumAnswerPage,
	type ForumThread,
} from "@/lib/forum-api";
import { cn } from "@/lib/utils";
import { AnswerForm } from "./answer-form";
import { ForumMembersOnly } from "./ask-link";
import { GreaseRing } from "./film-roll";
import { ForumAuthorName, ForumAvatar } from "./forum-author";
import { RemoveButton } from "./remove-button";
import forum from "./forum.module.css";
import styles from "./thread-detail.module.css";

type AnswerCache = InfiniteData<ForumAnswerPage, number>;

/** Các câu trả lời và ô viết. Thay đổi được ghi thẳng vào cache nên danh sách không nhảy chỗ khi đang đọc. */
export function ThreadAnswers({ thread, signedIn }: { thread: ForumThread; signedIn: boolean }) {
	const queryClient = useQueryClient();
	const [notice, setNotice] = useState<string>();
	const answersKey = forumQueryKeys.answers(thread.id, !signedIn);
	const query = useInfiniteQuery({
		queryKey: answersKey,
		queryFn: ({ pageParam }) => forumApi.answers(thread.id, pageParam, !signedIn),
		initialPageParam: 0,
		getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
	});
	// Câu vừa gửi được chèn sẵn, nên có thể gặp lại khi tải trang sau.
	const answers = [...new Map(query.data?.pages.flatMap((page) => page.content).map((answer) => [answer.id, answer])).values()];
	const count = query.data?.pages[0]?.totalElements ?? thread.answerCount;
	const askerId = thread.author?.accountId;

	function editPages(edit: (content: ForumAnswer[], isLast: boolean) => ForumAnswer[], totalChange = 0) {
		queryClient.setQueryData<AnswerCache>(answersKey, (current) =>
			current && {
				...current,
				pages: current.pages.map((page, index) => ({
					...page,
					content: edit(page.content, index === current.pages.length - 1),
					totalElements: page.totalElements + totalChange,
				})),
			},
		);
	}

	function refreshLists() {
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.lists });
		void queryClient.invalidateQueries({ queryKey: forumQueryKeys.mine });
	}

	async function send(content: string) {
		const created = await forumApi.createAnswer(thread.id, content);
		editPages((list, isLast) => (isLast ? [...list, created] : list), 1);
		setNotice("Đã gửi.");
		refreshLists();
	}

	async function saveEdit(answerId: number, content: string) {
		const saved = await forumApi.updateAnswer(answerId, content);
		editPages((list) => list.map((item) => (item.id === saved.id ? saved : item)));
		setNotice("Đã lưu câu trả lời.");
	}

	function removed(answer: ForumAnswer) {
		editPages((list) => list.filter((item) => item.id !== answer.id), -1);
		setNotice("Đã gỡ câu trả lời.");
		if (answer.accepted) void queryClient.invalidateQueries({ queryKey: forumQueryKeys.thread(thread.id, false) });
		refreshLists();
	}

	async function choose(answerId: number | null) {
		const saved = answerId === null ? await forumApi.clearAcceptedAnswer(thread.id) : await forumApi.acceptAnswer(thread.id, answerId);
		queryClient.setQueryData(forumQueryKeys.thread(thread.id, false), saved);
		editPages((list) => list.map((item) => ({ ...item, accepted: item.id === saved.acceptedAnswerId })));
		setNotice(undefined);
		refreshLists();
	}

	const isOwner = Boolean(thread.deletable);
	const canWrite = !thread.locked && !query.isPending;
	const prompt = isOwner
		? "Nhớ ra chi tiết nào thì viết thêm ở đây, người trả lời sẽ dễ giúp bạn hơn."
		: "Bạn từng gặp chuyện này? Kể lại cách bạn đã làm.";

	return (
		<section className={styles.answers} aria-labelledby="forum-answers-heading" aria-busy={query.isFetching}>
			<h2 id="forum-answers-heading">{count ? `${count} câu trả lời` : "Chưa có câu trả lời"}</h2>
			{query.isError && !answers.length ? (
				<StatePanel
					variant="error"
					title="Không tải được câu trả lời"
					description={forumErrorMessage(query.error)}
					onRetry={() => void query.refetch()}
				/>
			) : query.isPending ? (
				<StatePanel variant="loading" rows={2} label="Đang tải câu trả lời…" />
			) : answers.length ? (
				<ul className={`${styles.card} ${styles.list}`}>
					{answers.map((answer) => (
						<AnswerRow
							key={answer.id}
							answer={answer}
							byAsker={askerId != null && answer.author?.accountId === askerId}
							canChoose={isOwner && !answer.deletable}
							onChoose={choose}
							onSave={(content) => saveEdit(answer.id, content)}
							onRemoved={() => removed(answer)}
						/>
					))}
				</ul>
			) : canWrite ? (
				<p>{prompt}</p>
			) : null}
			{query.hasNextPage ? (
				<Button className={styles.more} variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
					{query.isFetchingNextPage ? "Đang tải…" : "Xem thêm câu trả lời"}
				</Button>
			) : null}
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			{!canWrite ? null : signedIn ? (
				<ForumMembersOnly>
					<AnswerForm
						label={!isOwner ? "Câu trả lời của bạn" : count ? "Viết trả lời" : "Viết thêm cho câu hỏi của bạn"}
						placeholder={isOwner ? undefined : "Bạn đã dùng gì, làm thế nào, kết quả ra sao."}
						submitLabel={isOwner ? "Gửi" : "Gửi câu trả lời"}
						pendingLabel="Đang gửi…"
						onSubmit={send}
					/>
				</ForumMembersOnly>
			) : (
				<Link className={cn(buttonVariants(), styles.login)} href="/login">
					Đăng nhập để trả lời
				</Link>
			)}
		</section>
	);
}

function AnswerRow({
	answer,
	byAsker,
	canChoose,
	onChoose,
	onSave,
	onRemoved,
}: {
	answer: ForumAnswer;
	byAsker: boolean;
	canChoose: boolean;
	onChoose: (answerId: number | null) => Promise<void>;
	onSave: (content: string) => Promise<void>;
	onRemoved: () => void;
}) {
	const [editing, setEditing] = useState(false);
	const choose = useMutation({ mutationFn: () => onChoose(answer.accepted ? null : answer.id) });

	return (
		<li className={styles.answer} data-accepted={answer.accepted || undefined}>
			<span className={styles.face}>
				<ForumAvatar author={answer.author} />
				{answer.accepted ? <GreaseRing draw /> : null}
			</span>
			<div>
				{answer.accepted ? <h3>{canChoose ? "Câu hay nhất, do bạn chọn" : "Câu hay nhất, do người hỏi chọn"}</h3> : null}
				<div className={styles.name}>
					<ForumAuthorName author={answer.author} />
					{byAsker ? <span className={forum.badge}>Người hỏi</span> : null}
					<time dateTime={answer.createdAt} title={formatDate(answer.createdAt)}>
						{formatRelative(answer.createdAt)}
					</time>
				</div>
				{editing ? (
					<AnswerForm
						label="Sửa câu trả lời"
						initial={answer.content}
						submitLabel="Lưu"
						pendingLabel="Đang lưu…"
						autoFocus
						onSubmit={async (content) => {
							await onSave(content);
							setEditing(false);
						}}
						onCancel={() => setEditing(false)}
					/>
				) : (
					<div className={styles.content}>{answer.content}</div>
				)}
				{canChoose ? (
					<button type="button" className={styles.choose} disabled={choose.isPending} onClick={() => choose.mutate()}>
						{answer.accepted ? "Bỏ chọn" : "Chọn là câu hay nhất"}
					</button>
				) : null}
				{!editing && answer.deletable ? (
					<div className={styles.tools}>
						{answer.editable ? (
							<button type="button" onClick={() => setEditing(true)}>
								<Pencil aria-hidden="true" />
								Sửa
							</button>
						) : null}
						<RemoveButton
							label="Gỡ câu trả lời"
							icon={<Trash2 aria-hidden="true" />}
							title="Gỡ câu trả lời này?"
							description={
								answer.accepted
									? "Đây đang là câu hay nhất. Gỡ rồi thì câu hỏi không còn câu hay nhất nữa."
									: "Câu trả lời sẽ không còn hiển thị. Bạn không tự khôi phục được."
							}
							onRemove={() => forumApi.removeAnswer(answer.id)}
							onRemoved={onRemoved}
						/>
					</div>
				) : null}
				{choose.isError ? <InlineMessage tone="error" className="mt-3">{forumErrorMessage(choose.error)}</InlineMessage> : null}
			</div>
		</li>
	);
}
