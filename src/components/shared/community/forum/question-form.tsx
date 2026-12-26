"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUserWorkspace } from "@/components/user/user-workspace";
import {
	canPostInForum,
	forumApi,
	forumErrorMessage,
	forumQueryKeys,
	isForumThreadMissing,
	type ForumThread,
} from "@/lib/forum-api";
import {
	FORUM_CONTENT_MAX,
	FORUM_TITLE_MAX,
	FORUM_TITLE_MIN,
	FORUM_TOPICS,
	forumTips,
	forumTopicLabel,
	parseForumTopic,
	validateForumQuestion,
	type ForumQuestionDraft,
	type ForumQuestionField,
	type ForumTopic,
} from "@/lib/forum-rules";
import { CommunityTabs } from "../community-tabs";
import { FilmRoll } from "./film-roll";
import { ReelSkeleton } from "./reel-skeleton";
import styles from "./forum.module.css";

const FIELD_ORDER: ForumQuestionField[] = ["topic", "title", "content"];

/** Trang đặt câu hỏi mới. */
export function ForumNewQuestion() {
	const { account, accountLoaded } = useUserWorkspace();
	return (
		<section className={styles.page}>
			<CommunityTabs active="forum" signedIn />
			<BackLink href="/community/forum">Mọi câu hỏi</BackLink>
			{accountLoaded && !canPostInForum(account?.role) ? (
				<StatePanel
					variant="empty"
					title="Tài khoản này chỉ xem được diễn đàn"
					description="Photographer, chuyên gia và chủ lab mới đặt câu hỏi và trả lời được."
					action={
						<Link className={buttonVariants()} href="/community/forum">
							Xem câu hỏi
						</Link>
					}
				/>
			) : (
				<QuestionForm />
			)}
		</section>
	);
}

/** Trang sửa câu hỏi của mình. */
export function ForumEditQuestion({ threadId }: { threadId: number }) {
	const query = useQuery({
		queryKey: forumQueryKeys.thread(threadId, false),
		queryFn: () => forumApi.thread(threadId),
		retry: (count, error) => !isForumThreadMissing(error) && count < 2,
	});
	const thread = query.data;
	return (
		<section className={styles.page}>
			<CommunityTabs active="forum" signedIn />
			<BackLink href={thread ? `/community/forum/${threadId}` : "/community/forum"}>{thread ? "Về câu hỏi" : "Mọi câu hỏi"}</BackLink>
			{thread?.editable ? (
				<QuestionForm thread={thread} />
			) : thread ? (
				<StatePanel
					variant="empty"
					title={thread.locked ? "Câu hỏi đã khóa nên không sửa được" : "Bạn không sửa được câu hỏi này"}
					description={thread.locked ? "Kiểm duyệt viên cần mở khóa trước." : "Chỉ người hỏi mới sửa được."}
					action={
						<Link className={buttonVariants()} href={`/community/forum/${threadId}`}>
							Về câu hỏi
						</Link>
					}
				/>
			) : query.isError ? (
				<StatePanel variant="error" title="Không tải được câu hỏi" description={forumErrorMessage(query.error)} onRetry={() => void query.refetch()} />
			) : (
				<ReelSkeleton rows={3} />
			)}
		</section>
	);
}

function BackLink({ href, children }: { href: string; children: string }) {
	return (
		<Link className={styles.back} href={href}>
			<ArrowLeft aria-hidden="true" />
			{children}
		</Link>
	);
}

