"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { formatDate } from "@/lib/format";
import {
	TARGET_LABELS,
	VIOLATION_LABELS,
	moderationApi,
	moderationErrorMessage,
	moderationQueryKeys,
} from "@/lib/moderation-api";
import styles from "../moderator-workspace.module.css";

const STATUS_LABELS: Record<string, string> = { OPEN: "Đang mở", DISMISSED: "Đã bác", ACTIONED: "Đã xử lý" };
const MAX_RANGE_DAYS = 7;
const DAY_MS = 86_400_000;

/** `datetime-local` value in the browser's time zone. */
function localInput(date: Date) {
	const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
	return shifted.toISOString().slice(0, 16);
}

/** UH-29: a reporter's history, and dismissing their open reports within a window of at most 7 days. */
export function ReporterReportsDialog({ accountId, name, onClose }: { accountId: number; name: string; onClose: () => void }) {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(0);
	const [from, setFrom] = useState(() => localInput(new Date(Date.now() - MAX_RANGE_DAYS * DAY_MS)));
	const [to, setTo] = useState(() => localInput(new Date()));
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const reports = useQuery({
		queryKey: [...moderationQueryKeys.reporter(accountId), page],
		queryFn: () => moderationApi.reporterReports(accountId, page),
		placeholderData: keepPreviousData,
	});

	async function dismiss() {
		const start = new Date(from);
		const end = new Date(to);
		if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
			setError("Khoảng thời gian không hợp lệ.");
			return;
		}
		if (end.getTime() - start.getTime() > MAX_RANGE_DAYS * DAY_MS) {
			setError(`Chỉ bác được báo cáo trong tối đa ${MAX_RANGE_DAYS} ngày.`);
			return;
		}
		if (!reason.trim()) {
			setError("Vui lòng nhập lý do.");
			return;
		}
		setPending(true);
		setError(null);
		setNotice(null);
		try {
			const result = await moderationApi.bulkDismiss({
				reporterAccountId: accountId,
				from: start.toISOString(),
				to: end.toISOString(),
				reason: reason.trim(),
			});
			setNotice(`Đã bác ${result.dismissedCount} báo cáo.`);
			setReason("");
			await queryClient.invalidateQueries({ queryKey: ["moderation"] });
		} catch (cause) {
			setError(moderationErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open onOpenChange={(next) => { if (!next && !pending) onClose(); }}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Báo cáo của {name}</DialogTitle>
					<DialogDescription>Dùng khi một người gửi nhiều báo cáo không có căn cứ.</DialogDescription>
				</DialogHeader>
				{reports.isError ? (
					<StatePanel variant="error" title="Không tải được báo cáo" description={moderationErrorMessage(reports.error)} onRetry={() => void reports.refetch()} />
				) : !reports.data ? (
					<StatePanel variant="loading" rows={3} />
				) : reports.data.content.length === 0 ? (
					<p className={styles.empty}>Người này chưa gửi báo cáo nào.</p>
				) : (
					<ul className="grid gap-2">
						{reports.data.content.map((report) => (
							<li key={report.id} className={styles.historyItem}>
								<strong>
									{TARGET_LABELS[report.targetType] ?? report.targetType} #{report.targetId} · {VIOLATION_LABELS[report.violationType] ?? report.violationType}
								</strong>
								<small>
									{STATUS_LABELS[report.status] ?? report.status} · {formatDate(report.createdAt)}
									{report.excerpt ? ` · ${report.excerpt}` : ""}
								</small>
							</li>
						))}
					</ul>
				)}
				{reports.data && (page > 0 || reports.data.hasNext) ? (
					<div className={styles.formActions}>
						<Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
						<Button size="sm" variant="outline" disabled={!reports.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
					</div>
				) : null}

				<div className={styles.reviewForm}>
					<strong>Bác mọi báo cáo đang mở trong khoảng thời gian</strong>
					<div className={styles.formRow}>
						<label className={styles.reviewField}>
							<span className={styles.fieldLabel}>Từ</span>
							<input type="datetime-local" className={styles.search} value={from} onChange={(event) => setFrom(event.target.value)} />
						</label>
						<label className={styles.reviewField}>
							<span className={styles.fieldLabel}>Đến</span>
							<input type="datetime-local" className={styles.search} value={to} onChange={(event) => setTo(event.target.value)} />
						</label>
					</div>
					<label className={styles.reviewField}>
						<span className={styles.fieldLabel}>Lý do (tối đa 500 ký tự)</span>
						<textarea className={styles.textarea} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
					</label>
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
					{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
					<div className={styles.formActions}>
						<Button variant="ghost" disabled={pending} onClick={onClose}>Đóng</Button>
						<Button variant="destructive" disabled={pending} onClick={() => void dismiss()}>
							{pending ? "Đang bác…" : "Bác các báo cáo này"}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
