"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { adminApi } from "@/lib/admin-api";
import { formatDate, formatDateOnly } from "@/lib/format";
import { DataTable, DetailSheet, Facts, formatCount, FormField, PageHeader, Pager, Section, StatusTabs } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminCount, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type ExpertApplication = {
	id: number;
	status: string;
	portfolioUrls: string[];
	experienceSummary: string;
	rejectionReason: string | null;
	reviewedAt: string | null;
	createdAt: string;
	applicant?: { accountId: number; displayName: string; email: string; accountCreatedAt: string; closedOrderCount: number };
};

const STATUS_MAP: EnumLabelMap = {
	PENDING_REVIEW: { label: "Chờ duyệt", tone: "warning" },
	APPROVED: { label: "Đã duyệt", tone: "success" },
	REJECTED: { label: "Bị từ chối", tone: "danger" },
};
const REASON_MIN = 10;
const isWebUrl = (value: string) => /^https?:\/\//i.test(value);
const nameOf = (item: ExpertApplication) => item.applicant?.displayName ?? `Hồ sơ #${item.id}`;

function ApplicationSheet({ application, onClose, onDecided }: {
	application: ExpertApplication;
	onClose: () => void;
	onDecided: (title: string, body: string) => void;
}) {
	const queryClient = useQueryClient();
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");
	const decide = useMutation({
		mutationFn: async (action: "approve" | "reject") => {
			await adminApi(`admin/expert-applications/${application.id}/${action}`, {
				method: "POST",
				body: JSON.stringify(action === "reject" ? { reason: reason.trim() } : {}),
			});
			return action;
		},
		onSuccess: async (action) => {
			if (action === "approve") {
				onDecided(`${nameOf(application)} đã là chuyên gia`, "Vai trò của tài khoản đã được nâng thành chuyên gia nhiếp ảnh.");
			} else {
				onDecided(`Đã từ chối hồ sơ của ${nameOf(application)}`, "Lý do từ chối đã được lưu vào hồ sơ.");
			}
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const pending = decide.isPending;
	const applicant = application.applicant;

	return (
		<DetailSheet
			open
			locked={pending}
			onClose={onClose}
			title={nameOf(application)}
			meta={<><EnumStatusBadge map={STATUS_MAP} value={application.status} /><span>Nộp {formatDate(application.createdAt)}</span></>}
			footer={application.status !== "PENDING_REVIEW" ? undefined : rejecting ? (
				<>
					<Button variant="outline" disabled={pending} onClick={() => setRejecting(false)}>Quay lại</Button>
					<Button variant="destructive" disabled={pending || reason.trim().length < REASON_MIN} onClick={() => decide.mutate("reject")}>
						{pending ? "Đang xử lý…" : "Từ chối hồ sơ"}
					</Button>
				</>
			) : (
				<>
					<Button variant="destructive" disabled={pending} onClick={() => { decide.reset(); setRejecting(true); }}>Từ chối…</Button>
					<Button disabled={pending} onClick={() => decide.mutate("approve")}>{pending ? "Đang xử lý…" : "Duyệt thành chuyên gia"}</Button>
				</>
			)}
		>
			{decide.isError ? <InlineMessage tone="error">{errorMessage(decide.error)}</InlineMessage> : null}
			{rejecting ? (
				<FormField label="Lý do từ chối" hint={`Người nộp sẽ đọc được lý do này. Tối thiểu ${REASON_MIN} ký tự, hiện có ${reason.trim().length}.`}>
					<textarea
						className={styles.control}
						autoFocus
						maxLength={500}
						value={reason}
						placeholder="Nêu rõ điểm chưa đạt và cách bổ sung"
						onChange={(event) => setReason(event.target.value)}
					/>
				</FormField>
			) : null}
			{application.rejectionReason ? <InlineMessage tone="error" title="Lý do từ chối">{application.rejectionReason}</InlineMessage> : null}
			<Section title="Kinh nghiệm"><p className={styles.prose}>{application.experienceSummary}</p></Section>
			<Section title="Portfolio">
				{application.portfolioUrls.length ? (
					<ul className={styles.list}>
						{application.portfolioUrls.map((url) => (
							<li key={url}>
								<span>{url}</span>
								{isWebUrl(url) ? (
									<a className={styles.textLink} href={url} target="_blank" rel="noreferrer noopener" aria-label={`Mở ${url} trong tab mới`}>
										<ExternalLink className="size-4" aria-hidden="true" />
									</a>
								) : null}
							</li>
						))}
					</ul>
				) : <p className={styles.note}>Người nộp không gửi portfolio.</p>}
			</Section>
			{applicant ? (
				<Section title="Tài khoản">
					<Facts
						items={[
							["Email", applicant.email],
							["Mã tài khoản", `#${applicant.accountId}`],
							["Tham gia từ", formatDateOnly(applicant.accountCreatedAt)],
							["Đơn đã hoàn tất", formatCount(applicant.closedOrderCount)],
							application.reviewedAt ? ["Xét duyệt lúc", formatDate(application.reviewedAt)] : null,
						]}
					/>
				</Section>
			) : null}
		</DetailSheet>
	);
}

export function ExpertApplicationsPage() {
	const [status, setStatus] = useState("PENDING_REVIEW");
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<ExpertApplication | null>(null);
	const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
	const list = useAdminQuery<ApiPage<ExpertApplication>>(`admin/expert-applications?status=${status}&page=${page}&size=20`, { keepPrevious: true });
	const counts: Record<string, number | undefined> = {
		PENDING_REVIEW: useAdminCount("admin/expert-applications?status=PENDING_REVIEW"),
		APPROVED: useAdminCount("admin/expert-applications?status=APPROVED"),
		REJECTED: useAdminCount("admin/expert-applications?status=REJECTED"),
	};

	return (
		<div className={styles.page}>
			<PageHeader title="Hồ sơ chuyên gia" description="Xác minh kinh nghiệm và portfolio trước khi nâng nhiếp ảnh gia thành chuyên gia." />
			{notice ? <InlineMessage tone="success" title={notice.title}>{notice.body}</InlineMessage> : null}
			<section className={styles.panel} aria-label="Danh sách hồ sơ chuyên gia">
				<StatusTabs
					label="Lọc theo trạng thái hồ sơ"
					value={status}
					onChange={(value) => { setStatus(value); setPage(0); }}
					items={Object.entries(STATUS_MAP).map(([value, entry]) => ({ value, label: entry.label, tone: entry.tone, count: counts[value] }))}
				/>
				<DataTable
					label="Hồ sơ chuyên gia"
					rows={list.data?.content}
					loading={list.isPending}
					stale={list.isPlaceholderData}
					error={list.error}
					onRetry={() => void list.refetch()}
					rowKey={(item) => item.id}
					selectedKey={selected?.id}
					onOpen={(item) => { setNotice(null); setSelected(item); }}
					empty={status === "PENDING_REVIEW"
						? { title: "Không còn hồ sơ chờ duyệt", description: "Hồ sơ mới sẽ xếp theo thứ tự nộp trước." }
						: { title: "Chưa có hồ sơ ở trạng thái này" }}
					columns={[
						{ header: "Người nộp", className: styles.nowrap, cell: (item) => nameOf(item) },
						{ header: "Kinh nghiệm", cell: (item) => <span className={styles.clip}>{item.experienceSummary}</span> },
						{ header: "Đơn hoàn tất", align: "end", cell: (item) => formatCount(item.applicant?.closedOrderCount) },
						{ header: "Portfolio", align: "end", cell: (item) => `${item.portfolioUrls.length} liên kết` },
						{ header: "Ngày nộp", className: styles.nowrap, cell: (item) => formatDateOnly(item.createdAt) },
						{ header: "Trạng thái", cell: (item) => <EnumStatusBadge map={STATUS_MAP} value={item.status} /> },
					]}
				/>
				<Pager result={list.data} onChange={setPage} noun="hồ sơ" />
			</section>
			{selected ? (
				<ApplicationSheet
					key={selected.id}
					application={selected}
					onClose={() => setSelected(null)}
					onDecided={(title, body) => { setSelected(null); setNotice({ title, body }); }}
				/>
			) : null}
		</div>
	);
}
