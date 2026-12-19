"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleDot, Film, Images, MapPin, PackageCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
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
	ORDER_STATUS_MAP,
	PROCESSING_STAGE_MAP,
	handoverMethodLabel,
	handoverPointLabel,
	paymentMethodLabel,
	paymentPurposeLabel,
	rollStatusLabel,
	stageLabel,
} from "@/components/shared/status/labels";
import { OrderStatusBadge, PaymentStatusBadge, RollStatusBadge } from "@/components/shared/status/status-badge";
import { formatDate, formatMoney, rollTotalPrice } from "@/lib/format";
import {
	PROFILE_SOURCE_LABELS,
	formatPrintProfileSummary,
	formatScanProfileSummary,
} from "@/lib/scan-print-profile";
import {
	formatCancellationQuoteSummary,
	isCancellableOrderStatus,
	isPostReceiptCancelStatus,
	validateCancelReason,
} from "@/lib/order-cancel";
import { useUserWorkspace } from "../user-workspace";
import { OrderPaymentPanel } from "./order-payment-panel";
import { OrderReview } from "./order-review";
import { ScheduleChangeAnswer } from "./schedule-change-answer";
import {
	errorMessage,
	isPhotographerRole,
	PhotographerApiError,
	photographerApi,
	type CancellationQuote,
	type OrderDetail,
	type OrderStatus,
	type OrderSummary,
} from "@/lib/photographer-api";

/** Tạm ẩn: khoản thu thêm (ORDER_TOP_UP) do số cuộn nhận thực tế khác số lúc đặt. Bật lại khi luồng thu thêm sẵn sàng. */
const SHOW_TOP_UP_PAYMENT = false;

const NOT_PHOTOGRAPHER_TITLE = "Khu vực này chỉ dành cho tài khoản Photographer.";
/** Statuses where the processing pipeline can still move forward. */
const pipelineOpen = new Set<OrderStatus>([
	"AWAITING_PAYMENT",
	"AWAITING_LAB_CONFIRMATION",
	"AWAITING_FILM",
	"AWAITING_MACHINE_ASSIGNMENT",
	"IN_PROCESSING",
	"AWAITING_TOP_UP",
]);
const STAGE_ORDER = Object.keys(PROCESSING_STAGE_MAP);

function priceText(value: number | null) {
	return value == null ? "Chưa chốt" : formatMoney(value);
}

export function PhotographerOrders() {
	const { account, accountLoaded } = useUserWorkspace();
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(0);
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const ordersQuery = useQuery({
		queryKey: ["photographer", "orders", { status, page, size: 20 }],
		queryFn: () => photographerApi.orders({ status, page, size: 20 }),
		enabled: canAccess,
	});

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	const orders = ordersQuery.data?.content ?? [];
	const hasNext = ordersQuery.data?.hasNext ?? false;
	const total = ordersQuery.data?.totalElements ?? 0;
	const loading = ordersQuery.isLoading;
	const error = ordersQuery.error ? errorMessage(ordersQuery.error) : null;

	return (
		<section className="subpage-section">
			<p className="eyebrow photographer-eyebrow">Hành trình cuộn phim</p>
			<div className="subpage-title-row">
				<div>
					<h1>Đơn hàng của bạn</h1>
					<p>Theo dõi trạng thái, công đoạn và các lần bàn giao thực tế.</p>
				</div>
				<span className="service-total">{total} đơn</span>
			</div>

			<div className="photographer-field photographer-status-filter">
				<span>Trạng thái</span>
				<StitchDropdown
					ariaLabel="Trạng thái"
					value={status}
					onValueChange={(value) => {
						setStatus(value);
						setPage(0);
					}}
					options={[
						{ value: "", label: "Tất cả" },
						...Object.entries(ORDER_STATUS_MAP).map(([value, entry]) => ({
							value,
							label: entry.label,
						})),
					]}
				/>
			</div>

			<div className="photographer-list-region" aria-busy={loading}>
				{error ? (
					<StatePanel
						variant="error"
						title="Không thể tải danh sách đơn hàng"
						description={error}
						onRetry={() => void ordersQuery.refetch()}
					/>
				) : loading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải danh sách đơn hàng…" />
				) : orders.length ? (
					<div className="order-list order-list--page">
						{orders.map((order) => (
							<OrderRow key={order.id} order={order} />
						))}
					</div>
				) : status ? (
					<StatePanel
						variant="empty"
						title="Không có đơn ở trạng thái này"
						description="Hãy chọn trạng thái khác hoặc xem tất cả đơn hàng."
					/>
				) : (
					<StatePanel
						variant="empty"
						title="Bạn chưa có đơn hàng nào"
						description="Chọn một Film Lab và đặt dịch vụ đầu tiên của bạn."
						action={
							<Link className={buttonVariants({ variant: "outline" })} href="/services">
								Đặt dịch vụ
							</Link>
						}
					/>
				)}
			</div>

			<div className="photographer-pagination">
				<Button variant="outline" disabled={page === 0 || loading} onClick={() => setPage((value) => value - 1)}>
					Trang trước
				</Button>
				<span>Trang {page + 1}</span>
				<Button variant="outline" disabled={!hasNext || loading} onClick={() => setPage((value) => value + 1)}>
					Trang sau
				</Button>
			</div>
		</section>
	);
}

