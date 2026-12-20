"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ORDER_STATUS_MAP, orderStatusLabel } from "@/components/shared/status/labels";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDay, formatMoney } from "@/lib/format";
import { buildJourney, customerTask, isHalted } from "@/lib/order-journey";
import { errorMessage, isPhotographerRole, photographerApi, type OrderSummary } from "@/lib/photographer-api";
import { useUserWorkspace } from "../user-workspace";
import { MiniFilmStrip } from "./film-strip";
import styles from "./orders.module.css";

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [
	{ value: "", label: "Mọi trạng thái" },
	...Object.entries(ORDER_STATUS_MAP).map(([value, entry]) => ({ value, label: entry.label })),
];

export function PhotographerOrders() {
	const { account, accountLoaded } = useUserWorkspace();
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(0);
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const ordersQuery = useQuery({
		queryKey: ["photographer", "orders", { status, page, size: PAGE_SIZE }],
		queryFn: () => photographerApi.orders({ status, page, size: PAGE_SIZE }),
		enabled: canAccess,
	});

	if (!accountLoaded) return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	if (!canAccess) return <StatePanel variant="empty" title="Khu vực này chỉ dành cho tài khoản Photographer." />;

	const orders = ordersQuery.data?.content ?? [];
	const hasNext = ordersQuery.data?.hasNext ?? false;
	const total = ordersQuery.data?.totalElements ?? 0;

	return (
		<section className={styles.page}>
			<header className={styles.listHeader}>
				<div>
					<h1>Đơn hàng của bạn</h1>
					<p>{total ? `${total} đơn${status ? ` đang ở trạng thái “${orderStatusLabel(status)}”` : ", mới nhất ở trên"}.` : "Theo dõi phim từ lúc gửi đến khi nhận lại."}</p>
				</div>
				{orders.length || status ? (
					<StitchDropdown
						ariaLabel="Lọc theo trạng thái"
						className={styles.filter}
						value={status}
						onValueChange={(value) => {
							setStatus(value);
							setPage(0);
						}}
						options={STATUS_OPTIONS}
					/>
				) : null}
			</header>

			<div aria-busy={ordersQuery.isLoading}>
				{ordersQuery.isLoading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải danh sách đơn hàng…" />
				) : ordersQuery.error && !ordersQuery.data ? (
					<StatePanel
						variant="error"
						title="Không thể tải danh sách đơn hàng"
						description={errorMessage(ordersQuery.error)}
						onRetry={() => void ordersQuery.refetch()}
					/>
				) : orders.length ? (
					<>
						{ordersQuery.error ? (
							<InlineMessage tone="error">{errorMessage(ordersQuery.error)}</InlineMessage>
						) : null}
						<ul className={styles.orders}>
							{orders.map((order) => (
								<OrderCard key={order.id} order={order} />
							))}
						</ul>
					</>
				) : status ? (
					<StatePanel
						variant="empty"
						title="Không có đơn ở trạng thái này"
						action={
							<Button variant="outline" onClick={() => setStatus("")}>
								Xem mọi đơn
							</Button>
						}
					/>
				) : (
					<StatePanel
						variant="empty"
						title="Bạn chưa có đơn hàng nào"
						description="Chọn một Film Lab để gửi cuộn phim đầu tiên."
						action={
							<Link className={buttonVariants({ variant: "default" })} href="/services">
								Chọn Film Lab
							</Link>
						}
					/>
				)}
			</div>

			{page > 0 || hasNext ? (
				<nav className={styles.pagination} aria-label="Phân trang đơn hàng">
					<Button variant="outline" disabled={page === 0 || ordersQuery.isLoading} onClick={() => setPage((value) => value - 1)}>
						Trang trước
					</Button>
					<span>Trang {page + 1}</span>
					<Button variant="outline" disabled={!hasNext || ordersQuery.isLoading} onClick={() => setPage((value) => value + 1)}>
						Trang sau
					</Button>
				</nav>
			) : null}
		</section>
	);
}

function OrderCard({ order }: { order: OrderSummary }) {
	const task = customerTask(order);
	const due = order.promisedReturnAt ?? order.expectedReturnAt;
	const finished = isHalted(order.status) || order.status === "CLOSED";
	return (
		<li className={styles.order} data-task={task ? true : undefined} data-finished={finished || undefined}>
			<Link href={`/orders/${order.id}`} aria-label={`Đơn ${order.orderCode} tại ${order.labName ?? "Film Lab"}`}>
				<div className={styles.orderMain}>
					<h2>{order.labName ?? "Film Lab"}</h2>
					<p>
						Đơn {order.orderCode}, {`${order.rollCount}\u00a0cuộn`}
					</p>
				</div>
				<div className={styles.orderState}>
					{isHalted(order.status) ? null : <MiniFilmStrip steps={buildJourney(order)} />}
					<p>
						<b>{orderStatusLabel(order.status)}</b>
						{task ? <span>{task}</span> : null}
					</p>
				</div>
				<div className={styles.orderPrice}>
					<strong>{formatMoney(order.finalTotalVnd ?? order.estimatedTotalVnd)}</strong>
					{due && !finished && order.status !== "DELIVERED" ? <span>Hẹn trả {formatDay(due)}</span> : null}
				</div>
				<ChevronRight aria-hidden="true" />
			</Link>
		</li>
	);
}
