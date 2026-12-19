"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { expertApi, expertErrorMessage, expertQueryKeys, type ExpertApplication } from "@/lib/expert-api";
import { formatDate } from "@/lib/format";
import styles from "./admin-pages.module.css";

const STATUS_OPTIONS = [
	{ value: "PENDING_REVIEW", label: "Chờ duyệt" },
	{ value: "APPROVED", label: "Đã duyệt" },
	{ value: "REJECTED", label: "Từ chối" },
	{ value: "", label: "Tất cả" },
];
const STATUS_LABELS: Record<string, string> = { PENDING_REVIEW: "Chờ duyệt", APPROVED: "Đã duyệt", REJECTED: "Từ chối" };
const REASON_MAX = 500;

/** UC10: admin reviews applications to upgrade a Photographer to Expert. */
export function ExpertApplicationsPage() {
	const [status, setStatus] = useState("PENDING_REVIEW");
	const [page, setPage] = useState(0);
	const [selectedId, setSelectedId] = useState<number | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const query = useQuery({
		queryKey: expertQueryKeys.adminApplications(status, page),
		queryFn: () => expertApi.adminApplications(status, page),
		placeholderData: keepPreviousData,
	});

	return (
		<div className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Vận hành FPT-Film</p>
					<h1>Duyệt hồ sơ chuyên gia</h1>
					<p>Xem kinh nghiệm và portfolio trước khi nâng tài khoản Photographer lên Expert.</p>
				</div>
			</header>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<section className={styles.panel} aria-labelledby="expert-queue-title">
				<div className={styles.panelHeader}>
					<div>
						<h2 id="expert-queue-title">Hồ sơ đăng ký</h2>
						<p>{query.data ? `${query.data.totalElements} hồ sơ` : "Đang tải…"}</p>
					</div>
				</div>
				<div className={styles.tools}>
					<select
						className={styles.select}
						aria-label="Lọc trạng thái"
						value={status}
						onChange={(event) => { setStatus(event.target.value); setPage(0); }}
					>
						{STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
					</select>
				</div>
				{query.isError ? (
					<StatePanel variant="error" title="Không tải được hồ sơ" description={expertErrorMessage(query.error)} onRetry={() => void query.refetch()} />
				) : !query.data ? (
					<StatePanel variant="loading" rows={4} />
				) : (
					<div className={styles.tableWrap}>
						<table className={styles.table}>
							<thead><tr><th>Mã</th><th>Người đăng ký</th><th>Ngày gửi</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
							<tbody>
								{query.data.content.map((application) => (
									<tr key={application.id}>
										<td>#{application.id}</td>
										<td>{application.applicant?.displayName ?? "—"}<small>{application.applicant?.email ?? ""}</small></td>
										<td>{formatDate(application.createdAt)}</td>
										<td><StatusBadge status={application.status} /></td>
										<td><Button size="sm" variant="outline" onClick={() => setSelectedId(application.id)}>Chi tiết</Button></td>
									</tr>
								))}
								{query.data.content.length === 0 ? <tr><td colSpan={5} className={styles.empty}>Không có hồ sơ nào.</td></tr> : null}
							</tbody>
						</table>
					</div>
				)}
				{query.data && (page > 0 || query.data.hasNext) ? (
					<div className={styles.formActions}>
						<Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Trang trước</Button>
						<Button size="sm" variant="outline" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>Trang sau</Button>
					</div>
				) : null}
			</section>
			{selectedId != null ? (
				<ApplicationDialog
					id={selectedId}
					onClose={() => setSelectedId(null)}
					onDecided={(message) => { setNotice(message); setSelectedId(null); }}
				/>
			) : null}
		</div>
	);
}

function StatusBadge({ status }: { status: string }) {
	const tone = status === "PENDING_REVIEW" ? styles.badgeWarning : status === "APPROVED" ? styles.badgeSuccess : styles.badgeDanger;
	return <span className={`${styles.badge} ${tone}`}>{STATUS_LABELS[status] ?? status}</span>;
}

function ApplicationDialog({ id, onClose, onDecided }: { id: number; onClose: () => void; onDecided: (message: string) => void }) {
	const queryClient = useQueryClient();
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const detail = useQuery({ queryKey: ["admin", "expert-application", id], queryFn: () => expertApi.adminApplication(id) });

	async function decide(action: () => Promise<ExpertApplication>, message: string) {
		setPending(true);
		setError(null);
		try {
			await action();
			await queryClient.invalidateQueries({ queryKey: ["admin", "expert-applications"] });
			onDecided(message);
		} catch (cause) {
			setError(expertErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	function reject() {
		const text = reason.trim();
		if (!text) {
			setError("Cần ghi lý do từ chối hồ sơ.");
			return;
		}
		void decide(() => expertApi.rejectApplication(id, text), "Đã từ chối hồ sơ.");
	}

	const data = detail.data;
	return (
		<div className={styles.overlay} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) onClose(); }}>
			<section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="expert-application-title">
				{detail.isError ? (
					<StatePanel variant="error" title="Không tải được hồ sơ" description={expertErrorMessage(detail.error)} onRetry={() => void detail.refetch()} />
				) : !data ? (
					<StatePanel variant="loading" rows={3} />
				) : (
					<>
						<div>
							<p className={styles.eyebrow}>Hồ sơ #{data.id}</p>
							<h2 id="expert-application-title">{data.applicant?.displayName ?? "Người đăng ký"}</h2>
						</div>
						<div className={styles.details}>
							<div className={styles.detailLine}><span>Trạng thái</span><strong><StatusBadge status={data.status} /></strong></div>
							{data.applicant?.email ? <div className={styles.detailLine}><span>Email</span><strong>{data.applicant.email}</strong></div> : null}
							<div className={styles.detailLine}><span>Ngày gửi</span><strong>{formatDate(data.createdAt)}</strong></div>
							{data.applicant?.accountCreatedAt ? <div className={styles.detailLine}><span>Tạo tài khoản</span><strong>{formatDate(data.applicant.accountCreatedAt)}</strong></div> : null}
							{data.applicant?.closedOrderCount != null ? <div className={styles.detailLine}><span>Đơn đã hoàn tất</span><strong>{data.applicant.closedOrderCount}</strong></div> : null}
							<div className={styles.detailLine}><span>Kinh nghiệm</span><strong className="whitespace-pre-line">{data.experienceSummary ?? "—"}</strong></div>
							<div className={styles.detailLine}>
								<span>Portfolio</span>
								<strong className="grid gap-1">
									{data.portfolioUrls.map((url) => (
										<a key={url} className={styles.inlineLink} href={url} target="_blank" rel="noopener noreferrer">{url}</a>
									))}
								</strong>
							</div>
							{data.rejectionReason ? <div className={styles.detailLine}><span>Lý do từ chối</span><strong>{data.rejectionReason}</strong></div> : null}
							{data.reviewedAt ? <div className={styles.detailLine}><span>Ngày xử lý</span><strong>{formatDate(data.reviewedAt)}</strong></div> : null}
						</div>
						{data.status === "PENDING_REVIEW" ? (
							<div className={styles.fieldLabel}>
								<label htmlFor="expert-rejection-reason">Lý do từ chối (bắt buộc nếu từ chối)</label>
								<textarea
									id="expert-rejection-reason"
									className={styles.field}
									maxLength={REASON_MAX}
									value={reason}
									onChange={(event) => { setReason(event.target.value); setError(null); }}
									placeholder="Nêu nội dung cần bổ sung hoặc chưa đạt…"
								/>
							</div>
						) : null}
						{error ? <FieldError>{error}</FieldError> : null}
					</>
				)}
				<div className={styles.formActions}>
					<Button variant="outline" disabled={pending} onClick={onClose}>Đóng</Button>
					{data?.status === "PENDING_REVIEW" ? (
						<>
							<Button variant="destructive" disabled={pending} onClick={reject}>Từ chối</Button>
							<Button disabled={pending} onClick={() => void decide(() => expertApi.approveApplication(id), "Đã duyệt hồ sơ. Tài khoản được nâng lên Expert.")}>
								{pending ? "Đang xử lý…" : "Duyệt & nâng cấp Expert"}
							</Button>
						</>
					) : null}
				</div>
			</section>
		</div>
	);
}