export function OrderRow({ order }: { order: OrderSummary }) {
	const due = order.promisedReturnAt || order.expectedReturnAt;
	return (
		<Link className="order-row order-row--interactive" href={`/orders/${order.id}`}>
			<div className="order-row__icon">
				<Film aria-hidden="true" />
			</div>
			<div className="order-row__details">
				<div className="order-row__title">
					<strong>{order.labName}</strong>
					<OrderStatusBadge value={order.status} />
				</div>
				<div className="order-meta">
					<span>{order.orderCode}</span>
					<span>{order.rollCount} cuộn</span>
					<span>Hẹn trả: {formatDate(due)}</span>
					<span>{priceText(order.finalTotalVnd ?? order.estimatedTotalVnd)}</span>
				</div>
			</div>
		</Link>
	);
}

type TimelineState = "done" | "current" | "upcoming";
type TimelineStep = { key: string; stage: string; state: TimelineState; recordedAt?: string; note?: string | null };

const TIMELINE_STATE_TEXT: Record<TimelineState, string> = {
	done: "Đã ghi nhận",
	current: "Công đoạn hiện tại",
	upcoming: "Sắp tới",
};

function buildTimeline(order: OrderDetail): TimelineStep[] {
	const processing = order.status === "IN_PROCESSING";
	const steps: TimelineStep[] = order.stages.map((stage, index) => ({
		key: `${stage.stage}-${stage.recordedAt}`,
		stage: stage.stage,
		state: processing && index === order.stages.length - 1 ? "current" : "done",
		recordedAt: stage.recordedAt,
		note: stage.note,
	}));
	if (pipelineOpen.has(order.status)) {
		const reached = Math.max(-1, ...order.stages.map((stage) => STAGE_ORDER.indexOf(stage.stage)));
		for (const stage of STAGE_ORDER.slice(reached + 1)) {
			steps.push({ key: `upcoming-${stage}`, stage, state: "upcoming" });
		}
	}
	return steps;
}

function CreatedNotice() {
	const params = useSearchParams();
	if (params.get("created") !== "1") return null;
	return (
		<InlineMessage tone="success" title="Đã tạo đơn thành công" className="photographer-message">
			Film Lab sẽ xác nhận đơn của bạn. Bạn có thể theo dõi trạng thái và công đoạn ngay tại trang này.
		</InlineMessage>
	);
}

