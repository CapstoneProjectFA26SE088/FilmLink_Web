"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { ResizableSideSheet } from "@/components/shared/feedback/resizable-side-sheet";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { TablePagination } from "@/components/shared/pagination/table-pagination";
import { OrderStatusBadge, StatusBadge } from "@/components/shared/status/status-badge";
import { formatDateOnly, formatMoney } from "@/lib/format";
import { fetchLabCustomerOrders, LabOwnerApiError, type LabCustomer } from "@/lib/lab-owner-api";
import styles from "./customers.module.css";

const PAGE_SIZE = 20;

/** UC14: mọi đơn của một khách tại lab này. Mở từ link thì chưa có `customer`, chỉ hiện lịch sử đơn. */
export function CustomerOrdersSheet({
	accountId,
	customer,
	highlight,
	onClose,
}: {
	accountId: number;
	customer?: LabCustomer;
	highlight: string;
	onClose: () => void;
}) {
	const [page, setPage] = useState(0);
	const orders = useQuery({
		queryKey: ["lab-owner", "customer-orders", accountId, page],
		queryFn: ({ signal }) => fetchLabCustomerOrders(accountId, page, PAGE_SIZE, signal),
		placeholderData: keepPreviousData,
		retry: (count, error) => !(error instanceof LabOwnerApiError && error.status === 404) && count < 1,
	});
	const notFound = orders.error instanceof LabOwnerApiError && orders.error.status === 404;
	const code = highlight.toLocaleUpperCase("vi-VN");

	return (
		<ResizableSideSheet
			open
			onOpenChange={(open) => { if (!open) onClose(); }}
			storageKey="filmlink:lab-customer-drawer-width"
			title={customer?.displayName ?? "Lịch sử đơn của khách"}
			description={
				customer
					? `${customer.orderCount} đơn tại lab, tổng ${formatMoney(customer.totalServiceValueVnd)}. ${customer.contactPhone ? `Điện thoại ${customer.contactPhone}.` : "Đơn gần nhất không để lại số điện thoại."}`
					: undefined
			}
			headerBadge={customer?.accountLocked ? <StatusBadge label="Tài khoản bị khóa" tone="danger" icon={LockKeyhole} /> : null}
		>
			{notFound ? (
				<StatePanel variant="empty" title="Khách này chưa có đơn tại lab" description="Bạn chỉ xem được khách đã đặt đơn tại lab của mình." />
			) : orders.isError ? (
				<StatePanel variant="error" title="Không tải được lịch sử đơn" description={orders.error.message} onRetry={() => void orders.refetch()} />
			) : !orders.data ? (
				<StatePanel variant="loading" rows={4} label="Đang tải lịch sử đơn…" />
			) : (
				<>
					<ul className={styles.orders} aria-label="Đơn tại lab, mới nhất trước" aria-busy={orders.isFetching}>
						{orders.data.content.map((order) => (
							<li key={order.orderId} data-cancelled={order.status === "CANCELLED" || undefined}>
								<Link href={`/lab-owner/orders/${order.orderId}`}>
									<span>
										<b>{code && order.orderCode.toUpperCase().includes(code) ? <mark>{order.orderCode}</mark> : order.orderCode}</b>
										<small>{formatDateOnly(order.createdAt)}, {order.rollCount} cuộn</small>
									</span>
									<OrderStatusBadge value={order.status} />
									<strong>{formatMoney(order.totalVnd)}</strong>
								</Link>
							</li>
						))}
					</ul>
					<TablePagination page={page} totalPages={orders.data.totalPages} hasNext={orders.data.hasNext} onPageChange={setPage} />
				</>
			)}
		</ResizableSideSheet>
	);
}
