"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import {
	AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
	AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import {
	handoverMethodLabel, ORDER_STATUS_MAP, orderStatusLabel, paymentMethodLabel, serviceTierLabel, stageLabel,
} from "@/components/shared/status/labels";
import { OrderStatusBadge, RollStatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate, formatDateOnly, formatMoney } from "@/lib/format";
import { DataTable, DetailSheet, Facts, FormField, PageHeader, Pager, SearchField, Section, StatusTabs } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

export type AdminOrder = {
	id: number;
	orderCode: string;
	status: string;
	lab: { id: number; name: string };
	photographer: { accountId: number; displayName: string; email: string };
	paymentMethod: string;
	serviceTier: string;
	rollCount: number;
	estimatedTotalVnd: number | null;
	finalTotalVnd: number | null;
	createdAt: string;
	promisedReturnAt: string | null;
	overdue: boolean;
};
type OrderDetail = {
	id: number;
	orderCode: string;
	status: string;
	lab: { labName: string } | null;
	serviceTier: string;
	filmHandoverMethod: string;
	paymentMethod: string;
	specialRequest: string | null;
	customerAddressLine: string | null;
	customerDistrict: string | null;
	customerProvince: string | null;
	customerPhone: string | null;
	estimatedTotalVnd: number | null;
	finalTotalVnd: number | null;
	outstandingVnd: number | null;
	promisedReturnAt: string | null;
	createdAt: string;
	cancelledAt: string | null;
	cancellationReason: string | null;
	cancellationFeeVnd: number | null;
};
type StepState = "DONE" | "CURRENT" | "UPCOMING" | "SKIPPED" | "CANCELLED";
type Progress = {
	status: string;
	blocked: { reason: string } | null;
	steps: {
		code: string;
		label: string;
		state: StepState;
		at: string | null;
		dueAt: string | null;
		overdue: boolean;
		note: string | null;
		children: { code: string; label: string; state: StepState; at: string | null }[];
	}[];
	rolls: { rollId: number; displayName: string; status: string; previewCount: number }[];
	actions: { code: string; enabled: boolean; disabledReason: string | null }[];
};

const ACTIVE_STATUSES = [
	"AWAITING_PAYMENT", "AWAITING_LAB_CONFIRMATION", "AWAITING_FILM", "AWAITING_MACHINE_ASSIGNMENT",
	"IN_PROCESSING", "AWAITING_TOP_UP", "READY_FOR_HANDOVER", "DELIVERED",
];
const ALL_STATUSES = [...ACTIVE_STATUSES, "CLOSED", "CANCELLED", "SUSPENDED"];
const NOTE_MAX = 300;

