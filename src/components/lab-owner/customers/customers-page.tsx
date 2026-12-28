"use client";

import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LockKeyhole, Search, UsersRound } from "lucide-react";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { TablePagination } from "@/components/shared/pagination/table-pagination";
import { StatusBadge } from "@/components/shared/status/status-badge";
import { Button } from "@/components/ui/button";
import { useUrlParams } from "@/hooks/use-url-params";
import { formatDate, formatMoney, formatRelative } from "@/lib/format";
import { fetchLabCustomers, LabOwnerApiError, type LabCustomer } from "@/lib/lab-owner-api";
import pageStyles from "../lab-owner-pages.module.css";
import { CustomerOrdersSheet } from "./customer-orders-sheet";
import styles from "./customers.module.css";

const PAGE_SIZE = 20;
const QUERY_MIN = 2;
const QUERY_MAX = 100;
const SEARCH_DELAY_MS = 350;

/** UC14, SCR-47: khách đã đặt đơn tại lab. Số liệu chỉ tính trên đơn của lab này (BR-44). */
export function CustomersPage() {
	const [params, update] = useUrlParams();
	const q = (params.get("q") ?? "").trim().slice(0, QUERY_MAX);
	const search = q.length >= QUERY_MIN ? q : "";
	const page = Math.max(0, (Number.parseInt(params.get("page") ?? "1", 10) || 1) - 1);
	const customerId = Number(params.get("customer"));

	const [text, setText] = useState(q);
	const timer = useRef<number | undefined>(undefined);
	useEffect(() => () => window.clearTimeout(timer.current), []);

	function onType(value: string) {
		setText(value);
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => {
			const next = value.trim();
			update({ q: next.length >= QUERY_MIN ? next : null, page: null });
		}, SEARCH_DELAY_MS);
	}

	function clearSearch() {
		window.clearTimeout(timer.current);
		setText("");
		update({ q: null, page: null });
	}

	const customers = useQuery({
		queryKey: ["lab-owner", "customers", search, page],
		queryFn: ({ signal }) => fetchLabCustomers(search, page, PAGE_SIZE, signal),
		placeholderData: keepPreviousData,
	});
	const rows = customers.data?.content ?? [];
	const total = customers.data?.totalElements ?? 0;
	const noLab = customers.error instanceof LabOwnerApiError && customers.error.details?.errorCode === "LAB_NOT_FOUND";

	return (
		<div className={pageStyles.page}>
			<header className={pageStyles.heading}>
				<div>
					<h1>Khách hàng</h1>
					<p>Những người đã đặt đơn tại lab, ai đặt gần đây nhất đứng đầu.</p>
				</div>
			</header>

			<section className={pageStyles.panel} aria-labelledby="customers-title" aria-busy={customers.isFetching}>
				<div className={styles.toolbar}>
					<h2 id="customers-title">
						{!customers.data ? "Danh sách khách" : search ? `${total} khách khớp “${search}”` : `${total} khách`}
					</h2>
					<p className={styles.hint} role="status">{text.trim().length === 1 ? `Gõ ít nhất ${QUERY_MIN} ký tự để tìm` : null}</p>
					<label className={styles.search}>
						<Search aria-hidden="true" />
						<span className="sr-only">Tìm theo tên khách hoặc mã đơn</span>
						<input
							type="search"
							placeholder="Tên khách hoặc mã đơn"
							maxLength={QUERY_MAX}
							value={text}
							onChange={(event) => onType(event.target.value)}
						/>
					</label>
				</div>

				{customers.isError ? (
					<div className={styles.state}>
						{noLab ? (
							<StatePanel variant="empty" title="Tài khoản chưa có Film Lab" description="Danh sách khách hiện ra sau khi hồ sơ Film Lab của bạn được duyệt." />
						) : (
							<StatePanel variant="error" title="Không tải được danh sách khách" description={customers.error.message} onRetry={() => void customers.refetch()} />
						)}
					</div>
				) : !customers.data ? (
					<div className={styles.state}><StatePanel variant="loading" rows={5} label="Đang tải danh sách khách…" /></div>
				) : rows.length === 0 ? (
					<div className={styles.state}>
						<StatePanel
							variant="empty"
							icon={UsersRound}
							title={search ? "Không tìm thấy khách nào" : "Chưa có khách nào"}
							description={search ? "Thử một phần tên khách, hoặc mã đơn ghi trên phiếu nhận phim." : "Khách xuất hiện ở đây ngay khi đặt đơn đầu tiên tại lab."}
							action={search ? <Button variant="outline" onClick={clearSearch}>Xem tất cả khách</Button> : undefined}
						/>
					</div>
				) : (
					<>
						<table className={styles.table} data-stale={customers.isPlaceholderData || undefined}>
							<caption className="sr-only">Khách hàng của lab</caption>
							<thead>
								<tr>
									<th scope="col">Khách</th>
									<th scope="col">Điện thoại</th>
									<th scope="col" className={styles.number}>Số đơn</th>
									<th scope="col" className={styles.number}>Tổng tiền</th>
									<th scope="col">Đặt gần nhất</th>
								</tr>
							</thead>
							<tbody>
								{rows.map((customer) => (
									<CustomerRow key={customer.accountId} customer={customer} onOpen={() => update({ customer: customer.accountId })} />
								))}
							</tbody>
						</table>
						<div className={styles.foot}>
							<TablePagination
								page={page}
								totalPages={customers.data.totalPages}
								hasNext={customers.data.hasNext}
								onPageChange={(next) => update({ page: next ? next + 1 : null })}
							/>
							<p>Số đơn gồm cả đơn đã hủy. Tổng tiền không tính đơn đã hủy.</p>
						</div>
					</>
				)}
			</section>

			{Number.isInteger(customerId) && customerId > 0 ? (
				<CustomerOrdersSheet
					key={customerId}
					accountId={customerId}
					customer={rows.find((row) => row.accountId === customerId)}
					highlight={search}
					onClose={() => update({ customer: null })}
				/>
			) : null}
		</div>
	);
}

function CustomerRow({ customer, onOpen }: { customer: LabCustomer; onOpen: () => void }) {
	return (
		<tr>
			<td>
				<button type="button" onClick={onOpen} aria-label={`Xem đơn của ${customer.displayName}`}>{customer.displayName}</button>
				{customer.accountLocked ? <StatusBadge label="Tài khoản bị khóa" tone="danger" icon={LockKeyhole} /> : null}
			</td>
			<td data-label="Điện thoại">
				{customer.contactPhone ? <a href={`tel:${customer.contactPhone}`}>{customer.contactPhone}</a> : <span className={styles.quiet}>Không để lại số</span>}
			</td>
			<td data-label="Số đơn" className={styles.number}>{customer.orderCount}</td>
			<td data-label="Tổng tiền" className={styles.number}>{formatMoney(customer.totalServiceValueVnd)}</td>
			<td data-label="Đặt gần nhất"><time dateTime={customer.lastOrderAt} title={formatDate(customer.lastOrderAt)}>{formatRelative(customer.lastOrderAt)}</time></td>
		</tr>
	);
}