/** Mỗi ô là một khung phim: khung sáng lên khi ô đó đã đủ để đăng. */
function QuestionForm({ thread }: { thread?: ForumThread }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [draft, setDraft] = useState<ForumQuestionDraft>({
		title: thread?.title ?? "",
		content: thread?.content ?? "",
		topic: parseForumTopic(thread?.topic),
	});
	const [checked, setChecked] = useState(false);
	const problems = validateForumQuestion(draft);
	const errors = checked ? problems : {};

	const save = useMutation({
		mutationFn: () => (thread ? forumApi.updateThread(thread.id, draft) : forumApi.createThread(draft)),
		onSuccess: (saved) => {
			queryClient.setQueryData(forumQueryKeys.thread(saved.id, false), saved);
			void queryClient.invalidateQueries({ queryKey: forumQueryKeys.lists });
			void queryClient.invalidateQueries({ queryKey: forumQueryKeys.mine });
			router.replace(`/community/forum/${saved.id}`);
		},
	});
	// Giữ nút ở trạng thái đang gửi cho tới khi chuyển trang xong, tránh bấm đăng hai lần.
	const saving = save.isPending || save.isSuccess;

	function set<Field extends ForumQuestionField>(field: Field, value: ForumQuestionDraft[Field]) {
		setDraft((current) => ({ ...current, [field]: value }));
	}

	function submit() {
		if (saving) return;
		setChecked(true);
		const first = FIELD_ORDER.find((field) => problems[field]);
		if (!first) save.mutate();
		else document.querySelector<HTMLElement>(`[name="forum-${first}"]`)?.focus();
	}

	return (
		<div className={styles.layout}>
			<form
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					submit();
				}}
			>
				<header className={styles.formHead}>
					<h1>{thread ? "Sửa câu hỏi" : "Đặt câu hỏi"}</h1>
					<p>{thread ? "Người đã trả lời vẫn thấy câu hỏi ở chỗ cũ." : "Đủ ba khung sáng là đăng được."}</p>
				</header>

				<div className={styles.reel}>
					<fieldset className={styles.field} aria-describedby="forum-topic-note">
						<div className={styles.frame} data-exposed={!problems.topic || undefined} aria-hidden="true">
							{draft.topic ? <FilmRoll topic={draft.topic} open /> : <span>Chưa chọn</span>}
						</div>
						<div className={styles.fieldBody}>
							<legend>Chủ đề</legend>
							<div className={styles.picker}>
								{FORUM_TOPICS.map((topic) => (
									<label key={topic.value}>
										<input
											type="radio"
											name="forum-topic"
											value={topic.value}
											checked={draft.topic === topic.value}
											onChange={() => set("topic", topic.value)}
										/>
										<FilmRoll topic={topic.value} />
										{topic.label}
									</label>
								))}
							</div>
							<FieldNote id="forum-topic-note" error={errors.topic}>
								Chọn đúng chủ đề để người rành chuyện đó thấy câu hỏi.
							</FieldNote>
						</div>
					</fieldset>

					<div className={styles.field}>
						<div className={styles.frame} data-exposed={!problems.title || undefined} aria-hidden="true">
							<span>
								<b>{draft.title.trim().length}</b> / {FORUM_TITLE_MAX}
							</span>
						</div>
						<div className={styles.fieldBody}>
							<label htmlFor="forum-title">Tiêu đề</label>
							<input
								id="forum-title"
								name="forum-title"
								className={styles.titleInput}
								value={draft.title}
								autoComplete="off"
								maxLength={FORUM_TITLE_MAX}
								placeholder="Ví dụ: Portra 400 đẩy lên 1600 chụp phố đêm có ổn không?"
								aria-invalid={Boolean(errors.title) || undefined}
								aria-describedby="forum-title-note"
								onChange={(event) => set("title", event.target.value)}
							/>
							<FieldNote id="forum-title-note" error={errors.title}>
								{`Viết thành một câu hỏi trọn vẹn, từ ${FORUM_TITLE_MIN} đến ${FORUM_TITLE_MAX} ký tự.`}
							</FieldNote>
						</div>
					</div>

					<div className={styles.field}>
						<div className={styles.frame} data-exposed={!problems.content || undefined} aria-hidden="true">
							<span>
								<b>{draft.content.trim().length}</b> / {FORUM_CONTENT_MAX}
							</span>
						</div>
						<div className={styles.fieldBody}>
							<label htmlFor="forum-content">Nội dung</label>
							<div className={styles.tipsInline}>
								<Tips topic={draft.topic} />
							</div>
							<textarea
								id="forum-content"
								name="forum-content"
								rows={9}
								value={draft.content}
								placeholder="Kể rõ bạn đang chụp gì, bằng máy và phim nào, và vướng ở đâu."
								aria-invalid={Boolean(errors.content) || undefined}
								aria-describedby="forum-content-note"
								onChange={(event) => set("content", event.target.value)}
							/>
							<FieldNote id="forum-content-note" error={errors.content}>
								{`Tối đa ${FORUM_CONTENT_MAX} ký tự. Xuống dòng sẽ được giữ nguyên.`}
							</FieldNote>
						</div>
					</div>
				</div>

				<div className={styles.formFoot}>
					{save.isError ? <InlineMessage tone="error">{forumErrorMessage(save.error)}</InlineMessage> : null}
					<div className={styles.formActions}>
						<Button type="submit" disabled={saving}>
							{thread ? (saving ? "Đang lưu…" : "Lưu thay đổi") : saving ? "Đang đăng…" : "Đăng câu hỏi"}
						</Button>
						<Link className={buttonVariants({ variant: "ghost" })} href={thread ? `/community/forum/${thread.id}` : "/community/forum"}>
							Hủy
						</Link>
					</div>
				</div>
			</form>

			<aside className={styles.tips} aria-live="polite">
				<h2>
					<FilmRoll topic={draft.topic ?? "EMPTY"} />
					{draft.topic ? `Hỏi về ${forumTopicLabel(draft.topic).toLocaleLowerCase("vi-VN")}` : "Để sớm có trả lời"}
				</h2>
				<Tips topic={draft.topic} />
			</aside>
		</div>
	);
}

/** Màn hình rộng hiện ở cột bên; màn hình hẹp hiện ngay trên ô nội dung. */
function Tips({ topic }: { topic: ForumTopic | undefined }) {
	return (
		<>
			<p>Nên nói rõ:</p>
			<ul>
				{forumTips(topic).map((tip) => (
					<li key={tip}>{tip}</li>
				))}
			</ul>
		</>
	);
}

function FieldNote({ id, error, children }: { id: string; error?: string; children: string }) {
	return (
		<p id={id} className={styles.fieldNote} data-error={error ? true : undefined}>
			{error ?? children}
		</p>
	);
}