export function PhotographerOrderDetail({ orderId }: { orderId: number }) {
	const { account, accountLoaded } = useUserWorkspace();
	const queryClient = useQueryClient();
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const orderQuery = useQuery({
		queryKey: ["photographer", "order", orderId],
		queryFn: () => photographerApi.order(orderId),
		enabled: canAccess,
	});

	const [pending, setPending] = useState(false);
	const [quoteLoading, setQuoteLoading] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);
	const [reason, setReason] = useState("");
	const [cancelQuote, setCancelQuote] = useState<CancellationQuote | null>(null);
	const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const mutation = useRef(false);

	const order = orderQuery.data ?? null;

	async function openCancelQuoteModal() {
		if (!order || quoteLoading || pending) return;
		const invalid = validateCancelReason(reason);
		if (invalid) {
			setActionError(invalid);
			return;
		}
		setActionError(null);
		setQuoteLoading(true);
		try {
			const quote = await photographerApi.cancelQuote(order.id);
			setCancelQuote(quote);
			setCancelDialogOpen(true);
		} catch (cause) {
			setActionError(errorMessage(cause));
		} finally {
			setQuoteLoading(false);
		}
	}

	async function act(action: "cancel" | "confirm") {
		if (!order || mutation.current) return;
		mutation.current = true;
		setPending(true);
		setActionError(null);
		try {
			const updated =
				action === "cancel"
					? await photographerApi.cancelOrder(order.id, reason.trim())
					: await photographerApi.confirmReceipt(order.id);
			queryClient.setQueryData(["photographer", "order", orderId], updated);
			void queryClient.invalidateQueries({ queryKey: ["photographer", "orders"] });
			void queryClient.invalidateQueries({ queryKey: ["photographer", "order-payments", orderId] });
			setReason("");
			setCancelDialogOpen(false);
			setCancelQuote(null);
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 409) {
				void orderQuery.refetch();
			}
			setActionError(errorMessage(cause));
		} finally {
			mutation.current = false;
			setPending(false);
		}
	}

	async function confirmReceipt() {
		await act("confirm");
		setConfirmOpen(false);
	}

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	const backLink = (
		<Link className={`${buttonVariants({ variant: "ghost" })} order-detail-back`} href="/orders">
			<ArrowLeft aria-hidden="true" /> Quay lại đơn hàng
		</Link>
	);

	const queryError = orderQuery.error ? errorMessage(orderQuery.error) : null;
	const error = actionError ?? queryError;

	if (!order) {
		return (
			<section className="subpage-section order-detail-page">
				{backLink}
				{orderQuery.isLoading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải đơn hàng…" />
				) : error ? (
					<StatePanel
						variant="error"
						title="Không thể tải đơn hàng"
						description={error}
						onRetry={() => void orderQuery.refetch()}
					/>
				) : (
					<StatePanel
						variant="empty"
						title="Không tìm thấy đơn hàng"
						description="Đơn hàng không tồn tại hoặc không thuộc tài khoản của bạn."
					/>
				)}
			</section>
		);
	}

	const finalTotal = order.finalTotalVnd ?? order.estimatedTotalVnd;
	const timeline = buildTimeline(order);
	const scannedRolls = order.rolls.filter((roll) => roll.archiveRollId);
	const postReceiptCancel = isPostReceiptCancelStatus(order.status);
	const quoteSummary = cancelQuote ? formatCancellationQuoteSummary(cancelQuote) : null;

	return (
		<section className="subpage-section order-detail-page">
			{backLink}
			<p className="eyebrow photographer-eyebrow">Chi tiết đơn hàng</p>
			<div className="subpage-title-row order-detail-heading">
				<div>
					<h1>{order.orderCode}</h1>
					<p>
						{order.lab?.labName || "Film Lab"} · tạo lúc {formatDate(order.createdAt)}
					</p>
				</div>
				<OrderStatusBadge value={order.status} />
			</div>

			<Suspense fallback={null}>
				<CreatedNotice />
			</Suspense>
			{error ? (
				<InlineMessage tone="error" className="photographer-message">
					{error}
				</InlineMessage>
			) : null}
			{orderQuery.isFetching ? <StatePanel variant="loading" rows={1} label="Đang cập nhật đơn hàng…" /> : null}

			<div className="order-detail-grid">
				<div className="order-detail-main">
					<section className="order-tracking-card" aria-labelledby="order-progress-heading">
						<div className="order-detail-section-heading">
							<div>
								<p className="eyebrow photographer-eyebrow">Công đoạn thực tế</p>
								<h2 id="order-progress-heading">Tiến độ xử lý</h2>
							</div>
						</div>
						{timeline.length ? (
							<ol className="order-tracking-timeline">
								{timeline.map((step, index) => (
									<li
										className={`order-tracking-step order-tracking-step--${
											step.state === "done" ? "complete" : step.state === "current" ? "active" : "upcoming"
										}`}
										key={step.key}
										aria-current={step.state === "current" ? "step" : undefined}
									>
										<span className="order-tracking-step__marker" aria-hidden="true">
											{step.state === "done" ? <Check /> : step.state === "current" ? <CircleDot /> : index + 1}
										</span>
										<div>
											<strong>{stageLabel(step.stage)}</strong>
											<span className="order-tracking-step__state">{TIMELINE_STATE_TEXT[step.state]}</span>
											{step.recordedAt ? (
												<p>
													{formatDate(step.recordedAt)}
													{step.note ? ` · ${step.note}` : ""}
												</p>
											) : null}
										</div>
									</li>
								))}
							</ol>
						) : (
							<p className="order-card-description">Lab chưa ghi nhận công đoạn xử lý.</p>
						)}
					</section>

					<section className="order-tracking-card" aria-labelledby="order-rolls-print-heading">
						<div className="order-detail-section-heading">
							<div>
								<p className="eyebrow photographer-eyebrow">Cuộn phim &amp; In ảnh</p>
								<h2 id="order-rolls-print-heading">Thông số đơn &amp; dòng in</h2>
							</div>
						</div>
						<ul className="order-scan-list">
							{order.rolls.map((roll) => (
								<li className="order-scan-row flex-col items-start gap-1" key={roll.id}>
									<div className="flex w-full items-center justify-between gap-2">
										<span>
											Cuộn {roll.rollSequence} · {roll.filmStockNameText || `Mã phim #${roll.filmStockId ?? "—"}`}{" "}
											<RollStatusBadge value={roll.status} />
										</span>
										<strong className="tabular-nums">
											{formatMoney(rollTotalPrice(roll))}
										</strong>
									</div>
									{roll.scanProfile ? (
										<p className="text-xs text-muted-foreground">
											Profile Scan ({roll.scanProfileSource ? PROFILE_SOURCE_LABELS[roll.scanProfileSource] : "Đã xác nhận"}):{" "}
											{formatScanProfileSummary(roll.scanProfile)}
										</p>
									) : null}
								</li>
							))}
						</ul>
						{order.printLines?.length ? (
							<div className="mt-3 border-t border-border pt-3">
								<div className="mb-2 flex items-center justify-between text-sm font-semibold">
									<span>Ảnh in vật lý ({order.printLines.length} dòng)</span>
									<span className="tabular-nums">Tính tiền in: {formatMoney(order.printSubtotalVnd)}</span>
								</div>
								<ul className="order-scan-list">
									{order.printLines.map((line) => (
										<li className="order-scan-row flex-col items-start gap-1" key={line.id}>
											<div className="flex w-full items-center justify-between gap-2">
												<span>
													{line.code ?? `#${line.printSizeId}`} · {line.displayName ?? "Khổ ảnh in"}
													{line.widthMm != null && line.heightMm != null ? ` (${line.widthMm}×${line.heightMm} mm)` : ""} × {line.quantity} tấm
													{line.rollSequence ? ` · Cuộn ${line.rollSequence}` : " · Cả đơn"}
												</span>
												<strong className={`tabular-nums ${line.billable ? "" : "line-through text-muted-foreground"}`}>
													{formatMoney(line.amountVnd)}
												</strong>
											</div>
											{!line.billable ? (
												<p className="text-xs text-amber-700 dark:text-amber-400">
													Không tính phí (cuộn phim tương ứng không nhận được hoặc hư hỏng).
												</p>
											) : null}
											{line.printProfile ? (
												<p className="text-xs text-muted-foreground">
													Profile In ({line.printProfileSource ? PROFILE_SOURCE_LABELS[line.printProfileSource] : "Đã xác nhận"}):{" "}
													{formatPrintProfileSummary(line.printProfile)}
												</p>
											) : null}
										</li>
									))}
								</ul>
							</div>
						) : null}
					</section>

					<section className="order-tracking-card" aria-labelledby="order-handover-heading">
						<div className="order-detail-section-heading">
							<div>
								<p className="eyebrow photographer-eyebrow">Bàn giao</p>
								<h2 id="order-handover-heading">Lịch sử bàn giao</h2>
							</div>
						</div>
						{order.handovers.length ? (
							order.handovers.map((handover) => (
								<article className="photographer-handover" key={handover.id}>
									<PackageCheck aria-hidden="true" />
									<div>
										<strong>
											{handoverPointLabel(handover.handoverPoint)} · {handover.rollCount} cuộn
										</strong>
										<p>
											{formatDate(handover.occurredAt)}
											{handover.note ? ` · ${handover.note}` : ""}
										</p>
									</div>
								</article>
							))
						) : (
							<p className="order-card-description">Chưa có lần bàn giao nào.</p>
						)}
					</section>

					{SHOW_TOP_UP_PAYMENT && order.status === "AWAITING_TOP_UP" && (order.outstandingVnd ?? 0) > 0 ? (
						<InlineMessage tone="warning" className="photographer-message">
							Đơn có khoản chênh lệch {formatMoney(order.outstandingVnd)} cần thanh toán bổ sung qua VNPay.
						</InlineMessage>
					) : null}

					{order.status === "AWAITING_PAYMENT" || (SHOW_TOP_UP_PAYMENT && order.status === "AWAITING_TOP_UP") ? (
						<OrderPaymentPanel order={order} onPaymentSettled={() => void orderQuery.refetch()} />
					) : null}

					{order.scheduleChanges.length > 0 || order.status === "AWAITING_MACHINE_ASSIGNMENT" || order.status === "IN_PROCESSING" ? (
						<ScheduleChangeAnswer
							orderId={order.id}
							changes={order.scheduleChanges}
							onAnswered={() => {
								void orderQuery.refetch();
								void queryClient.invalidateQueries({ queryKey: ["photographer", "orders"] });
							}}
						/>
					) : null}

					{order.status === "DELIVERED" ? (
						<section className="order-tracking-card order-confirm-card" aria-labelledby="order-confirm-heading">
							<h2 id="order-confirm-heading">Xác nhận đã nhận phim</h2>
							<p className="order-card-description">
								{order.keepNegativesAtLab
									? "Lab đã bàn giao scan và sẽ giữ âm bản giúp bạn. Hãy xác nhận khi bạn đã kiểm tra đủ ảnh."
									: "Lab đã trả phim cho bạn. Hãy chỉ xác nhận khi bạn đã nhận đủ phim."}
							</p>
							<div className="order-card-actions">
								<Button disabled={pending} onClick={() => setConfirmOpen(true)}>
									<PackageCheck data-icon="inline-start" /> Xác nhận đã nhận phim
								</Button>
							</div>
							<AlertDialog open={confirmOpen} onOpenChange={(open) => !pending && setConfirmOpen(open)}>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>Xác nhận đã nhận phim?</AlertDialogTitle>
										<AlertDialogDescription>
											{order.keepNegativesAtLab
												? `Bạn xác nhận đã nhận scan của đơn ${order.orderCode} và đồng ý để lab giữ âm bản.`
												: `Bạn xác nhận đã nhận đủ phim của đơn ${order.orderCode}. Đơn sẽ được đóng.`}
										</AlertDialogDescription>
									</AlertDialogHeader>
									<AlertDialogFooter>
										<AlertDialogCancel disabled={pending}>Chưa xác nhận</AlertDialogCancel>
										<AlertDialogAction disabled={pending} onClick={() => void confirmReceipt()}>
											{pending ? "Đang xác nhận…" : "Xác nhận"}
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						</section>
					) : null}

					{isCancellableOrderStatus(order.status) ? (
						<section className="order-tracking-card" aria-labelledby="order-cancel-heading">
							<h2 id="order-cancel-heading">
								{postReceiptCancel ? "Huỷ đơn (Lab đã nhận phim)" : "Huỷ đơn trước khi lab nhận phim"}
							</h2>
							{postReceiptCancel ? (
								<InlineMessage tone="warning" className="my-2">
									Lab đã tiếp nhận phim nên việc huỷ đơn có thể áp dụng phí huỷ (thường 20%) và yêu cầu hoàn trả
									âm bản. Hệ thống sẽ tính báo giá hoàn tiền trước khi bạn xác nhận.
								</InlineMessage>
							) : null}
							<label className="order-cancel-field" htmlFor="order-cancel-reason">
								Lý do huỷ đơn (10 đến 500 ký tự)
							</label>
							<textarea
								id="order-cancel-reason"
								minLength={10}
								maxLength={500}
								value={reason}
								onChange={(event) => setReason(event.target.value)}
								placeholder="Nhập lý do từ 10 đến 500 ký tự"
							/>
							{reason.trim().length > 0 && reason.trim().length < 10 ? (
								<p className="text-xs text-muted-foreground" role="status">
									Cần thêm {10 - reason.trim().length} ký tự nữa (tối thiểu 10 ký tự).
								</p>
							) : null}
							<div className="order-card-actions">
								<Button
									variant="destructive"
									disabled={quoteLoading || pending || reason.trim().length < 10 || reason.trim().length > 500}
									onClick={() => void openCancelQuoteModal()}
								>
									{quoteLoading ? "Đang tính báo giá huỷ…" : "Xem báo giá & Huỷ đơn"}
								</Button>
							</div>
							<AlertDialog
								open={cancelDialogOpen}
								onOpenChange={(open) => !pending && setCancelDialogOpen(open)}
							>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>Xác nhận huỷ đơn {order.orderCode}</AlertDialogTitle>
										<AlertDialogDescription>
											{cancelQuote && !cancelQuote.cancellable
												? cancelQuote.reasonIfNot || "Đơn hàng hiện tại không thể huỷ."
												: "Kiểm tra số tiền hoàn dự kiến trước khi xác nhận huỷ đơn."}
										</AlertDialogDescription>
									</AlertDialogHeader>
									{cancelQuote && quoteSummary ? (
										<div className="grid gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm">
											<div className="flex justify-between gap-4">
												<span className="text-muted-foreground">Đã thanh toán thực tế</span>
												<strong>{quoteSummary.netPaidLabel}</strong>
											</div>
											<div className="flex justify-between gap-4">
												<span className="text-muted-foreground">Phí huỷ đơn</span>
												<strong>{quoteSummary.feeLabel}</strong>
											</div>
											<div className="flex justify-between gap-4 border-t border-border pt-2">
												<span className="text-muted-foreground">Hoàn lại dự kiến</span>
												<strong className="text-foreground">{quoteSummary.refundLabel}</strong>
											</div>
											{cancelQuote.filmReturnRequired ? (
												<InlineMessage tone="warning" className="mt-1">
													Cần nhận lại cuộn phim / âm bản đã giao tại {order.lab?.labName || "Film Lab"}.
												</InlineMessage>
											) : null}
										</div>
									) : null}
									<AlertDialogFooter>
										<AlertDialogCancel disabled={pending}>Giữ lại đơn</AlertDialogCancel>
										<AlertDialogAction
											variant="destructive"
											disabled={pending || !cancelQuote?.cancellable}
											onClick={() => void act("cancel")}
										>
											{pending ? "Đang huỷ đơn…" : "Xác nhận huỷ đơn"}
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						</section>
					) : null}
				</div>

				<aside className="order-detail-summary" aria-labelledby="order-summary-heading">
					<div className="order-detail-section-heading">
						<div>
							<p className="eyebrow photographer-eyebrow">Thông tin</p>
							<h2 id="order-summary-heading">Đơn của bạn</h2>
						</div>
						<Film aria-hidden="true" />
					</div>
					<dl>
						<div>
							<dt>Film Lab</dt>
							<dd>
								<MapPin aria-hidden="true" />
								{order.lab?.labName || "—"}
							</dd>
						</div>
						<div>
							<dt>Số cuộn</dt>
							<dd>{order.rolls.length}</dd>
						</div>
						<div>
							<dt>Bàn giao</dt>
							<dd>{handoverMethodLabel(order.filmHandoverMethod)}</dd>
						</div>
						<div>
							<dt>Thanh toán</dt>
							<dd>{paymentMethodLabel(order.paymentMethod)}</dd>
						</div>
						<div>
							<dt>Dự kiến</dt>
							<dd>{formatDate(order.promisedReturnAt || order.expectedReturnAt)}</dd>
						</div>
						{order.pickupWindowStartAt ? (
							<div>
								<dt>Khung lấy phim</dt>
								<dd>
									{formatDate(order.pickupWindowStartAt)} – {formatDate(order.pickupWindowEndAt)}
								</dd>
							</div>
						) : null}
					</dl>
					<div className="order-detail-total">
						<span>{order.finalTotalVnd == null ? "Tổng tạm tính" : "Tổng đã chốt"}</span>
						<strong>{priceText(finalTotal)}</strong>
					</div>
					{order.cancelledAt ? (
						<p className="order-card-description">
							Huỷ lúc {formatDate(order.cancelledAt)} · {order.cancellationReason}
						</p>
					) : null}
				</aside>
			</div>

			<OrderPayments key={order.id} orderId={order.id} />

			<OrderReview key={`review-${order.id}`} orderId={order.id} status={order.status} />

			{scannedRolls.length ? (
				<section className="order-tracking-card" aria-labelledby="order-scans-heading">
					<div className="order-detail-section-heading">
						<div>
							<p className="eyebrow photographer-eyebrow">Kho ảnh số</p>
							<h2 id="order-scans-heading">Ảnh scan của đơn</h2>
						</div>
						<Link className={buttonVariants({ variant: "outline" })} href="/archive">
							<Images data-icon="inline-start" /> Xem kho ảnh
						</Link>
					</div>
					<ul className="order-scan-list">
						{scannedRolls.map((roll) => (
							<li className="order-scan-row" key={roll.id}>
								<span>
									Cuộn {roll.rollSequence} <RollStatusBadge value={roll.status} />
								</span>
								<Link
									className="text-link order-scan-link"
									href={`/archive/${roll.archiveRollId}`}
									aria-label={`Xem ảnh scan cuộn ${roll.rollSequence} (${rollStatusLabel(roll.status)})`}
								>
									Xem cuộn {roll.rollSequence}
								</Link>
							</li>
						))}
					</ul>
				</section>
			) : null}
		</section>
	);
}

