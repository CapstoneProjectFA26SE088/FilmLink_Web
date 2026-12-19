"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, CircleCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { formatDate } from "@/lib/format";
import {
	ARTICLE_CATEGORY_LABELS,
	KB_STATUS_LABELS,
	moderationApi,
	moderationErrorMessage,
	moderationQueryKeys,
	type ExpertArticle,
} from "@/lib/moderation-api";
import styles from "../moderator-workspace.module.css";

const TABS = [
	{ value: "PENDING_REVIEW", label: "Chờ duyệt" },
	{ value: "APPROVED", label: "Trong Knowledge Base" },
	{ value: "REJECTED", label: "Đã từ chối" },
] as const;
const REASON_MIN = 10;
const REASON_MAX = 500;

/** UC44: approve, reject or withdraw expert articles proposed for the chatbot's knowledge base. */
export function KnowledgeBaseReview() {
	const [status, setStatus] = useState<(typeof TABS)[number]["value"]>("PENDING_REVIEW");
	const [page, setPage] = useState(0);
	const [notice, setNotice] = useState<string | null>(null);

	const query = useQuery({
		queryKey: moderationQueryKeys.kb(status, page),
		queryFn: () => moderationApi.kbArticles(status, page),
		placeholderData: keepPreviousData,
	});

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Kiểm duyệt · Knowledge Base</p>
					<h1>Duyệt đề xuất kiến thức</h1>
					<p>Bài được duyệt sẽ được chatbot dùng để trả lời. Duyệt không thay đổi trạng thái công khai của bài.</p>
				</div>
			</header>
			<div className={styles.toolbarGroup} role="group" aria-label="Lọc theo trạng thái">
				{TABS.map((tab) => (
					<Button
						key={tab.value}
						size="sm"
						variant={status === tab.value ? "default" : "outline"}
						aria-pressed={status === tab.value}
						onClick={() => { setStatus(tab.value); setPage(0); setNotice(null); }}
					>
						{tab.label}
					</Button>
				))}
			</div>
			{notice ? <p className={styles.message} role="status">{notice}</p> : null}
			<section className={styles.panel}>
				<div className={styles.panelHead}>
					<div>
						<h2>{TABS.find((tab) => tab.value === status)?.label}</h2>
						<p>{query.data ? `${query.data.totalElements} bài` : "Đang tải…"}</p>
					</div>
					<BookOpenCheck aria-hidden="true" />
				</div>
				{query.isError ? (
					<StatePanel variant="error" title="Không tải được danh sách" description={moderationErrorMessage(query.error)} onRetry={() => void query.refetch()} />
				) : !query.data ? (
					<StatePanel variant="loading" rows={3} />
				) : query.data.content.length === 0 ? (
					<p className={styles.empty}>Không có bài nào.</p>
				) : (
					<div className={styles.reportList}>
						{query.data.content.map((article) => (
							<ArticleReview key={article.id} article={article} onDone={setNotice} />
						))}
					</div>
				)}
				{query.data && (page > 0 || query.data.hasNext) ? (
					<div className={styles.formActions}>
						<Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
						<Button size="sm" variant="outline" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
					</div>
				) : null}
			</section>
		</main>
	);
}

function ArticleReview({ article, onDone }: { article: ExpertArticle; onDone: (message: string) => void }) {
	const queryClient = useQueryClient();
	const [expanded, setExpanded] = useState(false);
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// The list has no content; read the full article only when the moderator opens it.
	const full = useQuery({
		queryKey: ["moderation", "article", article.id],
		queryFn: () => moderationApi.article(article.id),
		enabled: expanded,
	});

	async function run(action: () => Promise<unknown>, message: string) {
		setPending(true);
		setError(null);
		try {
			await action();
			onDone(message);
			await queryClient.invalidateQueries({ queryKey: ["moderation", "kb"] });
		} catch (cause) {
			setError(moderationErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	function reject() {
		const text = reason.trim();
		if (text.length < REASON_MIN || text.length > REASON_MAX) {
			setError(`Lý do từ chối cần từ ${REASON_MIN} đến ${REASON_MAX} ký tự.`);
			return;
		}
		void run(() => moderationApi.rejectArticle(article.id, article.version, text), `Đã từ chối "${article.title}".`);
	}

	const kbStatus = article.kbStatus ?? "";
	return (
		<article className={styles.card}>
			<div className={styles.panelHead}>
				<div>
					<p className={styles.eyebrow}>
						{ARTICLE_CATEGORY_LABELS[article.category] ?? article.category} · {article.author?.displayName ?? "Expert"} · {formatDate(article.updatedAt ?? article.createdAt)}
					</p>
					<h2>{article.title}</h2>
				</div>
				<span className={`${styles.badge} ${kbStatus === "APPROVED" ? styles.badgeSuccess : kbStatus === "REJECTED" ? styles.badgeDanger : styles.badgeWarning}`}>
					{KB_STATUS_LABELS[kbStatus] ?? kbStatus}
				</span>
			</div>
			{article.excerpt ? <p>{article.excerpt}</p> : null}
			<div>
				<Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
					{expanded ? "Thu gọn" : "Đọc toàn văn"}
				</Button>
			</div>
			{expanded ? (
				full.isError ? (
					<InlineMessage tone="error">{moderationErrorMessage(full.error)}</InlineMessage>
				) : !full.data ? (
					<StatePanel variant="loading" rows={2} />
				) : (
					<div className={`${styles.contentQuote} whitespace-pre-line`}>{full.data.content}</div>
				)
			) : null}
			{article.kbRejectionReason ? <p className={styles.note}>Lý do từ chối: {article.kbRejectionReason}</p> : null}

			{kbStatus === "PENDING_REVIEW" ? (
				<div className={styles.reviewForm}>
					<label className={styles.reviewField}>
						<span className={styles.fieldLabel}>Lý do từ chối (bắt buộc nếu từ chối, {REASON_MIN}–{REASON_MAX} ký tự)</span>
						<textarea className={styles.textarea} maxLength={REASON_MAX} value={reason} onChange={(event) => { setReason(event.target.value); setError(null); }} placeholder="Nêu nội dung cần bổ sung hoặc chưa phù hợp…" />
					</label>
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
					<div className={styles.formActions}>
						<Button size="sm" variant="outline" disabled={pending} onClick={reject}><X data-icon="inline-start" />Từ chối</Button>
						<Button
							size="sm"
							disabled={pending}
							onClick={() => void run(() => moderationApi.approveArticle(article.id, article.version), `Đã duyệt "${article.title}" vào Knowledge Base.`)}
						>
							<CircleCheck data-icon="inline-start" />Duyệt vào Knowledge Base
						</Button>
					</div>
				</div>
			) : kbStatus === "APPROVED" ? (
				<div className={styles.formActions}>
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
					<Button
						size="sm"
						variant="outline"
						disabled={pending}
						onClick={() => void run(() => moderationApi.withdrawArticle(article.id), `Đã rút "${article.title}" khỏi Knowledge Base.`)}
					>
						{pending ? "Đang rút…" : "Rút khỏi Knowledge Base"}
					</Button>
				</div>
			) : null}
		</article>
	);
}
