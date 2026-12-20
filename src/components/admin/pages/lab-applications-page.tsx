"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SecureFileViewer } from "@/components/shared/media/secure-file-viewer";
import { LAB_APPLICATION_STATUS_MAP, labApplicationStatusLabel } from "@/components/shared/status/labels";
import { LabApplicationStatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate, formatDateOnly, formatFileSize } from "@/lib/format";
import { DataTable, DetailSheet, Facts, FormField, PageHeader, Pager, Section, StatusTabs } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminCount, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type LabApplication = {
	id: number;
	applicationCode: string;
	labName: string;
	taxCode: string;
	addressLine?: string;
	district: string;
	province: string;
	contactEmail: string;
	contactPhone: string;
	status: string;
	isDuplicateSuspected: boolean;
	rejectionReason?: string | null;
	reviewedAt?: string | null;
	version?: number;
	serviceTypeIds?: number[];
	filmProcessIds?: number[];
	filmFormatIds?: number[];
	documents?: { id?: number; fileName?: string; sizeBytes?: number; url?: string }[];
	createdAt: string;
};
type CatalogName = { id: number; displayName: string };

const STATUSES = ["PENDING_REVIEW", "AWAITING_INFORMATION", "APPROVED", "REJECTED"];
const REASON_MIN = 10;
const REASON_MAX = 500;

function CatalogNames({ path, ids }: { path: string; ids?: number[] }) {
	const catalog = useAdminQuery<CatalogName[]>(`${path}/all`);
	if (!ids?.length) return "—";
	if (!catalog.data) return catalog.isError ? `${ids.length} mục` : "Đang tải…";
	return ids.map((id) => catalog.data.find((item) => item.id === id)?.displayName ?? `#${id}`).join(", ");
}

