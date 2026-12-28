"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Images, Navigation, PackageCheck } from "lucide-react";
import { cn } from "cn";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import {
	handoverMethodLabel,
	handoverPointLabel,
	paymentMethodLabel,
	paymentPurposeLabel,
	paymentStatusLabel,
	stageLabel,
} from "@/components/shared/status/labels";
import { RollStatusBadge } from "@/components/shared/status/status-badge";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatDay, formatMoney, rollTotalPrice } from "@/lib/format";
import { isCancellableOrderStatus } from "@/lib/order-cancel";
import { buildJourney, buildOrderLog, isHalted, type LogEntry } from "@/lib/order-journey";
import {
	errorMessage,
	isPhotographerRole,
	PhotographerApiError,
	photographerApi,
	type OrderDetail,
	type ServicePackage,
} from "@/lib/photographer-api";
import { PROFILE_SOURCE_LABELS, formatPrintProfileSummary, formatScanProfileSummary } from "@/lib/scan-print-profile";
import { freeCancelOpen } from "@/lib/schedule-change";
import { FilmCanister } from "../services/film-canister";
import { useUserWorkspace } from "../user-workspace";
import { FilmStrip } from "./film-strip";
import { OrderCancelDialog } from "./order-cancel-dialog";
import { labAddress, orderHeadline } from "./order-headline";
import { OrderPaymentPanel } from "./order-payment-panel";
import { OrderReview } from "./order-review";
import { ScheduleChangeAnswer } from "./schedule-change-answer";
import styles from "./orders.module.css";

type FilmRoll = OrderDetail["rolls"][number];
type PrintLine = OrderDetail["printLines"][number];

/** Tạm ẩn: khoản thu thêm (ORDER_TOP_UP) do số cuộn nhận thực tế khác số lúc đặt. Bật lại khi luồng thu thêm sẵn sàng. */
const SHOW_TOP_UP_PAYMENT = false;
/** Cuộn mới khai báo thì chưa có gì để báo. */
const QUIET_ROLL_STATUSES = new Set(["DECLARED", "PENDING"]);

