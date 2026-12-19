"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaThumbnailGallery } from "@/components/shared/media/media-thumbnail-gallery";
import { formatDate } from "@/lib/format";
import {
	AUTHOR_SANCTIONS,
	CONTENT_STATUS_LABELS,
	DECISION_LABELS,
	MODERATION_DECISIONS,
	SANCTION_LABELS,
	TARGET_LABELS,
	VIOLATION_LABELS,
	moderationApi,
	moderationErrorMessage,
	moderationQueryKeys,
	type AuthorSanction,
	type ModerationAction,
	type ModerationDecision,
	type ModerationQueueItem,
} from "@/lib/moderation-api";
import { ReporterReportsDialog } from "./reporter-reports-dialog";
import styles from "../moderator-workspace.module.css";

const REASON_MIN = 10;
const REASON_MAX = 500;

function itemKey(item: { targetType: string; targetId: number }) {
	return `${item.targetType}:${item.targetId}`;
}

/** UC50: content grouped by open reports, highest weighted score first. */
export function ReportsQueue() {
	const [targetType, setTargetType] = useState("");
	const [violationType, setViolationType] = useState("");
	const [minReports, setMinReports] = useState(1);
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<string | null>(null);

	const params = {
		targetType: targetType || undefined,
		violationType: violationType || undefined,
		minReports,
		page,
	};
	const queue = useQuery({
		queryKey: moderationQueryKeys.queue(params),
		queryFn: () => moderationApi.queue(params),
		placeholderData: keepPreviousData,
	});

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Kiểm duyệt · Báo cáo</p>
					<h1>Hàng đợi báo cáo nội dung</h1>
					<p>Nội dung được gom theo báo cáo đang mở, điểm ưu tiên cao xếp trước.</p>
				</div>
			</header>
			<section className={styles.panel}>
				<div className={styles.panelHead}>
					<div>
						<h2>Nội dung bị báo cáo</h2>
						<p>{queue.data ? `${queue.data.totalElements} nội dung đang chờ xử lý` : "Đang tải…"}</p>
					</div>
					<ClipboardList aria-hidden="true" />
				</div>
				<div className={styles.toolbar}>
					<div className={styles.toolbarGroup}>
						<label className="sr-only" htmlFor="report-target">Lọc loại nội dung</label>
						<select
							className={styles.select}
							id="report-target"
							value={targetType}
							onChange={(event) => { setTargetType(event.target.value); setPage(0); }}
						>
							<option value="">Tất cả nội dung</option>
							{Object.entries(TARGET_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
						</select>
						<label className="sr-only" htmlFor="report-violation">Lọc vi phạm</label>
						<select
							className={styles.select}
							id="report-violation"
							value={violationType}
							onChange={(event) => { setViolationType(event.target.value); setPage(0); }}
						>
							<option value="">Mọi loại vi phạm</option>
							{Object.entries(VIOLATION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
						</select>
						<label className="sr-only" htmlFor="report-min">Số báo cáo tối thiểu</label>
						<select
							className={styles.select}
							id="report-min"
							value={minReports}
							onChange={(event) => { setMinReports(Number(event.target.value)); setPage(0); }}
						>
							{[1, 2, 3, 5].map((count) => <option key={count} value={count}>Từ {count} báo cáo</option>)}
						</select>
					</div>
				</div>
				{queue.isError ? (
					<StatePanel
						variant="error"
						title="Không tải được hàng đợi"
						description={moderationErrorMessage(queue.error)}
						onRetry={() => void queue.refetch()}
					/>
				) : !queue.data ? (
					<StatePanel variant="loading" rows={4} label="Đang tải hàng đợi…" />
				) : queue.data.content.length === 0 ? (
					<p className={styles.empty}>Không có nội dung nào chờ xử lý với bộ lọc này.</p>
				) : (
					<div className={styles.reportList} aria-busy={queue.isFetching}>
						{queue.data.content.map((item) => {
							const key = itemKey(item);
							const open = selected === key;
							return (
								<div key={key}>
									<button
										type="button"
										className={styles.reportRow}
										aria-expanded={open}
										onClick={() => setSelected(open ? null : key)}
									>
										<span className={styles.reportCopy}>
											<strong>{item.excerpt || `${TARGET_LABELS[item.targetType] ?? item.targetType} #${item.targetId}`}</strong>
											<small>
												{TARGET_LABELS[item.targetType] ?? item.targetType} #{item.targetId} · {item.author?.displayName ?? "Ẩn danh"} ·{" "}
												{violationSummary(item)}
											</small>
										</span>
										<span className={`${styles.badge} ${styles.badgeWarning}`}>
											{item.openReportCount} báo cáo
										</span>
									</button>
									{open ? <TargetReview item={item} onDecided={() => setSelected(null)} /> : null}
								</div>
							);
						})}
					</div>
				)}
				{queue.data && (page > 0 || queue.data.hasNext) ? (
					<div className={styles.formActions}>
						<Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
						<Button variant="outline" size="sm" disabled={!queue.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
					</div>
				) : null}
			</section>
		</main>
	);
}

function violationSummary(item: ModerationQueueItem) {
	const entries = Object.entries(item.violationTypes ?? {});
	if (!entries.length) return `Báo cáo gần nhất ${formatDate(item.lastReportedAt)}`;
	return entries.map(([type, count]) => `${VIOLATION_LABELS[type] ?? type} (${count})`).join(", ");
}

function TargetReview({ item, onDecided }: { item: ModerationQueueItem; onDecided: () => void }) {
	const queryClient = useQueryClient();
	const [decision, setDecision] = useState<ModerationDecision>("KEEP");
	const [sanction, setSanction] = useState<AuthorSanction>("NONE");
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [reporterId, setReporterId] = useState<{ id: number; name: string } | null>(null);

	const detail = useQuery({
		queryKey: moderationQueryKeys.target(item.targetType, item.targetId),
		queryFn: () => moderationApi.target(item.targetType, item.targetId),
	});

	async function submit() {
		if (!detail.data) return;
		const text = reason.trim();
		if (decision !== "KEEP" && (text.length < REASON_MIN || text.length > REASON_MAX)) {
			setError(`Lý do ẩn hoặc gỡ cần từ ${REASON_MIN} đến ${REASON_MAX} ký tự.`);
			return;
		}
		setPending(true);
		setError(null);
		try {
			await moderationApi.decide(item.targetType, item.targetId, {
				decision,
				reason: text || undefined,
				authorSanction: sanction,
				contentRevision: detail.data.contentRevision,
			});
			await queryClient.invalidateQueries({ queryKey: ["moderation"] });
			onDecided();
		} catch (cause) {
			setError(moderationErrorMessage(cause));
			if (cause instanceof Error) void detail.refetch();
		} finally {
			setPending(false);
		}
	}

	if (detail.isError) {
		return (
			<section className={styles.reportDetails}>
				<StatePanel variant="error" title="Không tải được nội dung" description={moderationErrorMessage(detail.error)} onRetry={() => void detail.refetch()} />
			</section>
		);
	}
	if (!detail.data) {
		return <section className={styles.reportDetails}><StatePanel variant="loading" rows={3} label="Đang tải nội dung…" /></section>;
	}

	const data = detail.data;
	const author = data.author;
	return (
		<section className={styles.reportDetails} aria-label={`Chi tiết ${TARGET_LABELS[data.targetType] ?? data.targetType} #${data.targetId}`}>
			<div className={styles.detailGrid}>
				<div className={styles.detailField}>
					<span>Trạng thái nội dung</span>
					<strong>{CONTENT_STATUS_LABELS[data.contentStatus ?? ""] ?? data.contentStatus ?? "—"}</strong>
				</div>
				<div className={styles.detailField}>
					<span>Tác giả</span>
					<strong>
						{author?.displayName ?? "—"}
						{author?.sanctionsLast90Days
							? ` · 90 ngày: ${author.sanctionsLast90Days.warnings ?? 0} cảnh cáo, ${author.sanctionsLast90Days.locks ?? 0} lần khoá`
							: ""}
					</strong>
				</div>
				{author?.activeSuspensionUntil ? (
					<div className={styles.detailField}><span>Đang bị khoá đến</span><strong>{formatDate(author.activeSuspensionUntil)}</strong></div>
				) : null}
				{author?.suggestedSanction ? (
					<div className={styles.detailField}><span>Biện pháp gợi ý</span><strong>{SANCTION_LABELS[author.suggestedSanction] ?? author.suggestedSanction}</strong></div>
				) : null}
			</div>

			<div className={styles.detailField}>
				<span>Nội dung bị báo cáo</span>
				<blockquote className={styles.contentQuote}>{data.content?.text || "(Không có văn bản)"}</blockquote>
				{data.content?.imageUrls?.length ? (
					<MediaThumbnailGallery
						items={data.content.imageUrls.map((url, index) => ({ key: url, src: url, alt: `Ảnh ${index + 1}`, title: `Ảnh ${index + 1}` }))}
					/>
				) : null}
			</div>
			{data.context?.postExcerpt || data.context?.labName ? (
				<div className={styles.detailField}>
					<span>Ngữ cảnh</span>
					<strong>
						{data.context.postExcerpt ? `Bài gốc: ${data.context.postExcerpt}` : null}
						{data.context.labName ? `Lab: ${data.context.labName}${data.context.rating ? ` · ${data.context.rating} sao` : ""}` : null}
					</strong>
					{data.context.labReply ? <small>Lab trả lời: {data.context.labReply}</small> : null}
				</div>
			) : null}

			<div className={styles.detailField}>
				<span>Báo cáo đang mở ({data.openReports.length})</span>
				<ul className="grid gap-2">
					{data.openReports.map((report) => (
						<li key={report.id} className={styles.historyItem}>
							<strong>{VIOLATION_LABELS[report.violationType] ?? report.violationType} · {formatDate(report.createdAt)}</strong>
							<small>
								{report.reporter?.displayName ?? "Người dùng"}
								{report.reporter?.weight != null ? ` · trọng số ${report.reporter.weight}` : ""}
								{report.reporter?.dismissedLast90Days ? ` · ${report.reporter.dismissedLast90Days} báo cáo bị bác trong 90 ngày` : ""}
							</small>
							{report.description ? <small>{report.description}</small> : null}
							{report.reporter?.accountId ? (
								<div>
									<Button
										size="xs"
										variant="ghost"
										onClick={() => setReporterId({ id: report.reporter!.accountId!, name: report.reporter?.displayName ?? "Người dùng" })}
									>
										Xem các báo cáo của người này
									</Button>
								</div>
							) : null}
						</li>
					))}
				</ul>
			</div>

			<div className={styles.reviewForm}>
				<div className={styles.formRow}>
					<label className={styles.reviewField}>
						<span className={styles.fieldLabel}>Quyết định</span>
						<select className={styles.select} value={decision} onChange={(event) => { setDecision(event.target.value as ModerationDecision); setError(null); }}>
							{MODERATION_DECISIONS.map((value) => <option key={value} value={value}>{DECISION_LABELS[value]}</option>)}
						</select>
					</label>
					<label className={styles.reviewField}>
						<span className={styles.fieldLabel}>Biện pháp với tác giả</span>
						<select className={styles.select} value={sanction} onChange={(event) => setSanction(event.target.value as AuthorSanction)}>
							{AUTHOR_SANCTIONS.map((value) => <option key={value} value={value}>{SANCTION_LABELS[value]}</option>)}
						</select>
					</label>
				</div>
				<label className={styles.reviewField}>
					<span className={styles.fieldLabel}>
						Lý do quyết định {decision !== "KEEP" ? `(bắt buộc, ${REASON_MIN}–${REASON_MAX} ký tự)` : "(tuỳ chọn)"}
					</span>
					<textarea
						className={styles.textarea}
						maxLength={REASON_MAX}
						value={reason}
						onChange={(event) => { setReason(event.target.value); setError(null); }}
						placeholder={decision === "KEEP" ? "Ghi chú xử lý…" : "Nêu căn cứ ẩn hoặc gỡ nội dung…"}
					/>
				</label>
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				<div className={styles.formActions}>
					<Button variant="outline" disabled={pending} onClick={onDecided}>Đóng</Button>
					<Button disabled={pending} onClick={() => void submit()}>{pending ? "Đang ghi nhận…" : "Ghi nhận quyết định"}</Button>
				</div>
			</div>

			{data.history.length ? <ModerationHistory actions={data.history} onRestored={() => void detail.refetch()} /> : null}
			{reporterId ? (
				<ReporterReportsDialog accountId={reporterId.id} name={reporterId.name} onClose={() => setReporterId(null)} />
			) : null}
		</section>
	);
}

function ModerationHistory({ actions, onRestored }: { actions: ModerationAction[]; onRestored: () => void }) {
	const queryClient = useQueryClient();
	const [restoring, setRestoring] = useState<number | null>(null);
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const reverted = new Set(actions.map((action) => action.revertsActionId).filter(Boolean));

	async function restore(actionId: number) {
		const text = reason.trim();
		if (!text) {
			setError("Vui lòng nhập lý do hoàn tác.");
			return;
		}
		setPending(true);
		setError(null);
		try {
			await moderationApi.restore(actionId, text);
			setRestoring(null);
			setReason("");
			await queryClient.invalidateQueries({ queryKey: ["moderation", "queue"] });
			onRestored();
		} catch (cause) {
			setError(moderationErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<div className={styles.detailField}>
			<span>Lịch sử xử lý</span>
			<ul className="grid gap-2">
				{actions.map((action) => {
					const canRestore = (action.decision === "HIDE" || action.decision === "REMOVE") && !reverted.has(action.id);
					return (
						<li key={action.id} className={styles.historyItem}>
							<strong>
								{DECISION_LABELS[action.decision] ?? action.decision} · {formatDate(action.createdAt)} · {action.moderator?.displayName ?? "Moderator"}
							</strong>
							<small>
								{action.reason || "Không có ghi chú"}
								{action.appliedSanction && action.appliedSanction !== "NONE" ? ` · ${SANCTION_LABELS[action.appliedSanction] ?? action.appliedSanction}` : ""}
								{action.escalated ? " · đã nâng mức" : ""}
							</small>
							{canRestore && restoring !== action.id ? (
								<div><Button size="xs" variant="outline" onClick={() => { setRestoring(action.id); setError(null); }}>Hoàn tác</Button></div>
							) : null}
							{restoring === action.id ? (
								<div className={styles.reviewForm}>
									<label className={styles.reviewField}>
										<span className={styles.fieldLabel}>Lý do hoàn tác (tối đa {REASON_MAX} ký tự)</span>
										<textarea className={styles.textarea} maxLength={REASON_MAX} value={reason} onChange={(event) => setReason(event.target.value)} />
									</label>
									{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
									<div className={styles.formActions}>
										<Button size="sm" variant="ghost" disabled={pending} onClick={() => setRestoring(null)}>Huỷ</Button>
										<Button size="sm" disabled={pending} onClick={() => void restore(action.id)}>{pending ? "Đang hoàn tác…" : "Xác nhận hoàn tác"}</Button>
									</div>
								</div>
							) : null}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