function ApplicationSheet({ id, onClose, onDecided }: {
	id: number;
	onClose: () => void;
	onDecided: (title: string, body: string) => void;
}) {
	const queryClient = useQueryClient();
	const query = useAdminQuery<LabApplication>(`admin/lab-applications/${id}`);
	const application = query.data;
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");
	const [accountEmail, setAccountEmail] = useState("");
	const decide = useMutation({
		mutationFn: async (action: "approve" | "reject") => {
			if (application?.version == null) throw new Error("Hồ sơ thiếu phiên bản. Đóng và mở lại chi tiết trước khi xét duyệt.");
			await adminApi(`admin/lab-applications/${application.id}/${action}`, {
				method: "POST",
				body: JSON.stringify(action === "approve"
					? { version: application.version, accountEmail: accountEmail.trim() || null }
					: { version: application.version, reason: reason.trim() }),
			});
			return action;
		},
		onSuccess: async (action) => {
			if (!application) return;
			if (action === "approve") {
				onDecided(
					`Đã duyệt ${application.labName}`,
					`Tài khoản chủ lab đã được tạo cho ${accountEmail.trim() || application.contactEmail}. Báo chủ lab kiểm tra email này để đăng nhập.`,
				);
			} else {
				onDecided(`Đã từ chối ${application.labName}`, "Người nộp tra cứu được kết quả và lý do bằng mã hồ sơ.");
			}
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const open = application && application.status !== "APPROVED" && application.status !== "REJECTED";
	const pending = decide.isPending;

	return (
		<DetailSheet
			open
			locked={pending}
			onClose={onClose}
			title={application?.labName ?? "Chi tiết hồ sơ"}
			meta={application ? (
				<>
					<LabApplicationStatusBadge value={application.status} />
					<span>{application.applicationCode}, nộp {formatDate(application.createdAt)}</span>
				</>
			) : undefined}
			footer={open ? (
				rejecting ? (
					<>
						<Button variant="outline" disabled={pending} onClick={() => setRejecting(false)}>Quay lại</Button>
						<Button variant="destructive" disabled={pending || reason.trim().length < REASON_MIN} onClick={() => decide.mutate("reject")}>
							{pending ? "Đang xử lý…" : "Từ chối hồ sơ"}
						</Button>
					</>
				) : (
					<>
						<Button variant="destructive" disabled={pending} onClick={() => { decide.reset(); setRejecting(true); }}>Từ chối…</Button>
						<Button disabled={pending} onClick={() => decide.mutate("approve")}>{pending ? "Đang xử lý…" : "Duyệt hồ sơ"}</Button>
					</>
				)
			) : undefined}
		>
			{query.isError ? (
				<StatePanel variant="error" title="Không tải được hồ sơ" description={errorMessage(query.error)} onRetry={() => void query.refetch()} />
			) : !application ? (
				<StatePanel variant="loading" rows={6} />
			) : (
				<>
					{decide.isError ? <InlineMessage tone="error">{errorMessage(decide.error)}</InlineMessage> : null}
					{rejecting ? (
						<FormField label="Lý do từ chối" hint={`Người nộp sẽ đọc được lý do này. Tối thiểu ${REASON_MIN} ký tự, hiện có ${reason.trim().length}.`}>
							<textarea
								className={styles.control}
								autoFocus
								maxLength={REASON_MAX}
								value={reason}
								placeholder="Nêu rõ điểm chưa đạt và cách bổ sung"
								onChange={(event) => setReason(event.target.value)}
							/>
						</FormField>
					) : null}
					{application.isDuplicateSuspected ? (
						<InlineMessage tone="warning" title="Có thể trùng hồ sơ khác">
							Mã số thuế hoặc địa chỉ đã xuất hiện ở hồ sơ khác. Đối chiếu trước khi duyệt.
						</InlineMessage>
					) : null}
					{application.rejectionReason ? <InlineMessage tone="error" title="Lý do từ chối">{application.rejectionReason}</InlineMessage> : null}
					<Section title="Cơ sở">
						<Facts
							items={[
								["Mã số thuế", application.taxCode],
								["Địa chỉ", [application.addressLine, application.district, application.province].filter(Boolean).join(", ")],
								["Email liên hệ", application.contactEmail],
								["Điện thoại", application.contactPhone],
								application.reviewedAt ? ["Xét duyệt lúc", formatDate(application.reviewedAt)] : null,
							]}
						/>
					</Section>
					<Section title="Năng lực dịch vụ">
						<Facts
							items={[
								["Dịch vụ", <CatalogNames key="services" path="service-types" ids={application.serviceTypeIds} />],
								["Quy trình tráng", <CatalogNames key="processes" path="film-processes" ids={application.filmProcessIds} />],
								["Khổ phim", <CatalogNames key="formats" path="film-formats" ids={application.filmFormatIds} />],
							]}
						/>
					</Section>
					<Section title="Giấy tờ đính kèm">
						{application.documents?.length ? (
							<ul className={styles.list}>
								{application.documents.map((document, index) => (
									<li key={document.id ?? index}>
										<span>
											{document.fileName ?? `Tài liệu ${index + 1}`}
											{document.sizeBytes ? <small>{formatFileSize(document.sizeBytes)}</small> : null}
										</span>
										{document.url ? (
											<SecureFileViewer url={document.url} title={document.fileName ?? "Tài liệu hồ sơ"} label="Xem" />
										) : <small>Không có liên kết</small>}
									</li>
								))}
							</ul>
						) : <p className={styles.note}>Hồ sơ không có giấy tờ đính kèm.</p>}
					</Section>
					{open && !rejecting ? (
						<Section title="Tài khoản chủ lab">
							<FormField label="Email đăng nhập" hint={`Để trống thì dùng email liên hệ ${application.contactEmail}.`}>
								<input
									className={styles.control}
									type="email"
									value={accountEmail}
									placeholder={application.contactEmail}
									onChange={(event) => setAccountEmail(event.target.value)}
								/>
							</FormField>
						</Section>
					) : null}
				</>
			)}
		</DetailSheet>
	);
}

export function LabApplicationsPage() {
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(0);
	const [openId, setOpenId] = useState<number | null>(null);
	const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
	const params = new URLSearchParams({ page: String(page), size: "20", sort: "createdAt,desc" });
	if (status) params.set("status", status);
	const list = useAdminQuery<ApiPage<LabApplication>>(`admin/lab-applications?${params}`, { keepPrevious: true });
	const total = useAdminCount("admin/lab-applications");
	const counts: Record<string, number | undefined> = {
		PENDING_REVIEW: useAdminCount("admin/lab-applications?status=PENDING_REVIEW"),
		AWAITING_INFORMATION: useAdminCount("admin/lab-applications?status=AWAITING_INFORMATION"),
		APPROVED: useAdminCount("admin/lab-applications?status=APPROVED"),
		REJECTED: useAdminCount("admin/lab-applications?status=REJECTED"),
	};

	return (
		<div className={styles.page}>
			<PageHeader title="Hồ sơ Film Lab" description="Kiểm tra giấy tờ và năng lực của cơ sở trước khi cho mở lab trên FPT-Film." />
			{notice ? <InlineMessage tone="success" title={notice.title}>{notice.body}</InlineMessage> : null}
			<section className={styles.panel} aria-label="Danh sách hồ sơ Film Lab">
				<StatusTabs
					label="Lọc theo trạng thái hồ sơ"
					value={status}
					onChange={(value) => { setStatus(value); setPage(0); }}
					items={[
						{ value: "", label: "Tất cả", count: total },
						...STATUSES.map((value) => ({
							value,
							label: labApplicationStatusLabel(value),
							tone: LAB_APPLICATION_STATUS_MAP[value].tone,
							count: counts[value],
						})),
					]}
				/>
				<DataTable
					label="Hồ sơ Film Lab"
					rows={list.data?.content}
					loading={list.isPending}
					stale={list.isPlaceholderData}
					error={list.error}
					onRetry={() => void list.refetch()}
					rowKey={(item) => item.id}
					selectedKey={openId}
					onOpen={(item) => { setNotice(null); setOpenId(item.id); }}
					empty={status
						? { title: `Không có hồ sơ “${labApplicationStatusLabel(status)}”`, description: "Chọn trạng thái khác để xem." }
						: { title: "Chưa có hồ sơ nào", description: "Hồ sơ gửi từ trang mở lab sẽ hiện ở đây để bạn xét duyệt." }}
					columns={[
						{ header: "Film Lab", cell: (item) => item.labName },
						{ header: "Khu vực", cell: (item) => `${item.district}, ${item.province}` },
						{ header: "Liên hệ", cell: (item) => <>{item.contactEmail}<small>{item.contactPhone}</small></> },
						{
							header: "Mã số thuế",
							cell: (item) => <>{item.taxCode}{item.isDuplicateSuspected ? <small className={styles.warnText}>Có thể trùng</small> : null}</>,
						},
						{ header: "Ngày nộp", className: styles.nowrap, cell: (item) => formatDateOnly(item.createdAt) },
						{ header: "Trạng thái", cell: (item) => <LabApplicationStatusBadge value={item.status} /> },
					]}
				/>
				<Pager result={list.data} onChange={setPage} noun="hồ sơ" />
			</section>
			{openId !== null ? (
				<ApplicationSheet
					key={openId}
					id={openId}
					onClose={() => setOpenId(null)}
					onDecided={(title, body) => { setOpenId(null); setNotice({ title, body }); }}
				/>
			) : null}
		</div>
	);
}