export function PhotographerOrderDetail({ orderId }: { orderId: number }) {
	const { account, accountLoaded } = useUserWorkspace();
	const queryClient = useQueryClient();
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const orderQuery = useQuery({
		queryKey: ["photographer", "order", orderId],
		queryFn: () => photographerApi.order(orderId),
		enabled: canAccess,
	});
	const order = orderQuery.data ?? null;

	// Đơn chỉ có mã gói; tên gói lấy từ hồ sơ lab, không tải được thì bỏ qua.
	const labId = order?.lab?.id;
	const labQuery = useQuery({
		queryKey: ["photographer", "lab", labId],
		queryFn: () => photographerApi.lab(labId!),
		enabled: labId !== undefined,
		retry: false,
	});

	if (!accountLoaded) return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	if (!canAccess) return <StatePanel variant="empty" title="Khu vực này chỉ dành cho tài khoản Photographer." />;

	function refresh() {
		void orderQuery.refetch();
		void queryClient.invalidateQueries({ queryKey: ["photographer", "orders"] });
		// Hủy đơn sinh ra khoản hoàn tiền.
		void queryClient.invalidateQueries({ queryKey: ["photographer", "order-payments", orderId] });
	}

	function applyUpdate(updated: OrderDetail) {
		queryClient.setQueryData(["photographer", "order", orderId], updated);
		void queryClient.invalidateQueries({ queryKey: ["photographer", "orders"] });
		void queryClient.invalidateQueries({ queryKey: ["photographer", "order-payments", orderId] });
	}

	const backLink = (
		<Link className={`${buttonVariants({ variant: "ghost" })} ${styles.back}`} href="/orders">
			<ArrowLeft aria-hidden="true" /> Đơn hàng
		</Link>
	);

	if (!order) {
		return (
			<section className={styles.page}>
				{backLink}
				{orderQuery.error ? (
					<StatePanel
						variant="error"
						title="Không thể tải đơn hàng"
						description={errorMessage(orderQuery.error)}
						onRetry={() => void orderQuery.refetch()}
					/>
				) : (
					<StatePanel variant="loading" rows={4} label="Đang tải đơn hàng…" />
				)}
			</section>
		);
	}

	const headline = orderHeadline(order);
	const halted = isHalted(order.status);
	const firstFilm = order.rolls[0]?.film;
	const packages = new Map(labQuery.data?.packages.map((item) => [item.id, item]));

	return (
		<article className={styles.page} aria-busy={orderQuery.isFetching}>
			{backLink}
			<Suspense fallback={null}>
				<CreatedNotice orderCode={order.orderCode} />
			</Suspense>

			<header className={styles.head}>
				<h1>{headline.title}</h1>
				<p>{headline.detail}</p>
				{order.status === "CANCELLED" && order.cancellationReason ? (
					<p className={styles.quiet}>Lý do hủy: {order.cancellationReason}</p>
				) : null}
				<OrderActions order={order} onUpdated={applyUpdate} onStale={refresh} />
				{orderQuery.error ? (
					<InlineMessage tone="error">Chưa cập nhật được đơn. {errorMessage(orderQuery.error)}</InlineMessage>
				) : null}
			</header>

			<section aria-label="Tiến độ đơn">
				<FilmStrip
					steps={buildJourney(order)}
					halted={halted}
					manufacturer={firstFilm?.filmStock?.manufacturer}
					processCode={firstFilm?.process.code}
				/>
			</section>

			<div className={styles.layout}>
				<div className={styles.main}>
					{order.scheduleChanges.length ? (
						<ScheduleChangeAnswer
							orderId={order.id}
							changes={order.scheduleChanges}
							stages={order.stages}
							answerable={!halted}
							onAnswered={refresh}
						/>
					) : null}

					<OrderReview key={order.id} orderId={order.id} status={order.status} />

					<section aria-labelledby="order-rolls-heading">
						<h2 id="order-rolls-heading">{order.rolls.length} cuộn phim</h2>
						<ul className={styles.rolls}>
							{order.rolls.map((roll) => (
								<RollItem key={roll.id} roll={roll} servicePackage={packages.get(roll.servicePackageId)} />
							))}
						</ul>
					</section>

					{order.printLines.length ? (
						<section aria-labelledby="order-prints-heading">
							<h2 id="order-prints-heading">Ảnh in</h2>
							<ul className={styles.prints}>
								{order.printLines.map((line) => (
									<PrintItem key={line.id} line={line} />
								))}
							</ul>
						</section>
					) : null}

					<section aria-labelledby="order-log-heading">
						<h2 id="order-log-heading">Nhật ký đơn</h2>
						<ol className={styles.log}>
							{buildOrderLog(order).map((entry) => (
								<LogItem key={entry.key} entry={entry} />
							))}
						</ol>
					</section>
				</div>

				<OrderSummaryAside order={order} onUpdated={applyUpdate} onStale={refresh} />
			</div>
		</article>
	);
}

function CreatedNotice({ orderCode }: { orderCode: string }) {
	const params = useSearchParams();
	if (params.get("created") !== "1") return null;
	return (
		<InlineMessage tone="success" className={styles.created}>
			Đã tạo đơn {orderCode}. Bạn xem lại đơn này bất cứ lúc nào ở mục Đơn hàng.
		</InlineMessage>
	);
}

