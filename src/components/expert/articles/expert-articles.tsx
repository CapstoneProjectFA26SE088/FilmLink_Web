"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpenText, Pencil, Send, Sparkles, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { StatePanel } from "@/components/shared/feedback/state-panel";
import {
	ARTICLE_CATEGORIES,
	ARTICLE_CONTENT_MAX,
	ARTICLE_TITLE_MAX,
	expertApi,
	expertErrorMessage,
	validateArticleDraft,
	type ArticleCategory,
	type ArticleDraft,
} from "@/lib/expert-api";
import { formatDate } from "@/lib/format";
import { ARTICLE_CATEGORY_LABELS, KB_STATUS_LABELS, type ExpertArticle } from "@/lib/moderation-api";
import styles from "../expert-workspace.module.css";

const STATUS_LABELS: Record<string, string> = { PUBLISHED: "Công khai", HIDDEN: "Bị ẩn", REMOVED: "Đã gỡ" };

/** UC42, UC43: the expert's own articles; publish, edit, remove, and propose for the knowledge base. */
export function ExpertArticles() {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(0);
	const [editing, setEditing] = useState<ExpertArticle | "new" | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const query = useQuery({
		queryKey: ["expert", "my-articles", page],
		queryFn: () => expertApi.myArticles(page),
		placeholderData: keepPreviousData,
	});

	function refresh(message: string) {
		setNotice(message);
		setEditing(null);
		void queryClient.invalidateQueries({ queryKey: ["expert", "my-articles"] });
		void queryClient.invalidateQueries({ queryKey: ["public", "expert-articles"] });
	}

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Expert · Nội dung</p>
					<h1>Thư viện bài viết</h1>
					<p>Bài đăng công khai ngay. Đề xuất vào Knowledge Base của chatbot là bước riêng, Moderator sẽ duyệt.</p>
				</div>
				<Button onClick={() => { setEditing(editing === "new" ? null : "new"); setNotice(null); }}>
					<BookOpenText data-icon="inline-start" />
					{editing === "new" ? "Đóng trình soạn" : "Soạn bài viết"}
				</Button>
			</header>
			{notice ? <p className={styles.success} role="status">{notice}</p> : null}
			{editing === "new" ? <ArticleEditor onSaved={() => refresh("Đã đăng bài viết.")} onCancel={() => setEditing(null)} /> : null}

			{query.isError ? (
				<StatePanel variant="error" title="Không tải được bài viết" description={expertErrorMessage(query.error)} onRetry={() => void query.refetch()} />
			) : !query.data ? (
				<StatePanel variant="loading" rows={3} />
			) : query.data.content.length === 0 ? (
				<StatePanel variant="empty" icon={BookOpenText} title="Chưa có bài viết" description="Soạn bài đầu tiên để chia sẻ kiến thức với cộng đồng." />
			) : (
				<>
					<div className={styles.toolbar}><strong>{query.data.totalElements} bài viết</strong></div>
					{query.data.content.map((article) =>
						editing !== "new" && editing?.id === article.id ? (
							<ArticleEditor key={article.id} article={article} onSaved={() => refresh("Đã lưu thay đổi.")} onCancel={() => setEditing(null)} />
						) : (
							<ArticleRow key={article.id} article={article} onEdit={() => setEditing(article)} onChanged={refresh} />
						),
					)}
					{page > 0 || query.data.hasNext ? (
						<div className={styles.formActions}>
							<Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
							<Button size="sm" variant="outline" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
						</div>
					) : null}
				</>
			)}
			<Link className={buttonVariants({ variant: "ghost" })} href="/expert"><ArrowLeft aria-hidden="true" />Về không gian chuyên gia</Link>
		</main>
	);
}