function RevertStageForm({ orderId, progress, onDone }: { orderId: number; progress: Progress; onDone: () => void }) {
	const queryClient = useQueryClient();
	const stages = progress.steps.find((step) => step.code === "PROCESSING")?.children ?? [];
	const current = stages.findIndex((stage) => stage.state === "CURRENT");
	const targets = current > 0 ? stages.slice(0, current) : [];
	const [stage, setStage] = useState(targets.at(-1)?.code ?? "");
	const [note, setNote] = useState("");
	const [confirming, setConfirming] = useState(false);
	const revert = useMutation({
		mutationFn: () => adminApi(`admin/orders/${orderId}/stages/revert`, {
			method: "POST",
			body: JSON.stringify({ stage, note: note.trim() }),
		}),
		onSuccess: async () => {
			setNote("");
			onDone();
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
		onSettled: () => setConfirming(false),
	});
	const action = progress.actions.find((item) => item.code === "REVERT_STAGE");
	if (!action || targets.length === 0) return null;

	return (
		<Section title="Lùi công đoạn">
			{action.enabled ? (
				<form className={styles.form} onSubmit={(event) => { event.preventDefault(); setConfirming(true); }}>
					<FormField label="Đưa về công đoạn">
						<select className={styles.control} value={stage} disabled={revert.isPending} onChange={(event) => setStage(event.target.value)}>
							{targets.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
						</select>
					</FormField>
					<FormField label="Lý do" hint={`Khách và Film Lab đều nhận thông báo. ${note.length}/${NOTE_MAX} ký tự.`}>
						<textarea className={styles.control} required maxLength={NOTE_MAX} value={note} disabled={revert.isPending} onChange={(event) => setNote(event.target.value)} />
					</FormField>
					{revert.isError ? <InlineMessage tone="error">{errorMessage(revert.error)}</InlineMessage> : null}
					<div><Button type="submit" variant="outline" disabled={!note.trim() || revert.isPending}>Lùi công đoạn</Button></div>
				</form>
			) : (
				<p className={styles.note}>{action.disabledReason ?? "Đơn này chưa thể lùi công đoạn."}</p>
			)}
			<AlertDialog open={confirming} onOpenChange={(open) => !revert.isPending && setConfirming(open)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Lùi đơn về “{stageLabel(stage)}”?</AlertDialogTitle>
						<AlertDialogDescription>Các công đoạn sau đó phải ghi lại từ đầu. Thao tác được lưu vào nhật ký hoạt động.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={revert.isPending}>Hủy</AlertDialogCancel>
						<AlertDialogAction disabled={revert.isPending} onClick={() => revert.mutate()}>
							{revert.isPending ? "Đang xử lý…" : "Lùi công đoạn"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</Section>
	);
}

function OrderSheet({ orderId, summary, onClose }: { orderId: number | null; summary?: AdminOrder; onClose: () => void }) {
	const detail = useAdminQuery<OrderDetail>(orderId === null ? null : `admin/orders/${orderId}`);
	const progress = useAdminQuery<Progress>(orderId === null ? null : `admin/orders/${orderId}/progress`);
	const [notice, setNotice] = useState("");
	const order = detail.data;
	const address = order && [order.customerAddressLine, order.customerDistrict, order.customerProvince].filter(Boolean).join(", ");

	return (
		<DetailSheet
			open={orderId !== null}
			onClose={() => { setNotice(""); onClose(); }}
			title={order?.orderCode ?? summary?.orderCode ?? "Chi tiết đơn"}
			meta={order ? <><OrderStatusBadge value={order.status} /><span>Tạo lúc {formatDate(order.createdAt)}</span></> : undefined}
		>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			{detail.isError ? (
				<StatePanel variant="error" title="Không tải được đơn" description={errorMessage(detail.error)} onRetry={() => void detail.refetch()} />
			) : !order ? (
				<StatePanel variant="loading" rows={6} />
			) : (
				<>
					{progress.data?.blocked ? <InlineMessage tone="warning" title="Đơn đang tạm ngưng">{progress.data.blocked.reason}</InlineMessage> : null}
					{order.cancelledAt ? (
						<InlineMessage tone="error" title={`Đã hủy lúc ${formatDate(order.cancelledAt)}`}>
							{order.cancellationReason || "Không ghi lý do."}
							{order.cancellationFeeVnd ? ` Phí hủy ${formatMoney(order.cancellationFeeVnd)}.` : ""}
						</InlineMessage>
					) : null}
					<Section title="Tiến trình">
						{progress.isError ? (
							<InlineMessage tone="error">{errorMessage(progress.error)}</InlineMessage>
						) : !progress.data ? (
							<StatePanel variant="loading" rows={3} />
						) : (
							<ol className={styles.steps}>
								{progress.data.steps.map((step) => (
									<li key={step.code} data-state={step.state}>
										<span className={styles.dot}>{step.state === "DONE" ? <Check aria-label="Đã xong" /> : null}</span>
										<div>
											<div className={styles.stepTitle}>
												{step.label}
												{step.at ? <time dateTime={step.at}>{formatDate(step.at)}</time>
													: step.dueAt ? <time dateTime={step.dueAt} className={step.overdue ? styles.dangerText : undefined}>{step.overdue ? "Quá hạn" : "Hạn"} {formatDate(step.dueAt)}</time>
													: step.state === "SKIPPED" ? <time>Không cần</time> : null}
											</div>
											{step.note ? <p className={styles.note}>{step.note}</p> : null}
											{step.children.length && step.state !== "UPCOMING" ? (
												<ol className={styles.stages}>
													{step.children.map((stage) => <li key={stage.code} data-state={stage.state}>{stage.label}</li>)}
												</ol>
											) : null}
										</div>
									</li>
								))}
							</ol>
						)}
					</Section>
					<Section title="Thông tin đơn">
						<Facts
							items={[
								summary && ["Khách hàng", <>{summary.photographer.displayName}<br /><span className={styles.note}>{summary.photographer.email}</span></>],
								["Điện thoại", order.customerPhone],
								address ? ["Địa chỉ", address] : null,
								["Film Lab", order.lab?.labName ?? summary?.lab.name],
								["Giao phim", handoverMethodLabel(order.filmHandoverMethod)],
								["Tốc độ", serviceTierLabel(order.serviceTier)],
								["Hẹn trả", formatDate(order.promisedReturnAt)],
								order.specialRequest ? ["Yêu cầu riêng", order.specialRequest] : null,
							]}
						/>
					</Section>
					<Section title="Thanh toán">
						<Facts
							items={[
								["Hình thức", paymentMethodLabel(order.paymentMethod)],
								["Tạm tính", formatMoney(order.estimatedTotalVnd)],
								["Giá đã chốt", order.finalTotalVnd === null ? "Lab chưa chốt giá" : formatMoney(order.finalTotalVnd)],
								order.outstandingVnd ? ["Còn phải trả", <span key="due" className={styles.dangerText}>{formatMoney(order.outstandingVnd)}</span>] : null,
							]}
						/>
					</Section>
					{progress.data?.rolls.length ? (
						<Section title={`Cuộn phim (${progress.data.rolls.length})`}>
							<ul className={styles.list}>
								{progress.data.rolls.map((roll) => (
									<li key={roll.rollId}>
										<span>{roll.displayName}{roll.previewCount ? <small>{roll.previewCount} ảnh xem trước</small> : null}</span>
										<RollStatusBadge value={roll.status} />
									</li>
								))}
							</ul>
						</Section>
					) : null}
					{progress.data && orderId !== null ? (
						<RevertStageForm
							key={progress.dataUpdatedAt}
							orderId={orderId}
							progress={progress.data}
							onDone={() => setNotice("Đã lùi công đoạn. Khách và Film Lab được thông báo.")}
						/>
					) : null}
				</>
			)}
		</DetailSheet>
	);
}

export type OrdersPageProps = { initialStatus?: string; initialQuery?: string; initialOverdue?: boolean; initialOpen?: number };

export function OrdersPage({ initialStatus, initialQuery = "", initialOverdue = false, initialOpen }: OrdersPageProps) {
	const [status, setStatus] = useState(initialStatus && ALL_STATUSES.includes(initialStatus) ? initialStatus : "");
	const [text, setText] = useState(initialQuery);
	const [q, setQ] = useState(initialQuery);
	const [overdueOnly, setOverdueOnly] = useState(initialOverdue);
	const [sort, setSort] = useState("createdAt");
	const [page, setPage] = useState(0);
	const [openId, setOpenId] = useState<number | null>(initialOpen ?? null);

	useEffect(() => {
		const timer = setTimeout(() => { setQ(text.trim()); setPage(0); }, 350);
		return () => clearTimeout(timer);
	}, [text]);

	const params = new URLSearchParams({ page: String(page), size: "20", sort });
	if (status) params.set("status", status);
	if (q.length >= 2) params.set("q", q);
	if (overdueOnly) params.set("overdueOnly", "true");
	const orders = useAdminQuery<ApiPage<AdminOrder>>(`admin/orders?${params}`, { keepPrevious: true });
	const overview = useAdminQuery<{ orders: { byStatus: Record<string, number>; overdueNow: number } }>("admin/dashboard/overview");
	const counts = overview.data?.orders.byStatus;
	const total = counts && Object.values(counts).reduce((sum, value) => sum + value, 0);
	const filtered = Boolean(status || q || overdueOnly);

	function reset() {
		setStatus("");
		setText("");
		setQ("");
		setOverdueOnly(false);
		setPage(0);
	}

	return (
		<div className={styles.page}>
			<PageHeader title="Đơn dịch vụ" description="Theo dõi đơn của mọi Film Lab, xem tiến trình và lùi công đoạn khi lab ghi nhầm." />
			<section className={styles.panel} aria-label="Danh sách đơn dịch vụ">
				<StatusTabs
					label="Lọc theo trạng thái đơn"
					value={status}
					onChange={(value) => { setStatus(value); setPage(0); }}
					items={[
						{ value: "", label: "Tất cả", count: total },
						...ALL_STATUSES.map((value) => ({ value, label: orderStatusLabel(value), tone: ORDER_STATUS_MAP[value].tone, count: counts?.[value] })),
					]}
				/>
				<div className={styles.toolbar}>
					<SearchField value={text} onChange={setText} maxLength={100} placeholder="Mã đơn, tên hoặc email khách" />
					<select className={styles.control} aria-label="Sắp xếp" value={sort} onChange={(event) => { setSort(event.target.value); setPage(0); }}>
						<option value="createdAt">Mới tạo trước</option>
						<option value="promisedReturnAt">Hẹn trả sớm trước</option>
					</select>
					<label className={styles.check}>
						<input type="checkbox" checked={overdueOnly} onChange={(event) => { setOverdueOnly(event.target.checked); setPage(0); }} />
						Chỉ đơn quá hẹn{overview.data ? ` (${overview.data.orders.overdueNow})` : ""}
					</label>
					{filtered ? <Button variant="ghost" onClick={reset}>Xóa bộ lọc</Button> : null}
				</div>
				<DataTable
					label="Đơn dịch vụ"
					rows={orders.data?.content}
					loading={orders.isPending}
					stale={orders.isPlaceholderData}
					error={orders.error}
					onRetry={() => void orders.refetch()}
					rowKey={(order) => order.id}
					selectedKey={openId}
					onOpen={(order) => setOpenId(order.id)}
					empty={filtered
						? { title: "Không có đơn phù hợp", description: "Thử bỏ bớt điều kiện lọc.", action: <Button variant="outline" onClick={reset}>Xóa bộ lọc</Button> }
						: { title: "Chưa có đơn nào", description: "Đơn khách đặt tại Film Lab sẽ hiện ở đây." }}
					columns={[
						{ header: "Mã đơn", className: styles.nowrap, cell: (order) => order.orderCode },
						{ header: "Khách hàng", cell: (order) => <>{order.photographer.displayName}<small>{order.photographer.email}</small></> },
						{ header: "Film Lab", cell: (order) => <>{order.lab.name}<small>{order.rollCount} cuộn, {serviceTierLabel(order.serviceTier).toLowerCase()}</small></> },
						{ header: "Trạng thái", cell: (order) => <OrderStatusBadge value={order.status} /> },
						{
							header: "Hẹn trả",
							className: styles.nowrap,
							cell: (order) => <>{formatDateOnly(order.promisedReturnAt)}{order.overdue ? <small className={styles.dangerText}>Quá hẹn</small> : null}</>,
						},
						{
							header: "Giá trị",
							align: "end",
							cell: (order) => <>{formatMoney(order.finalTotalVnd ?? order.estimatedTotalVnd)}{order.finalTotalVnd === null ? <small>Tạm tính</small> : null}</>,
						},
					]}
				/>
				<Pager result={orders.data} onChange={setPage} noun="đơn" />
			</section>
			<OrderSheet orderId={openId} summary={orders.data?.content.find((order) => order.id === openId)} onClose={() => setOpenId(null)} />
		</div>
	);
}
