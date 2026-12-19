"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Heart, Images, MessageCircle, Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { ReportContentButton } from "@/components/shared/feedback/report-content-dialog";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { COMMENT_MAX, feedApi, feedErrorMessage, feedFilmLabel, feedQueryKeys, type FeedPost } from "@/lib/feed-api";
import { formatDate } from "@/lib/format";
import { FeedPostEditor } from "./feed-post-editor";
import styles from "./community-section.module.css";

const TONES = ["marigold", "pink", "mint", "sky", "persimmon"] as const;

export function toneFor(seed: string) {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return TONES[hash % TONES.length];
}

export function initialsOf(name: string) {
	return name.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi-VN") || "FF";
}

const STATUS_LABEL: Record<string, string> = { HIDDEN: "Đang bị ẩn", REMOVED: "Đã bị gỡ" };

/** One photo-feed post: images, like, comments; edit/remove for the owner and report for others. */
export function FeedPostCard({ post, signedIn }: { post: FeedPost; signedIn: boolean }) {
	const queryClient = useQueryClient();
	const [liked, setLiked] = useState(Boolean(post.likedByMe));
	const [likeCount, setLikeCount] = useState(post.likeCount);
	const [likePending, setLikePending] = useState(false);
	const [commentsOpen, setCommentsOpen] = useState(false);
	const [editing, setEditing] = useState(false);
	const [confirmRemove, setConfirmRemove] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

	const author = post.labPost ? post.lab?.name ?? "Film Lab" : post.author?.displayName ?? "Thành viên FPT-Film";
	const film = feedFilmLabel(post);
	const expert = post.author?.role === "PHOTOGRAPHY_EXPERT";
	const statusLabel = post.status ? STATUS_LABEL[post.status] : undefined;

	async function toggleLike() {
		if (likePending) return;
		const next = !liked;
		setLikePending(true);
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
				onDone={() => {
					setEditing(false);
					void queryClient.invalidateQueries({ queryKey: feedQueryKeys.all });
				}}
				onCancel={() => setEditing(false)}
			/>
		);
	}

	return (
		<article className={styles.card}>
			<header className={styles.author}>
				<span className={`${styles.avatar} ${styles[toneFor(author)]}`} aria-hidden="true">
					{post.labPost ? <Building2 className="size-4" /> : initialsOf(author)}
				</span>
				<div>
					<strong>
						{post.labPost && post.lab ? <Link href={`/services?lab=${post.lab.id}`}>{author}</Link> : author}
						{expert ? <span className={styles.expert}>Expert</span> : null}
						{post.labPost ? <span className={styles.expert}>Film Lab</span> : null}
					</strong>
					<small>
						{formatDate(post.createdAt)}
						{post.camera ? ` · ${post.camera}` : ""}
						{statusLabel ? ` · ${statusLabel}` : ""}
					</small>
				</div>
			</header>
			{post.caption ? (
				<div className={styles.copy}>
					<p className="whitespace-pre-line">{post.caption}</p>
				</div>
			) : null}
			{post.images.length ? (
				<ul className={`grid gap-1 ${post.images.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`} aria-label="Ảnh bài đăng">
					{post.images.map((image, index) => (
						<li key={image.id}>
							<button
								type="button"
								onClick={() => setLightboxIndex(index)}
								className={`relative block w-full overflow-hidden rounded-lg border border-border ${post.images.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}
								aria-label={`Xem ảnh ${index + 1}`}
							>
								<SignedMediaImage
									src={image.url}
									alt={`Ảnh ${index + 1} của ${author}`}
									className="absolute inset-0"
									sizes="(max-width: 640px) 50vw, 240px"
									fallback={<Images aria-hidden="true" />}
								/>
							</button>
						</li>
					))}
				</ul>
			) : null}
			{film ? <span className={styles.expert}>{film}</span> : null}
			<footer className={styles.actions}>
				{signedIn ? (
					<button
						type="button"
						className={`${styles.action} ${liked ? styles.liked : ""}`}
						onClick={() => void toggleLike()}
						aria-pressed={liked}
						disabled={likePending}
						aria-label={`Thích, ${likeCount} lượt`}
					>
						<Heart aria-hidden="true" /> {likeCount}
					</button>
				) : (
					<Link className={styles.action} href="/login" aria-label={`${likeCount} lượt thích. Đăng nhập để thích`}>
						<Heart aria-hidden="true" /> {likeCount}
					</Link>
				)}
				<button type="button" className={styles.action} onClick={() => setCommentsOpen((open) => !open)} aria-expanded={commentsOpen}>
					<MessageCircle aria-hidden="true" /> {post.commentCount}
				</button>
				{post.editable ? (
					<>
						<Button size="xs" variant="ghost" onClick={() => setEditing(true)}><Pencil data-icon="inline-start" />Sửa</Button>
						<Button size="xs" variant="ghost" onClick={() => setConfirmRemove(true)}><Trash2 data-icon="inline-start" />Gỡ</Button>
					</>
				) : signedIn ? (
					<ReportContentButton targetType="PHOTO_FEED_POST" targetId={post.id} size="xs" />
				) : null}
			</footer>
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			{commentsOpen ? <FeedComments postId={post.id} signedIn={signedIn} /> : null}

			<MediaLightboxDialog
				items={post.images.map((image, index) => ({ src: image.url, alt: `Ảnh ${index + 1}`, title: `Ảnh ${index + 1}`, meta: author }))}
				activeIndex={lightboxIndex}
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
			/>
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

function FeedComments({ postId, signedIn }: { postId: number; signedIn: boolean }) {
	const queryClient = useQueryClient();
	const [draft, setDraft] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const comments = useQuery({ queryKey: feedQueryKeys.comments(postId), queryFn: () => feedApi.comments(postId, 0, !signedIn) });

	async function refresh() {
		await queryClient.invalidateQueries({ queryKey: feedQueryKeys.comments(postId) });
		await queryClient.invalidateQueries({ queryKey: ["feed", "list"] });
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const content = draft.trim();
		if (!content || pending) return;
		setPending(true);
		setError(null);
		try {
			await feedApi.addComment(postId, content);
			setDraft("");
			await refresh();
		} catch (cause) {
			setError(feedErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	async function remove(commentId: number) {
		setPending(true);
		setError(null);
		try {
			await feedApi.removeComment(commentId);
			await refresh();
		} catch (cause) {
			setError(feedErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className="grid gap-2 border-t border-border pt-3" aria-label="Bình luận">
			{comments.isError ? (
				<InlineMessage tone="error">{feedErrorMessage(comments.error)}</InlineMessage>
			) : !comments.data ? (
				<p className="text-sm text-muted-foreground">Đang tải bình luận…</p>
			) : comments.data.content.length === 0 ? (
				<p className="text-sm text-muted-foreground">Chưa có bình luận.</p>
			) : (
				<ul className="grid gap-2">
					{comments.data.content.map((comment) => (
						<li key={comment.id} className="grid gap-0.5 rounded-lg bg-surface-muted px-3 py-2 text-sm">
							<span className="flex flex-wrap items-center justify-between gap-2">
								<strong>{comment.author?.displayName ?? "Thành viên"}</strong>
								<span className="flex items-center gap-1 text-xs text-muted-foreground">
									{formatDate(comment.createdAt)}
									{comment.deletable ? (
										<Button size="xs" variant="ghost" disabled={pending} onClick={() => void remove(comment.id)} aria-label="Xoá bình luận">
											<Trash2 />
										</Button>
									) : signedIn ? (
										<ReportContentButton targetType="PHOTO_FEED_COMMENT" targetId={comment.id} size="xs" />
									) : null}
								</span>
							</span>
							<p className="whitespace-pre-line">{comment.content}</p>
						</li>
					))}
				</ul>
			)}
			{signedIn ? (
				<form className="flex items-center gap-2" onSubmit={(event) => void submit(event)}>
					<input
						className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"
						value={draft}
						maxLength={COMMENT_MAX}
						onChange={(event) => setDraft(event.target.value)}
						placeholder="Viết bình luận…"
						aria-label="Nội dung bình luận"
						disabled={pending}
					/>
					<Button type="submit" size="sm" disabled={pending || !draft.trim()}><Send data-icon="inline-start" />Gửi</Button>
				</form>
			) : (
				<Link href="/login" className="text-sm text-link">Đăng nhập để bình luận</Link>
			)}
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
		</section>
	);
}