function ArticleRow({ article, onEdit, onChanged }: { article: ExpertArticle; onEdit: () => void; onChanged: (message: string) => void }) {
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmRemove, setConfirmRemove] = useState(false);
	const kb = article.kbStatus ?? "NOT_SUBMITTED";
	const published = article.status === "PUBLISHED";
	const canPropose = published && (kb === "NOT_SUBMITTED" || kb === "REJECTED" || kb === "WITHDRAWN");

	async function run(action: () => Promise<unknown>, message: string) {
		setPending(true);
		setError(null);
		try {
			await action();
			onChanged(message);
		} catch (cause) {
			setError(expertErrorMessage(cause));
		} finally {
			setPending(false);
			setConfirmRemove(false);
		}
	}

	return (
		<article className={styles.panel}>
			<div className={styles.panelHead}>
				<div>
					<p className={styles.eyebrow}>{ARTICLE_CATEGORY_LABELS[article.category] ?? article.category} · {formatDate(article.updatedAt ?? article.createdAt)}</p>
					<h2>{article.title}</h2>
				</div>
				<span className={`${styles.badge} ${published ? styles.badgeSuccess : styles.badgeDanger}`}>{STATUS_LABELS[article.status] ?? article.status}</span>
			</div>
			{article.excerpt ? <p className={styles.articleBody}>{article.excerpt}</p> : null}
			<footer className={styles.articleMeta}>
				<span className={`${styles.badge} ${kb === "APPROVED" ? styles.badgeSuccess : kb === "REJECTED" ? styles.badgeDanger : styles.badgeWarning}`}>
					Knowledge Base: {KB_STATUS_LABELS[kb] ?? kb}
				</span>
				{article.kbRejectionReason && kb === "REJECTED" ? <small className={styles.error}>Lý do: {article.kbRejectionReason}</small> : null}
				{published && article.editable !== false ? (
					<Button size="sm" variant="outline" disabled={pending} onClick={onEdit}><Pencil data-icon="inline-start" />Sửa</Button>
				) : null}
				{canPropose ? (
					<Button size="sm" variant="outline" disabled={pending} onClick={() => void run(() => expertApi.submitToKnowledgeBase(article.id), "Đã gửi đề xuất Knowledge Base.")}>
						<Sparkles data-icon="inline-start" />{kb === "NOT_SUBMITTED" ? "Đề xuất vào Knowledge Base" : "Gửi lại đề xuất"}
					</Button>
				) : null}
				{published ? (
					<Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmRemove(true)}><Trash2 data-icon="inline-start" />Gỡ bài</Button>
				) : null}
			</footer>
			{kb === "APPROVED" ? <small className="text-muted-foreground">Sửa bài sẽ đưa bài về trạng thái chờ duyệt lại; chatbot ngừng dùng bài cho tới khi được duyệt.</small> : null}
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			<AlertDialog open={confirmRemove} onOpenChange={(open) => !pending && setConfirmRemove(open)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Gỡ bài &quot;{article.title}&quot;?</AlertDialogTitle>
						<AlertDialogDescription>Bài sẽ không còn hiển thị công khai và bị rút khỏi Knowledge Base. Dữ liệu không bị xoá hẳn.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>Giữ bài</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={pending} onClick={() => void run(() => expertApi.removeArticle(article.id), "Đã gỡ bài viết.")}>
							{pending ? "Đang gỡ…" : "Gỡ bài"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</article>
	);
}

function ArticleEditor({ article, onSaved, onCancel }: { article?: ExpertArticle; onSaved: () => void; onCancel: () => void }) {
	const [title, setTitle] = useState(article?.title ?? "");
	const [category, setCategory] = useState<ArticleCategory>((article?.category as ArticleCategory) ?? "TUTORIAL");
	const [content, setContent] = useState(article?.content ?? "");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// The list omits content, so an edit loads the full article first.
	const full = useQuery({
		queryKey: ["expert", "article", article?.id],
		queryFn: async () => {
			const loaded = await expertApi.article(article!.id);
			setContent((current) => current || loaded.content || "");
			return loaded;
		},
		enabled: Boolean(article) && !article?.content,
	});

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending) return;
		const draft: ArticleDraft = { title: title.trim(), category, content: content.trim() };
		const invalid = validateArticleDraft(draft);
		if (invalid) {
			setError(invalid);
			return;
		}
		setPending(true);
		setError(null);
		try {
			if (article) await expertApi.updateArticle(article.id, draft);
			else await expertApi.createArticle(draft);
			onSaved();
		} catch (cause) {
			setError(expertErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className={styles.panel}>
			<div className={styles.panelHead}>
				<div>
					<h2>{article ? "Sửa bài viết" : "Bài viết mới"}</h2>
					<p>Nội dung hỗ trợ Markdown.</p>
				</div>
			</div>
			{full.isPending && article && !article.content ? <StatePanel variant="loading" rows={2} label="Đang tải nội dung bài…" /> : null}
			<form className={styles.form} onSubmit={(event) => void submit(event)}>
				<label className={styles.field}>
					Tiêu đề (10–{ARTICLE_TITLE_MAX} ký tự)
					<input className={styles.input} maxLength={ARTICLE_TITLE_MAX} value={title} onChange={(event) => setTitle(event.target.value)} disabled={pending} placeholder="Ví dụ: Cách bảo quản cuộn phim khi đi du lịch" />
				</label>
				<label className={styles.field}>
					Chuyên mục
					<select className={styles.select} value={category} onChange={(event) => setCategory(event.target.value as ArticleCategory)} disabled={pending}>
						{ARTICLE_CATEGORIES.map((value) => <option key={value} value={value}>{ARTICLE_CATEGORY_LABELS[value]}</option>)}
					</select>
				</label>
				<label className={styles.field}>
					Nội dung (100–{ARTICLE_CONTENT_MAX.toLocaleString("vi-VN")} ký tự)
					<textarea className={styles.textarea} maxLength={ARTICLE_CONTENT_MAX} value={content} onChange={(event) => setContent(event.target.value)} disabled={pending} placeholder="Chia sẻ kiến thức và kinh nghiệm thực tế…" />
					<small>{content.trim().length.toLocaleString("vi-VN")} ký tự</small>
				</label>
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				<div className={styles.formActions}>
					<Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Huỷ</Button>
					<Button type="submit" disabled={pending}><Send data-icon="inline-start" />{pending ? "Đang lưu…" : article ? "Lưu thay đổi" : "Đăng bài"}</Button>
				</div>
			</form>
		</section>
	);
}