function OrderPayments({ orderId }: { orderId: number }) {
	const paymentsQuery = useQuery({
		queryKey: ["photographer", "order-payments", orderId],
		queryFn: ({ signal }) => photographerApi.orderPayments(orderId, signal),
	});

	const items = paymentsQuery.data ?? null;

	return (
		<section className="order-tracking-card" aria-labelledby="order-payments-heading">
			<h2 id="order-payments-heading">Lịch sử thanh toán và hoàn tiền</h2>
			{paymentsQuery.isError ? (
				<StatePanel
					variant="error"
					title="Không thể tải giao dịch"
					description={errorMessage(paymentsQuery.error)}
					onRetry={() => void paymentsQuery.refetch()}
				/>
			) : items === null ? (
				<StatePanel variant="loading" rows={2} label="Đang tải giao dịch…" />
			) : items.length === 0 ? (
				<p className="order-card-description">Đơn này chưa có giao dịch được ghi nhận.</p>
			) : (
				<ul className="order-payment-list" aria-label="Giao dịch của đơn">
					{items.map((item) => (
						<li key={item.id} className="order-payment-row">
							<div>
								<strong>{paymentPurposeLabel(item.purpose)}</strong>
								<p>
									{item.transactionCode} · {formatDate(item.createdAt)}
								</p>
							</div>
							<div className="order-payment-row__side">
								<strong>{formatMoney(item.amountVnd)}</strong>
								<p>
									{paymentMethodLabel(item.method)} <PaymentStatusBadge value={item.status} />
								</p>
							</div>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
