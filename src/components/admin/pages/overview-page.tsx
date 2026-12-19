"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { orderStatusLabel } from "@/components/shared/status/labels";
import { OrderStatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate, formatMoney } from "@/lib/format";
import { BarList, DataTable, Delta, formatCount, PageHeader, Panel, PartsBar, Segmented, StatStrip } from "../shared/admin-ui";
import { TrendChart, type ChartPoint } from "../shared/charts";
import { ADMIN_QUERY_KEY, errorMessage, isMissingApi, useAdminCount, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import type { AdminOrder } from "./orders-page";
import styles from "../admin.module.css";

type Overview = {
	orders: {
		byStatus: Record<string, number>;
		createdInPeriod: number;
		closedInPeriod: number;
		cancelledInPeriod: { total: number; byLabRejection: number; byCustomer: number; bySystem: number };
		overdueNow: number;
		onTimeRate: number | null;
		averageTurnaroundHours: number | null;
		labsOverdueScanDeletion: number;
	};
	generatedAt: string;
};
type FinanceSummary = {
	totalGmvVnd: number;
	netRealizedProfitVnd: number;
	escrowCashBalanceVnd: number;
	pendingPayoutLiabilityVnd: number;
	unbatchedEscrowHoldLiabilityVnd: number;
	awaitingManualRefundLiabilityVnd: number;
};
type TrendPoint = { bucketDate: string; gmvVnd: number; realizedCommissionVnd: number; payoutPaidVnd: number; netProfitVnd: number };
type TopLab = { filmLabId: number; labName: string; closedOrderCount: number; gmvVnd: number; commissionGeneratedVnd: number; unpaidDebtVnd: number };
type Alerts = {
	awaitingManualRefundCount: number;
	awaitingManualRefundVnd: number;
	pendingPayoutCount: number;
	pendingPayoutVnd: number;
	failedPayoutCount: number;
	pendingDebtReportCount: number;
	overdueDebtCount: number;
	overdueDebtVnd: number;
};

const PERIODS = [
	{ value: "7", label: "7 ngày" },
	{ value: "30", label: "30 ngày" },
	{ value: "90", label: "90 ngày" },
] as const;
type Period = (typeof PERIODS)[number]["value"];

const DAY_MS = 86_400_000;

/** Đơn đi qua các khung này theo đúng thứ tự xử lý. */
const PIPELINE = [
	"AWAITING_PAYMENT",
	"AWAITING_LAB_CONFIRMATION",
	"AWAITING_FILM",
	"AWAITING_MACHINE_ASSIGNMENT",
	"IN_PROCESSING",
	"AWAITING_TOP_UP",
	"READY_FOR_HANDOVER",
	"DELIVERED",
];
const ENDED = ["CLOSED", "CANCELLED", "SUSPENDED"];

/** Số liệu của kỳ đang xem (offset 0) hoặc kỳ liền trước (offset 1). */
function usePeriodQuery<T>(name: string, path: string, period: Period, offset = 0, extra = "") {
	return useQuery({
		queryKey: [ADMIN_QUERY_KEY, name, period, offset],
		queryFn: ({ signal }) => {
			const length = Number(period) * DAY_MS;
			const to = Date.now() - offset * length;
			const query = new URLSearchParams({ from: new Date(to - length).toISOString(), to: new Date(to).toISOString() });
			return adminApi<T>(`${path}?${query}${extra}`, { signal });
		},
	});
}

const MEASURES = [
	{ value: "gmvVnd", label: "Giá trị giao dịch" },
	{ value: "realizedCommissionVnd", label: "Hoa hồng" },
	{ value: "netProfitVnd", label: "Lợi nhuận" },
	{ value: "payoutPaidVnd", label: "Đã chi trả" },
] as const;
type Measure = (typeof MEASURES)[number]["value"];

const vnDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

/** Backend chỉ trả ngày có phát sinh; điền 0 cho ngày trống để trục thời gian liền mạch. */
function fillDays(points: TrendPoint[], period: Period, measure: Measure, now: number): ChartPoint[] {
	const byDay = new Map(points.map((point) => [point.bucketDate, point[measure]]));
	return Array.from({ length: Number(period) }, (_, index) => {
		const key = vnDay.format(now - (Number(period) - 1 - index) * DAY_MS);
		const [year, month, day] = key.split("-");
		return { label: `${day}/${month}`, fullLabel: `Ngày ${day}/${month}/${year}`, value: byDay.get(key) ?? 0 };
	});
}

function OrderStrip({ overview, loading }: { overview?: Overview; loading: boolean }) {
	const counts = overview?.orders.byStatus ?? {};
	const max = Math.max(1, ...PIPELINE.map((status) => counts[status] ?? 0));
	const active = PIPELINE.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
	const overdue = overview?.orders.overdueNow ?? 0;
	return (
		<section className={styles.strip} aria-labelledby="order-strip-title">
			<div className={styles.stripHead}>
				<h2 id="order-strip-title">{overview ? `${formatCount(active)} đơn đang chạy` : "Đơn đang chạy"}</h2>
				<p>
					{ENDED.map((status) => (
						<Link key={status} href={`/admin/orders?status=${status}`}>
							{orderStatusLabel(status)} <b>{overview ? formatCount(counts[status] ?? 0) : "—"}</b>
						</Link>
					))}
				</p>
			</div>
			<div className={styles.film}>
				<div className={styles.filmInner}>
					<div className={styles.holes} aria-hidden="true" />
					<ol className={styles.frames} aria-busy={loading || undefined}>
						{PIPELINE.map((status) => {
							if (!overview) return <li key={status} className={styles.frameLoading} />;
							const count = counts[status] ?? 0;
							return (
								<li key={status}>
									<Link
										href={`/admin/orders?status=${status}`}
										className={styles.frame}
										style={{ "--level": count / max } as CSSProperties}
									>
										<strong>{formatCount(count)}</strong>
										<span>
											{orderStatusLabel(status)}
											{status === "IN_PROCESSING" && overdue > 0 ? <em>{formatCount(overdue)} đơn quá hẹn</em> : null}
										</span>
									</Link>
								</li>
							);
						})}
					</ol>
					<div className={styles.holes} aria-hidden="true" />
				</div>
			</div>
		</section>
	);
}

type Todo = { label: string; detail?: string; count?: number; href: string; urgent?: boolean };

function TodoPanel({ overview, className }: { overview?: Overview; className?: string }) {
	const alerts = useAdminQuery<Alerts>("admin/dashboard/finance/alerts");
	const labs = useAdminCount("admin/lab-applications?status=PENDING_REVIEW");
	const experts = useAdminCount("admin/expert-applications?status=PENDING_REVIEW");
	const reports = useAdminCount("moderation/reports/queue");
	const money = alerts.data;
	const all: Todo[] = [
		{ label: "Đơn quá ngày hẹn trả", count: overview?.orders.overdueNow, href: "/admin/orders?overdue=1", urgent: true },
		{ label: "Khoản chi trả thất bại", count: money?.failedPayoutCount, href: "/admin/payments", urgent: true },
		{ label: "Công nợ quá hạn", detail: money && formatMoney(money.overdueDebtVnd), count: money?.overdueDebtCount, href: "/admin/payments", urgent: true },
		{ label: "Hoàn tiền thủ công", detail: money && formatMoney(money.awaitingManualRefundVnd), count: money?.awaitingManualRefundCount, href: "/admin/payments", urgent: true },
		{ label: "Hồ sơ Film Lab chờ duyệt", count: labs, href: "/admin/labs" },
		{ label: "Hồ sơ chuyên gia chờ duyệt", count: experts, href: "/admin/experts" },
		{ label: "Nội dung bị báo cáo", count: reports, href: "/admin/moderation" },
		{ label: "Khoản chờ chi trả", detail: money && formatMoney(money.pendingPayoutVnd), count: money?.pendingPayoutCount, href: "/admin/payments" },
		{ label: "Lab báo đã trả nợ", detail: "Cần xác nhận đã nhận tiền", count: money?.pendingDebtReportCount, href: "/admin/payments" },
		{ label: "Lab chưa xóa bản scan đúng hạn", count: overview?.orders.labsOverdueScanDeletion, href: "/admin/orders" },
	];
	const todos = all.filter((item) => item.count);
	const ready = !alerts.isPending && overview;

	return (
		<Panel title="Cần xử lý" className={className}>
			{todos.length ? (
				<ul className={styles.todo}>
					{todos.slice(0, 7).map((item) => (
						<li key={item.label}>
							<Link href={item.href} data-urgent={item.urgent || undefined}>
								<b>{formatCount(item.count)}</b>
								<span>{item.label}{item.detail ? <small>{item.detail}</small> : null}</span>
								<ChevronRight aria-hidden="true" />
							</Link>
						</li>
					))}
				</ul>
			) : (
				<div className={styles.panelState}>
					{ready ? (
						<StatePanel variant="empty" title="Không có việc tồn đọng" description="Việc mới sẽ hiện ở đây." className="border-0" />
					) : alerts.isError ? (
						<StatePanel variant="error" description={errorMessage(alerts.error)} onRetry={() => void alerts.refetch()} className="border-0" />
					) : (
						<StatePanel variant="loading" rows={5} />
					)}
				</div>
			)}
		</Panel>
	);
}

function TrendPanel({ period, className }: { period: Period; className?: string }) {
	const [measure, setMeasure] = useState<Measure>("gmvVnd");
	const [asTable, setAsTable] = useState(false);
	const trends = usePeriodQuery<TrendPoint[]>("trends", "admin/dashboard/finance/trends", period, 0, "&granularity=DAY");
	const points = trends.data ? fillDays(trends.data, period, measure, trends.dataUpdatedAt) : [];
	const total = points.reduce((sum, point) => sum + point.value, 0);
	const best = points.reduce<ChartPoint | null>((top, point) => (point.value > (top?.value ?? 0) ? point : top), null);
	const name = MEASURES.find((item) => item.value === measure)?.label ?? "";
	return (
		<Panel
			title="Dòng tiền theo ngày"
			className={className}
			actions={<Segmented label="Chỉ số" options={[...MEASURES]} value={measure} onChange={setMeasure} />}
		>
			<div className={styles.panelBody}>
				{trends.isError ? (
					<StatePanel variant="error" description={errorMessage(trends.error)} onRetry={() => void trends.refetch()} className="border-0" />
				) : !trends.data ? (
					<StatePanel variant="loading" rows={5} />
				) : (
					<>
						<p className={styles.chartFigure}>
							<strong>{formatMoney(total)}</strong>
							<span>trong {period} ngày{best ? `, cao nhất ${formatMoney(best.value)} vào ${best.label}` : ""}</span>
						</p>
						{asTable ? (
							<div className={styles.chartTable}>
								<table className={styles.table}>
									<thead><tr><th scope="col">Ngày</th><th scope="col" className={styles.end}>{name}</th></tr></thead>
									<tbody>
										{points.toReversed().map((point) => (
											<tr key={point.label}><td>{point.fullLabel}</td><td className={styles.end}>{formatMoney(point.value)}</td></tr>
										))}
									</tbody>
								</table>
							</div>
						) : (
							<TrendChart points={points} format={formatMoney} label={`${name} theo ngày trong ${period} ngày, tổng ${formatMoney(total)}`} />
						)}
						<div><Button size="sm" variant="ghost" onClick={() => setAsTable((value) => !value)}>{asTable ? "Xem biểu đồ" : "Xem dạng bảng"}</Button></div>
					</>
				)}
			</div>
		</Panel>
	);
}

function TopLabsPanel({ period, className }: { period: Period; className?: string }) {
	const labs = usePeriodQuery<TopLab[]>("top-labs", "admin/dashboard/finance/top-labs", period, 0, "&limit=5");
	const max = Math.max(1, ...(labs.data ?? []).map((lab) => lab.gmvVnd));
	return (
		<Panel title="Film Lab dẫn đầu" description={`Theo giá trị giao dịch trong ${period} ngày`} className={className}>
			<DataTable
				label="Film Lab dẫn đầu"
				rows={labs.data}
				loading={labs.isPending}
				error={labs.error}
				onRetry={() => void labs.refetch()}
				rowKey={(lab) => lab.filmLabId}
				empty={{ title: "Chưa có giao dịch trong kỳ", description: "Chọn khoảng thời gian dài hơn để xem." }}
				columns={[
					{ header: "Film Lab", cell: (lab) => <strong className="font-semibold">{lab.labName}</strong> },
					{
						header: "Giá trị giao dịch",
						cell: (lab) => (
							<div className={styles.cellBar}>
								{formatMoney(lab.gmvVnd)}
								<span className={styles.track} aria-hidden="true"><i style={{ width: `${(lab.gmvVnd / max) * 100}%` }} /></span>
							</div>
						),
					},
					{ header: "Đơn đóng", align: "end", cell: (lab) => formatCount(lab.closedOrderCount) },
					{ header: "Hoa hồng", align: "end", cell: (lab) => formatMoney(lab.commissionGeneratedVnd) },
					{
						header: "Còn nợ",
						align: "end",
						cell: (lab) => lab.unpaidDebtVnd > 0 ? <span className={styles.dangerText}>{formatMoney(lab.unpaidDebtVnd)}</span> : "—",
					},
				]}
			/>
		</Panel>
	);
}

export function OverviewPage() {
	const [period, setPeriod] = useState<Period>("30");
	const overview = usePeriodQuery<Overview>("overview", "admin/dashboard/overview", period);
	const overviewBefore = usePeriodQuery<Overview>("overview", "admin/dashboard/overview", period, 1);
	const finance = usePeriodQuery<FinanceSummary>("finance", "admin/dashboard/finance/summary", period);
	const financeBefore = usePeriodQuery<FinanceSummary>("finance", "admin/dashboard/finance/summary", period, 1);
	const recent = useAdminQuery<ApiPage<AdminOrder>>("admin/orders?page=0&size=6&sort=createdAt");

	const orders = overview.data?.orders;
	const before = overviewBefore.data?.orders;
	const money = finance.data;
	const previous = `${period} ngày trước đó`;
	const cancelled = orders?.cancelledInPeriod;

	function reload() {
		for (const query of [overview, overviewBefore, finance, financeBefore, recent]) void query.refetch();
	}

	if (isMissingApi(overview.error)) {
		return (
			<div className={styles.page}>
				<PageHeader title="Tổng quan" description="Những việc đang chờ quản trị viên." />
				<InlineMessage tone="warning" title="Chưa có số liệu thống kê">
					Máy chủ đang dùng chưa có API tổng quan. Biểu đồ và chỉ số sẽ hiện ở đây sau khi backend được cập nhật.
				</InlineMessage>
				<TodoPanel />
			</div>
		);
	}

	return (
		<div className={styles.page}>
			<PageHeader
				title="Tổng quan"
				description={overview.data ? `Số liệu cập nhật lúc ${formatDate(overview.data.generatedAt)}.` : "Tình hình vận hành và những việc cần xử lý."}
				actions={
					<>
						<Segmented label="Khoảng thời gian" options={[...PERIODS]} value={period} onChange={setPeriod} />
						<Button variant="outline" size="icon" aria-label="Tải lại số liệu" disabled={overview.isFetching} onClick={reload}>
							<RefreshCw aria-hidden="true" />
						</Button>
					</>
				}
			/>

			{overview.isError ? (
				<StatePanel variant="error" title="Không tải được số liệu đơn hàng" description={errorMessage(overview.error)} onRetry={reload} />
			) : (
				<OrderStrip overview={overview.data} loading={overview.isPending} />
			)}

			<StatStrip
				label={`Chỉ số trong ${period} ngày`}
				items={[
					{ label: "Đơn mới", value: formatCount(orders?.createdInPeriod), hint: <Delta current={orders?.createdInPeriod} previous={before?.createdInPeriod} period={previous} /> },
					{ label: "Đơn hoàn tất", value: formatCount(orders?.closedInPeriod), hint: <Delta current={orders?.closedInPeriod} previous={before?.closedInPeriod} period={previous} /> },
					{
						label: "Trả đúng hẹn",
						value: orders?.onTimeRate == null ? "—" : `${Math.round(orders.onTimeRate * 100)}%`,
						hint: orders && orders.onTimeRate == null ? "Cần ít nhất 3 đơn tới hạn" : "Trên các đơn tới hạn trong kỳ",
					},
					{
						label: "Thời gian xử lý",
						value: orders?.averageTurnaroundHours == null ? "—" : `${(orders.averageTurnaroundHours / 24).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ngày`,
						hint: "Trung bình từ lúc nhận đơn tới lúc trả phim",
					},
					{ label: "Giá trị giao dịch", value: formatMoney(money?.totalGmvVnd), hint: <Delta current={money?.totalGmvVnd} previous={financeBefore.data?.totalGmvVnd} period={previous} /> },
					{ label: "Lợi nhuận thực nhận", value: formatMoney(money?.netRealizedProfitVnd), hint: <Delta current={money?.netRealizedProfitVnd} previous={financeBefore.data?.netRealizedProfitVnd} period={previous} /> },
				]}
			/>

			<div className={styles.grid}>
				<TrendPanel period={period} className={styles.span8} />
				<TodoPanel overview={overview.data} className={styles.span4} />
				<TopLabsPanel period={period} className={styles.span8} />
				<Panel title="Tiền đang giữ hộ" description="Số dư ký quỹ và các khoản phải trả" className={styles.span4}>
					<div className={styles.panelBody}>
						{finance.isError ? (
							<StatePanel variant="error" description={errorMessage(finance.error)} onRetry={() => void finance.refetch()} className="border-0" />
						) : !money ? (
							<StatePanel variant="loading" rows={4} />
						) : (
							<>
								<p className={styles.chartFigure}><strong>{formatMoney(money.escrowCashBalanceVnd)}</strong><span>số dư ký quỹ</span></p>
								<BarList
									format={formatMoney}
									items={[
										{ label: "Chưa gom vào đợt chi", value: money.unbatchedEscrowHoldLiabilityVnd },
										{ label: "Chờ chi trả", value: money.pendingPayoutLiabilityVnd },
										{ label: "Chờ hoàn thủ công", value: money.awaitingManualRefundLiabilityVnd },
									]}
								/>
							</>
						)}
					</div>
				</Panel>
				<Panel title="Đơn mới nhất" className={styles.span8} actions={<Link className={styles.textLink} href="/admin/orders">Xem tất cả đơn</Link>}>
					<DataTable
						label="Đơn mới nhất"
						rows={recent.data?.content}
						loading={recent.isPending}
						error={recent.error}
						onRetry={() => void recent.refetch()}
						rowKey={(order) => order.id}
						empty={{ title: "Chưa có đơn nào" }}
						columns={[
							{ header: "Mã đơn", className: styles.nowrap, cell: (order) => <Link className={styles.textLink} href={`/admin/orders?open=${order.id}`}>{order.orderCode}</Link> },
							{ header: "Khách hàng", cell: (order) => order.photographer.displayName },
							{ header: "Film Lab", cell: (order) => order.lab.name },
							{ header: "Trạng thái", cell: (order) => <OrderStatusBadge value={order.status} /> },
							{ header: "Giá trị", align: "end", cell: (order) => formatMoney(order.finalTotalVnd ?? order.estimatedTotalVnd) },
						]}
					/>
				</Panel>
				<Panel title="Đơn hủy" description={cancelled ? `${formatCount(cancelled.total)} đơn trong ${period} ngày, theo bên hủy` : `Trong ${period} ngày`} className={styles.span4}>
					<div className={styles.panelBody}>
						{cancelled ? (
							<PartsBar
								items={[
									{ label: "Lab từ chối", value: cancelled.byLabRejection },
									{ label: "Khách tự hủy", value: cancelled.byCustomer },
									{ label: "Hệ thống hủy", value: cancelled.bySystem },
								]}
							/>
						) : overview.isError ? (
							<p className={styles.note}>Chưa có số liệu.</p>
						) : (
							<StatePanel variant="loading" rows={3} />
						)}
					</div>
				</Panel>
			</div>
		</div>
	);
}
