"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { roleLabel } from "@/components/shared/model";
import { StatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate } from "@/lib/format";
import { AUDIT_GROUPS, auditActionLabel, auditTargetLabel } from "../data/audit-labels";
import { DataTable, DetailSheet, Facts, formatCount, PageHeader, Pager, Panel, Section } from "../shared/admin-ui";
import { DayColumns, type ChartPoint } from "../shared/charts";
import { ADMIN_QUERY_KEY, errorMessage, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

export type AuditEntry = {
	id: number;
	occurredAt: string;
	actorAccountId: number | null;
	actorEmail?: string | null;
	actorRole: string | null;
	action: string;
	targetType: string;
	targetId: number | null;
	outcome: "SUCCESS" | "FAILURE";
	reason: string | null;
	beforeData: Record<string, unknown> | null;
	afterData: Record<string, unknown> | null;
	clientIp: string | null;
};

const DAY_MS = 86_400_000;
const CHART_DAYS = 7;
const FILTER_UNSUPPORTED = "Máy chủ đang dùng chưa lọc được nhật ký theo nhóm, kết quả và thời gian. Cập nhật backend rồi thử lại.";
const RANGES = [
	{ value: "", label: "Mọi thời gian" },
	{ value: "1", label: "24 giờ qua" },
	{ value: "7", label: "7 ngày qua" },
	{ value: "30", label: "30 ngày qua" },
];

export const auditActor = (entry: AuditEntry) =>
	entry.actorAccountId === null ? "Hệ thống" : entry.actorEmail || `Tài khoản #${entry.actorAccountId}`;

export const auditTarget = (entry: AuditEntry) =>
	`${auditTargetLabel(entry.targetType)}${entry.targetId === null ? "" : ` #${entry.targetId}`}`;

export function OutcomeBadge({ outcome }: { outcome: AuditEntry["outcome"] }) {
	return outcome === "SUCCESS" ? <StatusBadge label="Thành công" tone="success" /> : <StatusBadge label="Thất bại" tone="danger" />;
}

/** Số thao tác mỗi ngày: hỏi tổng số bản ghi của từng ngày vì backend chưa có API thống kê. */
function ActivityPanel() {
	const activity = useQuery({
		queryKey: [ADMIN_QUERY_KEY, "audit-activity"],
		staleTime: 5 * 60_000,
		queryFn: async ({ signal }): Promise<ChartPoint[]> => {
			const today = new Date();
			today.setHours(0, 0, 0, 0);
			return Promise.all(Array.from({ length: CHART_DAYS }, async (_, index) => {
				const from = new Date(today);
				from.setDate(from.getDate() - (CHART_DAYS - 1 - index));
				const to = new Date(from);
				to.setDate(to.getDate() + 1);
				const query = new URLSearchParams({ page: "0", size: "1", from: from.toISOString(), to: new Date(to.getTime() - 1).toISOString() });
				const result = await adminApi<ApiPage<AuditEntry>>(`admin/audit-logs?${query}`, { signal });
				// Backend bản cũ bỏ qua from/to và trả tổng của mọi ngày: thà báo lỗi còn hơn vẽ số sai.
				const sample = result.content[0] && new Date(result.content[0].occurredAt);
				if (sample && (sample < from || sample >= to)) throw new Error(FILTER_UNSUPPORTED);
				return {
					label: `${String(from.getDate()).padStart(2, "0")}/${String(from.getMonth() + 1).padStart(2, "0")}`,
					fullLabel: from.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long" }),
					value: result.totalElements,
				};
			}));
		},
	});
	const total = activity.data?.reduce((sum, point) => sum + point.value, 0) ?? 0;
	return (
		<Panel title={`Hoạt động ${CHART_DAYS} ngày qua`} description={activity.data ? `${formatCount(total)} thao tác được ghi lại` : undefined}>
			<div className={styles.panelBody}>
				{activity.data ? (
					<DayColumns
						points={activity.data}
						format={(value) => `${formatCount(value)} thao tác`}
						label={`Số thao tác theo ngày: ${activity.data.map((point) => `${point.label} có ${point.value}`).join(", ")}`}
					/>
				) : activity.isError ? (
					<StatePanel variant="error" description={errorMessage(activity.error)} onRetry={() => void activity.refetch()} className="border-0" />
				) : (
					<StatePanel variant="loading" rows={2} />
				)}
			</div>
		</Panel>
	);
}

function display(value: unknown) {
	if (value === null || value === undefined || value === "") return "—";
	if (typeof value === "boolean") return value ? "Có" : "Không";
	return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function ChangeTable({ before, after }: { before: AuditEntry["beforeData"]; after: AuditEntry["afterData"] }) {
	const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
	if (!keys.length) return <p className={styles.note}>Thao tác này không kèm dữ liệu.</p>;
	return (
		<table className={styles.diff}>
			<thead><tr><th scope="col">Trường</th><th scope="col">Trước</th><th scope="col">Sau</th></tr></thead>
			<tbody>
				{keys.map((key) => {
					const oldValue = display(before?.[key]);
					const newValue = display(after?.[key]);
					return (
						<tr key={key}>
							<th scope="row">{key}</th>
							<td>{oldValue}</td>
							<td data-changed={oldValue !== newValue || undefined}>{newValue}</td>
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}

export function AuditSheet({ entry, onClose }: { entry: AuditEntry | null; onClose: () => void }) {
	return (
		<DetailSheet
			open={entry !== null}
			onClose={onClose}
			title={entry ? auditActionLabel(entry.action) : "Chi tiết thao tác"}
			meta={entry ? <><OutcomeBadge outcome={entry.outcome} /><span>{formatDate(entry.occurredAt)}</span></> : undefined}
		>
			{entry ? (
				<>
					<Section title="Thao tác">
						<Facts
							items={[
								["Người thực hiện", auditActor(entry)],
								entry.actorRole ? ["Vai trò", roleLabel(entry.actorRole)] : null,
								["Đối tượng", auditTarget(entry)],
								["Lý do", entry.reason],
								["Địa chỉ IP", entry.clientIp],
								["Mã bản ghi", `#${entry.id}`],
							]}
						/>
					</Section>
					<Section title="Thay đổi"><ChangeTable before={entry.beforeData} after={entry.afterData} /></Section>
				</>
			) : null}
		</DetailSheet>
	);
}

type Filters = { group: string; targetId: string; outcome: string; range: string };
const NO_FILTERS: Filters = { group: "", targetId: "", outcome: "", range: "" };

export function AuditLogPage() {
	const [filters, setFilters] = useState(NO_FILTERS);
	const [from, setFrom] = useState("");
	const [idInput, setIdInput] = useState("");
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<AuditEntry | null>(null);
	const group = AUDIT_GROUPS.find((item) => item.value === filters.group);
	const params = new URLSearchParams({ page: String(page), size: "20", sort: "occurredAt,desc" });
	group?.types.forEach((type) => params.append("targetTypes", type));
	if (filters.targetId) params.set("targetId", filters.targetId);
	if (filters.outcome) params.set("outcome", filters.outcome);
	if (from) params.set("from", from);
	const logs = useAdminQuery<ApiPage<AuditEntry>>(`admin/audit-logs?${params}`, { keepPrevious: true });
	const filtered = Object.values(filters).some(Boolean);
	const ignored = !logs.isPlaceholderData && logs.data?.content.some((entry) =>
		(group && !group.types.includes(entry.targetType))
		|| (filters.outcome && entry.outcome !== filters.outcome)
		|| (from && entry.occurredAt < from));

	function change(next: Partial<Filters>) {
		setFilters((current) => ({ ...current, ...next }));
		if (next.range !== undefined) setFrom(next.range ? new Date(Date.now() - Number(next.range) * DAY_MS).toISOString() : "");
		setPage(0);
	}

	function applyId(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		change({ targetId: idInput });
	}

	function reset() {
		setIdInput("");
		change(NO_FILTERS);
	}

	return (
		<div className={styles.page}>
			<PageHeader title="Nhật ký hoạt động" description="Mọi thao tác nhạy cảm trên hệ thống, mới nhất trước. Nhật ký chỉ đọc, không sửa hay xóa được." />
			<ActivityPanel />
			<section className={styles.panel} aria-label="Danh sách thao tác">
				<div className={styles.toolbar}>
					<select className={styles.control} aria-label="Lọc theo nhóm" value={filters.group} onChange={(event) => change({ group: event.target.value })}>
						<option value="">Mọi nhóm</option>
						{AUDIT_GROUPS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
					</select>
					<select className={styles.control} aria-label="Lọc theo kết quả" value={filters.outcome} onChange={(event) => change({ outcome: event.target.value })}>
						<option value="">Mọi kết quả</option>
						<option value="SUCCESS">Thành công</option>
						<option value="FAILURE">Thất bại</option>
					</select>
					<select className={styles.control} aria-label="Lọc theo thời gian" value={filters.range} onChange={(event) => change({ range: event.target.value })}>
						{RANGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
					</select>
					<form className="flex gap-2" onSubmit={applyId}>
						<input
							className={`${styles.control} max-w-36`}
							inputMode="numeric"
							pattern="[1-9][0-9]*"
							title="Mã đối tượng là số nguyên dương"
							placeholder="Mã đối tượng"
							aria-label="Mã đối tượng"
							value={idInput}
							onChange={(event) => setIdInput(event.target.value.trim())}
						/>
						<Button type="submit" variant="outline">Tìm</Button>
					</form>
					{filtered ? <Button variant="ghost" onClick={reset}>Xóa bộ lọc</Button> : null}
				</div>
				{ignored ? <div className={styles.panelBody}><InlineMessage tone="warning">{FILTER_UNSUPPORTED}</InlineMessage></div> : null}
				<DataTable
					label="Nhật ký hoạt động"
					rows={logs.data?.content}
					loading={logs.isPending}
					stale={logs.isPlaceholderData}
					error={logs.error}
					onRetry={() => void logs.refetch()}
					rowKey={(entry) => entry.id}
					selectedKey={selected?.id}
					onOpen={setSelected}
					empty={filtered
						? { title: "Không có thao tác phù hợp", action: <Button variant="outline" onClick={reset}>Xóa bộ lọc</Button> }
						: { title: "Chưa có thao tác nào được ghi" }}
					columns={[
						{ header: "Thao tác", cell: (entry) => auditActionLabel(entry.action) },
						{ header: "Đối tượng", cell: (entry) => auditTarget(entry) },
						{ header: "Người thực hiện", cell: (entry) => <>{auditActor(entry)}{entry.actorRole ? <small>{roleLabel(entry.actorRole)}</small> : null}</> },
						{ header: "Thời điểm", className: styles.nowrap, cell: (entry) => formatDate(entry.occurredAt) },
						{ header: "Kết quả", cell: (entry) => <OutcomeBadge outcome={entry.outcome} /> },
					]}
				/>
				<Pager result={logs.data} onChange={setPage} noun="thao tác" />
			</section>
			<AuditSheet entry={selected} onClose={() => setSelected(null)} />
		</div>
	);
}
