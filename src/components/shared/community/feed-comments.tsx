"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { ReportContentDialog } from "@/components/shared/feedback/report-content-dialog";
import { COMMENT_MAX, feedApi, feedCommentErrorMessage, feedQueryKeys, type FeedComment, type FeedCommentPage } from "@/lib/feed-api";
import { formatDate, formatRelative } from "@/lib/format";
import { FeedAvatar } from "./feed-avatar";
import { RemoveButton } from "./forum/remove-button";
import styles from "./feed-post-card.module.css";

/** Comments of one post, oldest first. Stays idle until `enabled`; the card reads the live count from it. */
export function useFeedComments(postId: number, signedIn: boolean, enabled: boolean) {
	return useInfiniteQuery({
		queryKey: feedQueryKeys.comments(postId),
		queryFn: ({ pageParam }) => feedApi.comments(postId, pageParam, !signedIn),
		initialPageParam: 0,
		getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
		enabled,
	});
}

export function FeedComments({ id, postId, signedIn, query }: {
	id: string;
	postId: number;
	signedIn: boolean;
	query: ReturnType<typeof useFeedComments>;
}) {
	const queryClient = useQueryClient();
	// A comment just sent is added by hand, so it can show up again when the next page loads.
	const comments = [...new Map(query.data?.pages.flatMap((page) => page.content).map((comment) => [comment.id, comment])).values()];

	/** Writes the change straight into the cache: reloading the feed would re-sign and re-download every photo. */
	function editPages(edit: (content: FeedComment[], isLast: boolean) => FeedComment[], totalChange = 0) {
		queryClient.setQueryData<InfiniteData<FeedCommentPage, number>>(feedQueryKeys.comments(postId), (current) =>
			current && {
				...current,
				pages: current.pages.map((page, index) => ({
					...page,
					content: edit(page.content, index === current.pages.length - 1),
					totalElements: page.totalElements + totalChange,
				})),
			},
		);
		void queryClient.invalidateQueries({ queryKey: feedQueryKeys.all, refetchType: "none" });
	}

	return (
		<section id={id} className={styles.comments} aria-label="Bình luận" aria-busy={query.isFetching}>
			{query.isError && !comments.length ? (
				<InlineMessage tone="error">
					{feedCommentErrorMessage(query.error)}{" "}
					<button type="button" className={styles.text} onClick={() => void query.refetch()}>Tải lại</button>
				</InlineMessage>
			) : query.isPending ? (
				<p className={styles.quiet}>Đang tải bình luận…</p>
			) : comments.length ? (
				<ul>
					{comments.map((comment) => (
						<CommentRow
							key={comment.id}
							comment={comment}
							signedIn={signedIn}
							onSaved={(saved) => editPages((list) => list.map((item) => (item.id === saved.id ? saved : item)))}
							onRemoved={() => editPages((list) => list.filter((item) => item.id !== comment.id), -1)}
						/>
					))}
				</ul>
			) : (
				<p className={styles.quiet}>{signedIn ? "Chưa có bình luận. Viết câu đầu tiên nhé." : "Chưa có bình luận."}</p>
			)}
			{query.hasNextPage ? (
				<button type="button" className={styles.text} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
					{query.isFetchingNextPage ? "Đang tải…" : "Xem thêm bình luận"}
				</button>
			) : null}

			{signedIn ? (
				<CommentForm
					label="Viết bình luận"
					onSend={async (content) => {
						const created = await feedApi.addComment(postId, content);
						editPages((list, isLast) => (isLast ? [...list, created] : list), 1);
					}}
				/>
			) : (
				<Link href="/login" className={styles.text}>Đăng nhập để bình luận</Link>
			)}
		</section>
	);
}

function CommentRow({ comment, signedIn, onSaved, onRemoved }: {
	comment: FeedComment;
	signedIn: boolean;
	onSaved: (saved: FeedComment) => void;
	onRemoved: () => void;
}) {
	const [editing, setEditing] = useState(false);
	const [reporting, setReporting] = useState(false);
	const name = comment.author?.displayName ?? "Thành viên FPT-Film";
	const edited = Boolean(comment.updatedAt && comment.updatedAt !== comment.createdAt);
	const own = comment.editable ?? comment.deletable;

	return (
		<li>
			<FeedAvatar small name={name} photoUrl={comment.author?.avatarUrl} />
			{editing ? (
				<CommentForm
					label="Sửa bình luận"
					initial={comment.content}
					onCancel={() => setEditing(false)}
					onSend={async (content) => {
						onSaved(await feedApi.updateComment(comment.id, content));
						setEditing(false);
					}}
				/>
			) : (
				<div className={styles.comment}>
					<div className={styles.bubble}>
						<b>{name}</b>
						<p>{comment.content}</p>
					</div>
					<div className={styles.commentTools}>
						<time dateTime={comment.createdAt} title={formatDate(comment.createdAt)}>{formatRelative(comment.createdAt)}</time>
						{edited ? <span>Đã chỉnh sửa</span> : null}
						{comment.editable || comment.deletable ? (
							<div>
								{comment.editable ? <button type="button" onClick={() => setEditing(true)}>Sửa</button> : null}
								{comment.deletable ? (
									<RemoveButton
										label="Xoá"
										pendingLabel="Đang xoá…"
										title="Xoá bình luận này?"
										description="Bình luận sẽ biến mất khỏi bài và không khôi phục được."
										describeError={feedCommentErrorMessage}
										onRemove={() => feedApi.removeComment(comment.id)}
										onRemoved={onRemoved}
									/>
								) : null}
							</div>
						) : null}
						{signedIn && !own ? (
							<button type="button" onClick={() => setReporting(true)}>Báo cáo</button>
						) : null}
					</div>
				</div>
			)}
			{reporting ? (
				<ReportContentDialog targetType="PHOTO_FEED_COMMENT" targetId={comment.id} onClose={() => setReporting(false)} />
			) : null}
		</li>
	);
}

/** One field for writing and editing. Enter sends, Shift+Enter starts a new line, Esc leaves editing. */
function CommentForm({ label, initial = "", onSend, onCancel }: {
	label: string;
	initial?: string;
	onSend: (content: string) => Promise<void>;
	onCancel?: () => void;
}) {
	const [draft, setDraft] = useState(initial);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const content = draft.trim();
	const ready = Boolean(content) && content !== initial && !pending;

	async function submit(event?: FormEvent) {
		event?.preventDefault();
		if (!ready) return;
		setPending(true);
		setError(null);
		try {
			await onSend(content);
			setDraft("");
		} catch (cause) {
			setError(feedCommentErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === "Escape" && onCancel) onCancel();
		if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
		event.preventDefault();
		void submit();
	}

	return (
		<form className={styles.write} onSubmit={(event) => void submit(event)}>
			<div>
				<textarea
					autoFocus={Boolean(onCancel)}
					rows={1}
					value={draft}
					maxLength={COMMENT_MAX}
					onChange={(event) => setDraft(event.target.value)}
					onKeyDown={handleKeyDown}
					placeholder={`${label}…`}
					aria-label={label}
					readOnly={pending}
				/>
				{onCancel ? null : (
					<button type="submit" disabled={!ready} aria-label={pending ? "Đang gửi bình luận" : "Gửi bình luận"} title="Gửi">
						<Send aria-hidden="true" />
					</button>
				)}
			</div>
			{onCancel ? (
				<p className={styles.commentTools}>
					<button type="submit" disabled={!ready}>{pending ? "Đang lưu…" : "Lưu"}</button>
					<button type="button" disabled={pending} onClick={onCancel}>Huỷ</button>
				</p>
			) : null}
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
		</form>
	);
}
