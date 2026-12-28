"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis, Flag, Heart, MessageCircle, Pencil, Trash2 } from "lucide-react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { ReportContentDialog } from "@/components/shared/feedback/report-content-dialog";
import { feedApi, feedErrorMessage, feedQueryKeys, type FeedPost } from "@/lib/feed-api";
import { formatDate, formatRelative } from "@/lib/format";
import { FeedAvatar } from "./feed-avatar";
import { FeedComments, useFeedComments } from "./feed-comments";
import { FeedPostEditor } from "./feed-post-editor";
import { FeedPostPhotos } from "./feed-post-photos";
import styles from "./feed-post-card.module.css";

const STATUS_LABEL: Record<string, string> = { HIDDEN: "Đang bị ẩn", REMOVED: "Đã bị gỡ" };

/**
 * One photo-feed post: photos, like, comments; edit/remove for the owner and report for others.
 * `openCommentsId` opens the comments right away under that id, so a link can point at them.
 */
export function FeedPostCard({ post, signedIn, openCommentsId }: { post: FeedPost; signedIn: boolean; openCommentsId?: string }) {
	const queryClient = useQueryClient();
	const ownId = useId();
	const commentsId = openCommentsId ?? ownId;
	const [liked, setLiked] = useState(Boolean(post.likedByMe));
	const [likeCount, setLikeCount] = useState(post.likeCount);
	const [likePending, setLikePending] = useState(false);
	const [commentsOpen, setCommentsOpen] = useState(Boolean(openCommentsId));
	const [editing, setEditing] = useState(false);
	const [reporting, setReporting] = useState(false);
	const [confirmRemove, setConfirmRemove] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const comments = useFeedComments(post.id, signedIn, commentsOpen);
	const commentCount = comments.data?.pages[0]?.totalElements ?? post.commentCount;

	const author = post.labPost ? post.lab?.name ?? "Film Lab" : post.author?.displayName ?? "Thành viên FPT-Film";
	const badge = post.labPost ? "Film Lab" : post.author?.role === "PHOTOGRAPHY_EXPERT" ? "Chuyên gia" : null;
	const statusLabel = post.status ? STATUS_LABEL[post.status] : undefined;
	const avatar = <FeedAvatar name={author} lab={Boolean(post.labPost)} photoUrl={post.labPost ? null : post.author?.avatarUrl} />;

	async function toggleLike() {
		if (likePending) return;
		const next = !liked;
		setLikePending(true);
		setError(null);
		setLiked(next);
		setLikeCount((count) => count + (next ? 1 : -1));
		try {
			const result = next ? await feedApi.like(post.id) : await feedApi.unlike(post.id);
			setLiked(result.likedByMe);
			setLikeCount(result.likeCount);
		} catch (cause) {
			setLiked(!next);
			setLikeCount((count) => count + (next ? -1 : 1));
			setError(feedErrorMessage(cause));
		} finally {
			setLikePending(false);
		}
	}

	async function remove() {
		setPending(true);
		setError(null);
		try {
			await feedApi.removePost(post.id);
			setConfirmRemove(false);
			await queryClient.invalidateQueries({ queryKey: feedQueryKeys.all });
		} catch (cause) {
			setError(feedErrorMessage(cause));
			setConfirmRemove(false);
		} finally {
			setPending(false);
		}
	}

	if (editing) {
		return (
			<FeedPostEditor
				post={post}
				avatar={avatar}
				onDone={() => {
					setEditing(false);
					void queryClient.invalidateQueries({ queryKey: feedQueryKeys.all });
				}}
				onCancel={() => setEditing(false)}
			/>
		);
	}

	return (
		<article className={styles.card} aria-label={`Bài của ${author}`}>
			<header className={styles.author}>
				{avatar}
				<div>
					<strong>
						{post.labPost && post.lab ? <Link href={`/services?lab=${post.lab.id}`}>{author}</Link> : author}
						{badge ? <span className={styles.badge}>{badge}</span> : null}
					</strong>
					<small>
						<time dateTime={post.createdAt} title={formatDate(post.createdAt)}>{formatRelative(post.createdAt)}</time>
						{statusLabel ? <span className={styles.status}>{statusLabel}</span> : null}
					</small>
				</div>
				{signedIn ? (
					<DropdownMenu>
						<DropdownMenuTrigger className={styles.menu} aria-label="Tuỳ chọn cho bài này"><Ellipsis aria-hidden="true" /></DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-44">
							{post.editable ? (
								<>
									<DropdownMenuItem className="min-h-10 px-3" onClick={() => setEditing(true)}><Pencil /> Sửa bài</DropdownMenuItem>
									<DropdownMenuItem className="min-h-10 px-3" variant="destructive" onClick={() => setConfirmRemove(true)}><Trash2 /> Gỡ bài</DropdownMenuItem>
								</>
							) : (
								<DropdownMenuItem className="min-h-10 px-3" onClick={() => setReporting(true)}><Flag /> Báo cáo bài</DropdownMenuItem>
							)}
						</DropdownMenuContent>
					</DropdownMenu>
				) : null}
			</header>

			{post.caption ? <Caption text={post.caption} /> : null}
			<FeedPostPhotos post={post} author={author} />

			<footer className={styles.actions}>
				{signedIn ? (
					<button
						type="button"
						className={liked ? styles.liked : undefined}
						onClick={() => void toggleLike()}
						aria-pressed={liked}
						disabled={likePending}
						aria-label={`Thích, ${likeCount} lượt`}
					>
						<Heart aria-hidden="true" /> Thích {likeCount ? <b>{likeCount}</b> : null}
					</button>
				) : (
					<Link href="/login" aria-label={`${likeCount} lượt thích. Đăng nhập để thích`}>
						<Heart aria-hidden="true" /> Thích {likeCount ? <b>{likeCount}</b> : null}
					</Link>
				)}
				<button type="button" onClick={() => setCommentsOpen((open) => !open)} aria-expanded={commentsOpen} aria-controls={commentsId}>
					<MessageCircle aria-hidden="true" /> Bình luận {commentCount ? <b>{commentCount}</b> : null}
				</button>
			</footer>
			{error ? <InlineMessage tone="error" className={styles.error}>{error}</InlineMessage> : null}
			{commentsOpen ? <FeedComments id={commentsId} postId={post.id} signedIn={signedIn} query={comments} /> : null}

			{reporting ? <ReportContentDialog targetType="PHOTO_FEED_POST" targetId={post.id} onClose={() => setReporting(false)} /> : null}
			<AlertDialog open={confirmRemove} onOpenChange={(open) => !pending && setConfirmRemove(open)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Gỡ bài đăng này?</AlertDialogTitle>
						<AlertDialogDescription>Bài, lượt thích và bình luận sẽ không còn hiển thị trên cộng đồng.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>Giữ bài</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={pending} onClick={() => void remove()}>
							{pending ? "Đang gỡ…" : "Gỡ bài"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</article>
	);
}

/** Long captions are folded so one post cannot push the photos off the screen. */
function Caption({ text }: { text: string }) {
	const [open, setOpen] = useState(false);
	const long = text.length > 320 || text.split("\n").length > 5;
	return (
		<div className={styles.caption}>
			<p data-folded={(long && !open) || undefined}>{text}</p>
			{long ? (
				<button type="button" className={styles.text} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
					{open ? "Thu gọn" : "Xem thêm"}
				</button>
			) : null}
		</div>
	);
}