function directionsUrl(lab: OrderDetail["lab"]) {
	const destination = [lab?.labName, labAddress(lab)].filter(Boolean).join(", ");
	return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/** Nút cho đúng việc khách cần làm ở trạng thái này; không có việc thì không hiện gì. */
function OrderActions({
	order,
	onUpdated,
	onStale,
}: {
	order: OrderDetail;
	onUpdated: (order: OrderDetail) => void;
	onStale: () => void;
}) {
	if (order.status === "AWAITING_PAYMENT" || (SHOW_TOP_UP_PAYMENT && order.status === "AWAITING_TOP_UP")) {
		return <OrderPaymentPanel order={order} onPaymentSettled={onStale} />;
	}

	const scans = order.rolls.filter((roll) => roll.archiveRollId);
	const visitLab =
		Boolean(order.lab) &&
		((order.status === "AWAITING_FILM" && order.filmHandoverMethod === "SELF_DROP_OFF") ||
			order.status === "READY_FOR_HANDOVER" ||
			(order.status === "CANCELLED" && order.filmReturnPending));
	const delivered = order.status === "DELIVERED";
	if (!scans.length && !visitLab && !delivered) return null;

	return (
		<div className={styles.actions}>
			{delivered ? <ConfirmReceipt order={order} onUpdated={onUpdated} onStale={onStale} /> : null}
			{visitLab ? (
				<a className={buttonVariants({ variant: "default" })} href={directionsUrl(order.lab)} target="_blank" rel="noreferrer">
					<Navigation aria-hidden="true" /> Chỉ đường đến lab
				</a>
			) : null}
			{scans.length ? (
				<Link
					className={cn(buttonVariants({ variant: visitLab || delivered ? "outline" : "default" }))}
					href={scans.length === 1 ? `/archive/${scans[0].archiveRollId}` : "/archive"}
				>
					<Images aria-hidden="true" /> Xem ảnh scan
				</Link>
			) : null}
		</div>
	);
}

function ConfirmReceipt({
	order,
	onUpdated,
	onStale,
}: {
	order: OrderDetail;
	onUpdated: (order: OrderDetail) => void;
	onStale: () => void;
}) {
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const running = useRef(false);
	const label = order.keepNegativesAtLab ? "Xác nhận đã nhận ảnh scan" : "Xác nhận đã nhận phim";

	async function confirm() {
		if (running.current) return;
		running.current = true;
		setPending(true);
		setError(null);
		try {
			onUpdated(await photographerApi.confirmReceipt(order.id));
			setOpen(false);
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 409) onStale();
			setError(errorMessage(cause));
		} finally {
			running.current = false;
			setPending(false);
		}
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<PackageCheck aria-hidden="true" /> {label}
			</Button>
			<AlertDialog
				open={open}
				onOpenChange={(next) => {
					if (pending) return;
					setOpen(next);
					setError(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{label}?</AlertDialogTitle>
						<AlertDialogDescription>
							{order.keepNegativesAtLab
								? `Bạn xác nhận đã nhận ảnh scan của đơn ${order.orderCode} và đồng ý để lab giữ âm bản.`
								: `Bạn xác nhận đã nhận đủ phim của đơn ${order.orderCode}. Đơn sẽ được đóng.`}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>Để sau</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={() => void confirm()}>
							{pending ? "Đang xác nhận…" : "Xác nhận"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

function rollService(roll: FilmRoll, servicePackage: ServicePackage | undefined) {
	const scan = servicePackage?.scanOptions.find((option) => option.id === roll.servicePackageScanOptionId);
	const push = roll.pushPullStops
		? `${roll.pushPullStops > 0 ? "push" : "pull"} ${Math.abs(roll.pushPullStops)} stop`
		: null;
	const parts = [servicePackage?.packageName, scan?.resolutionLabel, push].filter(Boolean).join(", ");
	return parts ? parts[0].toUpperCase() + parts.slice(1) : null;
}

function RollItem({ roll, servicePackage }: { roll: FilmRoll; servicePackage: ServicePackage | undefined }) {
	const { film } = roll;
	const name = film?.displayName || roll.filmStockNameText || `Cuộn ${roll.rollSequence}`;
	const spec = [film?.format.displayName, film?.process.displayName, `${roll.exposureCount} kiểu`, roll.shootingIso ? `chụp ở ISO ${roll.shootingIso}` : null];
	const service = rollService(roll, servicePackage);
	return (
		<li className={styles.roll}>
			<FilmCanister
				className={styles.canister}
				formatCode={film?.format.code ?? "135"}
				processCode={film?.process.code ?? ""}
				manufacturer={film?.filmStock?.manufacturer}
				text={film?.filmStock?.name ?? name}
				handwritten={!film?.filmStock && Boolean(roll.filmStockNameText)}
			/>
			<div className={styles.rollBody}>
				<h3>{name}</h3>
				<p>{spec.filter(Boolean).join(", ")}</p>
				{service ? <p>{service}</p> : null}
				{roll.damageNote ? <p className={styles.damage}>Lab ghi nhận: {roll.damageNote}</p> : null}
				{roll.scanProfile ? (
					<details>
						<summary>Thông số scan</summary>
						<p>
							{formatScanProfileSummary(roll.scanProfile)}
							{roll.scanProfileSource ? ` (${PROFILE_SOURCE_LABELS[roll.scanProfileSource]})` : ""}
						</p>
					</details>
				) : null}
			</div>
			<div className={styles.rollSide}>
				<strong>{formatMoney(rollTotalPrice(roll))}</strong>
				{QUIET_ROLL_STATUSES.has(roll.status) ? null : <RollStatusBadge value={roll.status} />}
				{roll.archiveRollId ? (
					<Link href={`/archive/${roll.archiveRollId}`} aria-label={`Xem ảnh scan cuộn ${name}`}>
						Xem ảnh
					</Link>
				) : null}
			</div>
		</li>
	);
}

function PrintItem({ line }: { line: PrintLine }) {
	const name = line.displayName ?? line.code ?? "ảnh in";
	// Nhiều lab đã ghi kích thước ngay trong tên khổ, ví dụ "4R (10x15 cm)".
	const size = line.widthMm != null && line.heightMm != null && !/\d\s*[x×]\s*\d/i.test(name) ? ` (${line.widthMm}×${line.heightMm} mm)` : "";
	return (
		<li data-free={!line.billable || undefined}>
			<div>
				<h3>
					{line.quantity} tấm {name}
					{size}
				</h3>
				<p>{line.rollSequence ? `In từ cuộn ${line.rollSequence}` : "In từ cả đơn"}</p>
				{line.billable ? null : <p>Không tính tiền vì cuộn này lab không nhận được hoặc bị hỏng.</p>}
				{line.printProfile ? (
					<details>
						<summary>Thông số in</summary>
						<p>
							{formatPrintProfileSummary(line.printProfile)}
							{line.printProfileSource ? ` (${PROFILE_SOURCE_LABELS[line.printProfileSource]})` : ""}
						</p>
					</details>
				) : null}
			</div>
			<strong>{line.billable ? formatMoney(line.amountVnd) : <s>{formatMoney(line.amountVnd)}</s>}</strong>
		</li>
	);
}

/** Nhãn bàn giao dùng chung viết cho phía lab; ở đây nói với chính khách. */
const HANDOVER_FOR_CUSTOMER: Record<string, string> = {
	COLLECTED_FROM_PHOTOGRAPHER: "Lab đã lấy phim từ bạn",
	RETURNED_TO_PHOTOGRAPHER: "Lab đã trả phim cho bạn",
	COLLECTED_AT_LAB: "Bạn đã nhận phim tại lab",
};

function logTitle(entry: LogEntry) {
	if (entry.kind === "milestone") return entry.title;
	if (entry.kind === "stage") return entry.code === "RECEIVED" ? "Lab kiểm phim" : stageLabel(entry.code);
	const title = HANDOVER_FOR_CUSTOMER[entry.code] ?? handoverPointLabel(entry.code);
	return entry.rollCount ? `${title}, ${entry.rollCount} cuộn` : title;
}

function LogItem({ entry }: { entry: LogEntry }) {
	return (
		<li>
			<time dateTime={entry.at}>{formatDate(entry.at)}</time>
			<div>
				<b>{logTitle(entry)}</b>
				{entry.note ? <p>{entry.note}</p> : null}
				{entry.photos.length ? (
					<ul className={styles.photos}>
						{entry.photos.map((photo, index) => (
							<li key={photo.id}>
								<a href={photo.url} target="_blank" rel="noreferrer">
									<SignedMediaImage src={photo.url} alt={`Ảnh bàn giao ${index + 1}`} sizes="96px" imgClassName="object-cover" />
								</a>
							</li>
						))}
					</ul>
				) : null}
			</div>
		</li>
	);
}

function OrderSummaryAside({
	order,
	onUpdated,
	onStale,
}: {
	order: OrderDetail;
	onUpdated: (order: OrderDetail) => void;
	onStale: () => void;
}) {
	const due = order.promisedReturnAt ?? order.expectedReturnAt;
	const pickupAddress = [order.customerAddressLine, order.customerDistrict, order.customerProvince].filter(Boolean).join(", ");
	return (
		<aside className={styles.aside} aria-labelledby="order-summary-heading">
			<h2 id="order-summary-heading">Đơn {order.orderCode}</h2>
			<p className={styles.quiet}>Đặt lúc {formatDate(order.createdAt)}</p>

			<dl className={styles.facts}>
				<div>
					<dt>Film Lab</dt>
					<dd>
						{order.lab?.labName ?? "Chưa có thông tin"}
						{order.lab ? <small>{labAddress(order.lab)}</small> : null}
					</dd>
				</div>
				{due && order.status !== "CANCELLED" ? (
					<div>
						<dt>{order.promisedReturnAt ? "Hẹn trả phim" : "Dự kiến trả phim"}</dt>
						<dd>{formatDay(due)}</dd>
					</div>
				) : null}
				<div>
					<dt>Cách đưa phim</dt>
					<dd>
						{handoverMethodLabel(order.filmHandoverMethod)}
						{order.filmHandoverMethod === "PICKUP" ? (
							<small>
								{order.pickupWindowStartAt ? `${formatDate(order.pickupWindowStartAt)} đến ${formatDate(order.pickupWindowEndAt)}` : null}
								{order.pickupWindowStartAt && pickupAddress ? <br /> : null}
								{pickupAddress}
							</small>
						) : null}
					</dd>
				</div>
				<div>
					<dt>Thanh toán</dt>
					<dd>{paymentMethodLabel(order.paymentMethod)}</dd>
				</div>
				{order.specialRequest ? (
					<div>
						<dt>Dặn dò lab</dt>
						<dd>{order.specialRequest}</dd>
					</div>
				) : null}
			</dl>

			<p className={styles.total}>
				<span>{order.finalTotalVnd == null ? "Tổng tạm tính" : "Tổng đã chốt"}</span>
				<strong>{formatMoney(order.finalTotalVnd ?? order.estimatedTotalVnd)}</strong>
			</p>
			<OrderPayments orderId={order.id} />
			{!isCancellableOrderStatus(order.status) ? null : freeCancelOpen(order.scheduleChanges, order.stages) ? (
				<p className={styles.quiet}>Muốn hủy đơn? Chọn hủy ở phần dời ngày trả phim để được hoàn 100%.</p>
			) : (
				<OrderCancelDialog order={order} onCancelled={onUpdated} onConflict={onStale} />
			)}
		</aside>
	);
}

function OrderPayments({ orderId }: { orderId: number }) {
	const paymentsQuery = useQuery({
		queryKey: ["photographer", "order-payments", orderId],
		queryFn: ({ signal }) => photographerApi.orderPayments(orderId, signal),
	});

	if (paymentsQuery.isError && !paymentsQuery.data) {
		return (
			<div className={styles.payments}>
				<p className={styles.quiet}>Chưa tải được giao dịch của đơn.</p>
				<Button variant="outline" onClick={() => void paymentsQuery.refetch()}>
					Thử lại
				</Button>
			</div>
		);
	}
	if (!paymentsQuery.data?.length) return null;
	return (
		<ul className={styles.payments} aria-label="Giao dịch của đơn">
			{paymentsQuery.data.map((item) => (
				<li key={item.id}>
					<span>
						{paymentPurposeLabel(item.purpose)}
						<small>{formatDate(item.createdAt)}</small>
					</span>
					<span>
						{formatMoney(item.amountVnd)}
						<small data-status={item.status}>{paymentStatusLabel(item.status)}</small>
					</span>
				</li>
			))}
		</ul>
	);
}
