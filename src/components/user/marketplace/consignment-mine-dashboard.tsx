"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	CalendarDays,
	CalendarPlus,
	Camera,
	ExternalLink,
	Eye,
	ShoppingBag,
	Store,
	TrendingUp,
	Wallet,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { ResizableSideSheet } from "@/components/shared/feedback/resizable-side-sheet";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { TablePagination } from "@/components/shared/pagination/table-pagination";
import { ConsignmentItemReviewBody } from "@/components/user/marketplace/consignment-item-review-body";
import {
	handoverMethodLabel,
	paymentMethodLabel,
	payoutStatusLabel,
} from "@/components/shared/status/labels";
import {
	CONSIGNMENT_BOOKING_STATUS_LABELS,
	CONSIGNMENT_CLOSING_REASON_LABELS,
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	CONSIGNMENT_LISTING_STATUS_LABELS,
	CONSIGNMENT_SALE_STATUS_LABELS,
	consignmentApi,
	consignmentQueryKeys,
	fetchSellerItemsByStatuses,
	mapConsignmentErrorMessage,
	type BuyerSale,
} from "@/lib/consignment-api";
import {
	CONSIGNMENT_LIFECYCLE_GROUPS,
	getGroupStatuses,
	type ConsignmentLifecycleGroup,
	type ConsignmentTrackingSection,
} from "@/lib/consignment-hub";
import { formatDate, formatMoney } from "@/lib/format";
import { isSafeHttpUrl } from "@/lib/photographer-api";
import { cn } from "@/lib/utils";

const TRACKING_HEADERS: Record<
	ConsignmentTrackingSection,
	{ title: string; subtitle: string; icon: typeof CalendarDays }
> = {
	bookings: {
		title: "Lịch hẹn gửi máy",
		subtitle: "Theo dõi các lịch hẹn mang thiết bị tới Film Lab kiểm định.",
		icon: CalendarDays,
	},
	items: {
		title: "Thiết bị đang gửi",
		subtitle: "Xem biên bản kiểm định, xếp hạng tình trạng và đề nghị giá từ Film Lab.",
		icon: Camera,
	},
	sales: {
		title: "Doanh số ký gửi",
		subtitle: "Theo dõi giá bán, phí ký gửi, hoa hồng nền tảng và số tiền thực nhận.",
		icon: TrendingUp,
	},
	purchases: {
		title: "Đơn mua của tôi",
		subtitle: "Kiểm tra trạng thái thanh toán VNPay và lịch hẹn nhận hàng tại Film Lab.",
		icon: ShoppingBag,
	},
	payouts: {
		title: "Đợt chi trả",
		subtitle: "Lịch sử đối soát và chuyển khoản tiền ký gửi vào tài khoản ngân hàng.",
		icon: Wallet,
	},
};

function SellerItemDetailDrawer({
	itemId,
	onClose,
}: {
	itemId: number | null;
	onClose: () => void;
}) {
	const detailQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItemDetail(itemId ?? 0),
		queryFn: () => consignmentApi.sellerItem(itemId ?? 0),
		enabled: itemId !== null && itemId > 0,
	});
	const payoutAccountQuery = useQuery({
		queryKey: consignmentQueryKeys.payoutAccount,
		queryFn: () => consignmentApi.getPayoutAccount(),
		enabled: itemId !== null && itemId > 0,
		staleTime: 60_000,
	});

	const detail = detailQuery.data;

	return (
		<ResizableSideSheet
			open={itemId !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			storageKey="filmlink:seller-consignment-drawer-width"
			defaultWidth={760}
			title={detail ? detail.item.itemName : "Chi tiết thiết bị ký gửi"}
			description={
				detail
					? `${CONSIGNMENT_ITEM_TYPE_LABELS[detail.item.itemType] ?? detail.item.itemType} · ${detail.item.labName ?? `Lab #${detail.item.filmLabId ?? "—"}`}`
					: "Xem biên bản kiểm định, lịch sử đề xuất giá và trạng thái mở bán."
			}
			headerBadge={
				detail ? (
					<span className="marketplace-status">
						{CONSIGNMENT_ITEM_STATUS_LABELS[detail.item.status] ?? detail.item.status}
					</span>
				) : undefined
			}
			footer={
				<div className="flex flex-wrap items-center justify-end gap-2">
					<Button type="button" variant="outline" onClick={onClose}>
						Đóng
					</Button>
				</div>
			}
		>
			{detailQuery.isLoading ? (
				<StatePanel
					variant="loading"
					rows={4}
					label="Đang tải biên bản và đề xuất giá…"
				/>
			) : detailQuery.error ? (
				<StatePanel
					variant="error"
					title="Không tải được chi tiết thiết bị"
					description={mapConsignmentErrorMessage(detailQuery.error)}
					onRetry={() => void detailQuery.refetch()}
				/>
			) : detail ? (
				<ConsignmentItemReviewBody
					detail={detail}
					payoutAccount={payoutAccountQuery.data}
					payoutAccountLoading={payoutAccountQuery.isLoading}
					onRefreshDetail={() => void detailQuery.refetch()}
				/>
			) : null}
		</ResizableSideSheet>
	);
}

function BuyerSaleDetailModal({
	saleId,
	fallbackSale,
	onClose,
}: {
	saleId: number | null;
	fallbackSale: BuyerSale | null;
	onClose: () => void;
}) {
	const detailQuery = useQuery({
		queryKey: consignmentQueryKeys.buyerSaleDetail(saleId ?? 0),
		queryFn: () => consignmentApi.buyerSale(saleId ?? 0),
		enabled: saleId !== null && saleId > 0,
		initialData: fallbackSale ?? undefined,
		initialDataUpdatedAt: 0,
	});
	const sale = detailQuery.data;

	return (
		<Dialog
			open={saleId !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>
						{sale ? `Đơn mua ${sale.saleCode}` : "Chi tiết đơn mua ký gửi"}
					</DialogTitle>
				</DialogHeader>
				{detailQuery.isLoading && !sale ? (
					<StatePanel variant="loading" rows={3} label="Đang tải đơn mua…" />
				) : sale ? (
					<div className="grid gap-3 text-sm">
						<p className="font-medium">
							{sale.listingTitle ?? sale.listing?.title ?? `Đơn #${sale.id}`}
						</p>
						<div className="grid gap-1 text-xs text-muted-foreground">
							<span>
								Film Lab: {sale.labName ?? `Lab #${sale.filmLabId ?? "—"}`}
							</span>
							<span>
								Trạng thái:{" "}
								{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ?? sale.status}
							</span>
							<span>Thanh toán: {paymentMethodLabel(sale.paymentMethod)}</span>
							<span>Nhận hàng: {handoverMethodLabel(sale.handoverMethod)}</span>
							<span className="tabular-nums">
								Tổng tiền: {formatMoney(sale.totalVnd)}
							</span>
							<span className="tabular-nums">
								Hạn thanh toán: {formatDate(sale.paymentDueAt)}
							</span>
							{sale.handedOverAt ? (
								<span className="tabular-nums">
									Bàn giao lúc: {formatDate(sale.handedOverAt)}
								</span>
							) : null}
							{sale.cancellationReason ? (
								<span className="text-danger">
									Lý do hủy: {sale.cancellationReason}
								</span>
							) : null}
						</div>
						{sale.listingId ? (
							<div className="flex justify-end">
								<Link
									href={`/marketplace/${sale.listingId}`}
									className={buttonVariants({ variant: "outline", size: "sm" })}
									onClick={onClose}
								>
									Xem tin đăng
								</Link>
							</div>
						) : null}
					</div>
				) : (
					<InlineMessage tone="error">
						Không thể tải thông tin đơn mua.
					</InlineMessage>
				)}
			</DialogContent>
		</Dialog>
	);
}

export function ConsignmentTrackingPanel({
	section,
}: {
	section: ConsignmentTrackingSection;
}) {
	const [bookingStatus, setBookingStatus] = useState("");
	const [bookingPage, setBookingPage] = useState(0);
	const [itemGroup, setItemGroup] = useState<ConsignmentLifecycleGroup>("ALL");
	const [itemStatus, setItemStatus] = useState("");
	const [itemPage, setItemPage] = useState(0);
	const [salesPage, setSalesPage] = useState(0);
	const [purchasesPage, setPurchasesPage] = useState(0);
	const [payoutsPage, setPayoutsPage] = useState(0);
	const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
	const [selectedBuyerSale, setSelectedBuyerSale] = useState<BuyerSale | null>(null);

	const activeGroupStatuses = getGroupStatuses(itemGroup, "seller");
	const isGroupedMultiQuery = itemGroup !== "ALL" && itemStatus === "";

	const bookingsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerBookings({
			status: bookingStatus || undefined,
			page: bookingPage,
		}),
		queryFn: () =>
			consignmentApi.sellerBookings({
				status: bookingStatus || undefined,
				page: bookingPage,
				size: 20,
			}),
		enabled: section === "bookings",
	});
	const itemsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItems({
			status: itemStatus || undefined,
			page: itemPage,
		}),
		queryFn: () =>
			consignmentApi.sellerItems({
				status: itemStatus || undefined,
				page: itemPage,
				size: 20,
			}),
		enabled: section === "items" && !isGroupedMultiQuery,
	});
	const groupedItemsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItemsGroup(itemGroup, activeGroupStatuses),
		queryFn: () => fetchSellerItemsByStatuses(activeGroupStatuses, 50),
		enabled: section === "items" && isGroupedMultiQuery,
	});
	const salesQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerSales(salesPage),
		queryFn: () => consignmentApi.sellerSales({ page: salesPage, size: 20 }),
		enabled: section === "sales",
	});
	const buyerSalesQuery = useQuery({
		queryKey: consignmentQueryKeys.buyerSales(purchasesPage),
		queryFn: () => consignmentApi.buyerSales({ page: purchasesPage, size: 20 }),
		enabled: section === "purchases",
	});
	const payoutsQuery = useQuery({
		queryKey: consignmentQueryKeys.myPayouts(payoutsPage),
		queryFn: () => consignmentApi.myPayouts({ page: payoutsPage, size: 20 }),
		enabled: section === "payouts",
	});

	const header = TRACKING_HEADERS[section];
	const HeaderIcon = header.icon;

	const bookNowAction = (
		<Link
			href="/marketplace/my-hub/booking"
			className={buttonVariants({ className: "rounded-full px-5" })}
		>
			<CalendarPlus className="size-4" aria-hidden="true" />
			Đặt lịch ký gửi ngay
		</Link>
	);

	return (
		<section className="flex flex-col gap-5">
			<div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
				<div className="flex items-start gap-3">
					<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
						<HeaderIcon className="size-5" aria-hidden="true" />
					</span>
					<div>
						<h2 className="text-xl font-semibold text-foreground">{header.title}</h2>
						<p className="mt-0.5 text-[15px] text-text-secondary">{header.subtitle}</p>
					</div>
				</div>
			</div>

			{section === "bookings" ? (
				<div className="grid gap-4">
					<div className="flex flex-wrap items-center justify-end gap-2">
						<StitchDropdown
							ariaLabel="Lọc trạng thái lịch hẹn"
							className="w-full sm:max-w-xs"
							value={bookingStatus}
							onValueChange={(value) => {
								setBookingStatus(value);
								setBookingPage(0);
							}}
							options={[
								{ value: "", label: "Tất cả trạng thái" },
								...Object.entries(CONSIGNMENT_BOOKING_STATUS_LABELS).map(
									([value, label]) => ({ value, label }),
								),
							]}
						/>
					</div>
					{bookingsQuery.isLoading ? (
						<StatePanel variant="loading" rows={3} label="Đang tải lịch hẹn ký gửi…" />
					) : bookingsQuery.error ? (
						<StatePanel
							variant="error"
							title="Không tải được lịch hẹn"
							description={mapConsignmentErrorMessage(bookingsQuery.error)}
							onRetry={() => void bookingsQuery.refetch()}
						/>
					) : bookingsQuery.data?.content.length ? (
						<div className="marketplace-table-wrap">
							<table className="marketplace-table">
								<thead>
									<tr>
										<th>Mã lịch hẹn</th>
										<th>Film Lab</th>
										<th>Khung giờ</th>
										<th>Số thiết bị</th>
										<th>Trạng thái</th>
									</tr>
								</thead>
								<tbody>
									{bookingsQuery.data.content.map((booking) => (
										<tr key={booking.id}>
											<td data-label="Mã lịch hẹn">
												<strong className="tabular-nums">{booking.bookingCode}</strong>
											</td>
											<td data-label="Film Lab">
												{booking.labName ?? `Lab #${booking.filmLabId}`}
											</td>
											<td data-label="Khung giờ" className="tabular-nums">
												{formatDate(booking.slotStartAt)}
											</td>
											<td data-label="Số thiết bị" className="tabular-nums">
												{booking.itemCount}
											</td>
											<td data-label="Trạng thái">
												<span className="marketplace-status">
													{CONSIGNMENT_BOOKING_STATUS_LABELS[booking.status] ??
														booking.status}
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
							<TablePagination
								page={bookingPage}
								totalPages={bookingsQuery.data.totalPages}
								hasNext={bookingsQuery.data.hasNext}
								onPageChange={setBookingPage}
							/>
						</div>
					) : (
						<StatePanel
							variant="empty"
							icon={CalendarDays}
							title="Chưa có lịch hẹn ký gửi"
							description="Hãy chọn Film Lab để đặt lịch kiểm định thiết bị đầu tiên."
							action={bookNowAction}
						/>
					)}
				</div>
			) : null}

			{section === "items" ? (
				<div className="grid gap-4">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Nhóm trạng thái thiết bị">
							{CONSIGNMENT_LIFECYCLE_GROUPS.map((group) => {
								const active = itemGroup === group.id;
								return (
									<button
										key={group.id}
										type="button"
										role="tab"
										aria-selected={active}
										onClick={() => {
											setItemGroup(group.id);
											setItemStatus("");
											setItemPage(0);
										}}
										className={cn(
											"rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
											active
												? "border-brand bg-brand text-brand-foreground"
												: "border-border bg-surface-muted/60 text-text-secondary hover:text-foreground",
										)}
									>
										{group.sellerLabel}
									</button>
								);
							})}
						</div>
						<StitchDropdown
							ariaLabel="Lọc trạng thái thiết bị"
							className="w-full sm:max-w-xs"
							value={itemStatus}
							onValueChange={(value) => {
								setItemStatus(value);
								setItemPage(0);
							}}
							options={[
								{
									value: "",
									label:
										itemGroup === "ALL"
											? "Tất cả trạng thái"
											: "Tất cả trạng thái trong nhóm",
								},
								...(itemGroup === "ALL"
									? Object.entries(CONSIGNMENT_ITEM_STATUS_LABELS)
									: activeGroupStatuses.map((status): [string, string] => [
											status,
											CONSIGNMENT_ITEM_STATUS_LABELS[status] ?? status,
										])
								).map(([value, label]) => ({ value, label })),
							]}
						/>
					</div>
					{(isGroupedMultiQuery ? groupedItemsQuery.isLoading : itemsQuery.isLoading) ? (
						<StatePanel variant="loading" rows={3} label="Đang tải thiết bị ký gửi…" />
					) : (isGroupedMultiQuery ? groupedItemsQuery.error : itemsQuery.error) ? (
						<StatePanel
							variant="error"
							title="Không tải được thiết bị"
							description={mapConsignmentErrorMessage(
								isGroupedMultiQuery ? groupedItemsQuery.error : itemsQuery.error,
							)}
							onRetry={() =>
								void (isGroupedMultiQuery
									? groupedItemsQuery.refetch()
									: itemsQuery.refetch())
							}
						/>
					) : (
						(() => {
							const visibleItems = isGroupedMultiQuery
								? (groupedItemsQuery.data ?? [])
								: (itemsQuery.data?.content ?? []);
							if (visibleItems.length === 0) {
								return (
									<StatePanel
										variant="empty"
										icon={Camera}
										title={
											itemGroup === "ALL" && !itemStatus
												? "Chưa có thiết bị ký gửi"
												: "Không có thiết bị trong nhóm trạng thái này"
										}
										description={
											itemGroup === "ALL" && !itemStatus
												? "Thiết bị của bạn sẽ xuất hiện sau khi tạo lịch hẹn kiểm định."
												: "Thử chuyển sang nhóm quy trình khác hoặc đặt lại bộ lọc trạng thái."
										}
										action={bookNowAction}
									/>
								);
							}
							return (
								<div className="marketplace-table-wrap">
									<table className="marketplace-table">
										<thead>
											<tr>
												<th>Thiết bị</th>
												<th>Film Lab</th>
												<th>Giá mong muốn / Chốt</th>
												<th>Trạng thái</th>
												<th>Thao tác</th>
											</tr>
										</thead>
										<tbody>
											{visibleItems.map((item) => (
												<tr key={item.id}>
													<td data-label="Thiết bị">
														<strong>{item.itemName}</strong>
														<div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
															<span>
																{CONSIGNMENT_ITEM_TYPE_LABELS[item.itemType] ??
																	item.itemType}
																{item.grade ? ` · Hạng ${item.grade}` : ""}
															</span>
															{item.listingId ? (
																<Link
																	href={`/marketplace/${item.listingId}`}
																	className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
																>
																	<ExternalLink className="size-3.5" aria-hidden="true" />
																	<span>Xem tin đăng</span>
																</Link>
															) : null}
														</div>
													</td>
													<td data-label="Film Lab">
														{item.labName ?? `Lab #${item.filmLabId ?? "—"}`}
													</td>
													<td data-label="Giá" className="tabular-nums">
														<span className="whitespace-nowrap">
															{formatMoney(item.agreedPriceVnd ?? item.desiredPriceVnd)}
														</span>
														{item.pendingOffer ? (
															<div className="mt-0.5 text-[13px] font-medium text-brand whitespace-nowrap tabular-nums">
																Chờ chốt #{item.pendingOffer.roundNumber}:{" "}
																{formatMoney(item.pendingOffer.priceVnd)}
															</div>
														) : null}
														{item.sellerPayoutVnd !== null ? (
															<div className="mt-0.5 text-[13px] text-emerald-700 dark:text-emerald-300 whitespace-nowrap tabular-nums">
																Thực nhận: {formatMoney(item.sellerPayoutVnd)}
															</div>
														) : null}
													</td>
													<td data-label="Trạng thái">
														<span className="marketplace-status">
															{CONSIGNMENT_ITEM_STATUS_LABELS[item.status] ??
																item.status}
														</span>
														{item.listingStatus ? (
															<div className="mt-1 text-xs text-text-secondary">
																Tin:{" "}
																{CONSIGNMENT_LISTING_STATUS_LABELS[
																	item.listingStatus
																] ?? item.listingStatus}
															</div>
														) : null}
														{item.closingReason ? (
															<div className="mt-1 text-xs text-text-secondary">
																{CONSIGNMENT_CLOSING_REASON_LABELS[
																	item.closingReason
																] ?? item.closingReason}
															</div>
														) : null}
													</td>
													<td data-label="Thao tác">
														<div className="flex flex-wrap items-center gap-1.5">
															{item.pendingOffer ? (
																<Link
																	href={`/marketplace/my-hub/offers?itemId=${item.id}`}
																	className={buttonVariants({ size: "sm" })}
																>
																	Duyệt giá
																</Link>
															) : null}
															<Button
																type="button"
																size="sm"
																variant="outline"
																onClick={() => setSelectedItemId(item.id)}
															>
																<Eye className="size-3.5" aria-hidden="true" /> Chi tiết
															</Button>
														</div>
													</td>
												</tr>
											))}
										</tbody>
									</table>
									{!isGroupedMultiQuery && itemsQuery.data ? (
										<TablePagination
											page={itemPage}
											totalPages={itemsQuery.data.totalPages}
											hasNext={itemsQuery.data.hasNext}
											onPageChange={setItemPage}
										/>
									) : null}
								</div>
							);
						})()
					)}
				</div>
			) : null}

			{section === "sales" ? (
				salesQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải doanh số ký gửi…" />
				) : salesQuery.error ? (
					<StatePanel
						variant="error"
						title="Không tải được doanh số"
						description={mapConsignmentErrorMessage(salesQuery.error)}
						onRetry={() => void salesQuery.refetch()}
					/>
				) : salesQuery.data?.content.length ? (
					<div className="marketplace-table-wrap">
						<table className="marketplace-table">
							<thead>
								<tr>
									<th>Mã đơn</th>
									<th>Thiết bị</th>
									<th>Giá bán</th>
									<th>Phí &amp; Hoa hồng</th>
									<th>Thực nhận</th>
									<th>Trạng thái</th>
								</tr>
							</thead>
							<tbody>
								{salesQuery.data.content.map((sale) => (
									<tr key={sale.id}>
										<td data-label="Mã đơn">
											<strong className="tabular-nums">{sale.saleCode}</strong>
										</td>
										<td data-label="Thiết bị">
											{sale.itemName ?? "Thiết bị ký gửi"}
										</td>
										<td data-label="Giá bán" className="tabular-nums">
											{formatMoney(sale.itemPriceVnd)}
										</td>
										<td data-label="Phí" className="tabular-nums">
											{formatMoney(sale.consignmentFeeVnd + sale.commissionVnd)}
										</td>
										<td data-label="Thực nhận" className="tabular-nums">
											<strong>{formatMoney(sale.sellerPayoutVnd)}</strong>
										</td>
										<td data-label="Trạng thái">
											<span className="marketplace-status">
												{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ??
													sale.status}
											</span>
											{sale.payoutStatus ? (
												<div className="text-xs text-muted-foreground">
													Chi trả: {payoutStatusLabel(sale.payoutStatus)}
												</div>
											) : null}
										</td>
									</tr>
								))}
							</tbody>
						</table>
						<TablePagination
							page={salesPage}
							totalPages={salesQuery.data.totalPages}
							hasNext={salesQuery.data.hasNext}
							onPageChange={setSalesPage}
						/>
					</div>
				) : (
					<StatePanel
						variant="empty"
						icon={TrendingUp}
						title="Chưa có giao dịch bán thành công"
						description="Đơn bán thiết bị của bạn sẽ được ghi nhận tại đây."
						action={bookNowAction}
					/>
				)
			) : null}

			{section === "purchases" ? (
				buyerSalesQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải đơn mua ký gửi…" />
				) : buyerSalesQuery.error ? (
					<StatePanel
						variant="error"
						title="Không tải được đơn mua"
						description={mapConsignmentErrorMessage(buyerSalesQuery.error)}
						onRetry={() => void buyerSalesQuery.refetch()}
					/>
				) : buyerSalesQuery.data?.content.length ? (
					<div className="marketplace-table-wrap">
						<table className="marketplace-table">
							<thead>
								<tr>
									<th>Mã đơn</th>
									<th>Sản phẩm</th>
									<th>Film Lab</th>
									<th>Tổng tiền</th>
									<th>Trạng thái</th>
									<th>Thao tác</th>
								</tr>
							</thead>
							<tbody>
								{buyerSalesQuery.data.content.map((sale) => (
									<tr key={sale.id}>
										<td data-label="Mã đơn">
											<strong className="tabular-nums">{sale.saleCode}</strong>
										</td>
										<td data-label="Sản phẩm">
											{sale.listingTitle ?? sale.listing?.title ?? "Thiết bị"}
										</td>
										<td data-label="Film Lab">
											{sale.labName ?? `Lab #${sale.filmLabId ?? "—"}`}
										</td>
										<td data-label="Tổng tiền" className="tabular-nums">
											{formatMoney(sale.totalVnd)}
										</td>
										<td data-label="Trạng thái">
											<span className="marketplace-status">
												{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ??
													sale.status}
											</span>
										</td>
										<td data-label="Thao tác">
											<Button
												type="button"
												size="sm"
												variant="outline"
												onClick={() => setSelectedBuyerSale(sale)}
											>
												<ShoppingBag className="size-3.5" aria-hidden="true" /> Xem đơn
											</Button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
						<TablePagination
							page={purchasesPage}
							totalPages={buyerSalesQuery.data.totalPages}
							hasNext={buyerSalesQuery.data.hasNext}
							onPageChange={setPurchasesPage}
						/>
					</div>
				) : (
					<StatePanel
						variant="empty"
						icon={ShoppingBag}
						title="Chưa có đơn mua thiết bị"
						description="Các sản phẩm bạn đặt mua trên chợ ký gửi sẽ hiển thị tại đây."
						action={
							<Link
								href="/marketplace"
								className={buttonVariants({ className: "rounded-full px-5" })}
							>
								<Store className="size-4" aria-hidden="true" />
								Khám phá Chợ thiết bị
							</Link>
						}
					/>
				)
			) : null}

			{section === "payouts" ? (
				payoutsQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải lịch sử chi trả…" />
				) : payoutsQuery.error ? (
					<StatePanel
						variant="error"
						title="Không tải được đợt chi trả"
						description={mapConsignmentErrorMessage(payoutsQuery.error)}
						onRetry={() => void payoutsQuery.refetch()}
					/>
				) : payoutsQuery.data?.content.length ? (
					<div>
						<div className="marketplace-table-wrap">
							<table className="marketplace-table">
								<thead>
									<tr>
										<th>Mã chi trả</th>
										<th>Ngân hàng</th>
										<th>Số tiền</th>
										<th>Trạng thái</th>
										<th>Thời gian</th>
										<th>Biên lai</th>
									</tr>
								</thead>
								<tbody>
									{payoutsQuery.data.content.map((payout) => (
										<tr key={payout.id}>
											<td data-label="Mã chi trả">
												<strong className="tabular-nums">{payout.payoutCode}</strong>
											</td>
											<td data-label="Ngân hàng" className="tabular-nums">
												{payout.bankName ?? "—"}
												{payout.bankAccountNumber
													? ` · •••• ${payout.bankAccountNumber.slice(-4)}`
													: ""}
											</td>
											<td data-label="Số tiền" className="tabular-nums">
												<strong>{formatMoney(payout.amountVnd)}</strong>
											</td>
											<td data-label="Trạng thái">
												<span className="marketplace-status">
													{payoutStatusLabel(payout.status)}
												</span>
											</td>
											<td data-label="Thời gian" className="tabular-nums">
												{formatDate(payout.paidAt ?? payout.createdAt)}
											</td>
											<td data-label="Biên lai">
												{payout.status === "PAID" &&
												isSafeHttpUrl(payout.receiptUrl) ? (
													<a
														className="inline-flex items-center gap-1 text-link hover:underline"
														href={payout.receiptUrl}
														target="_blank"
														rel="noopener noreferrer"
													>
														<span>Xem biên lai</span>
														<ExternalLink className="size-3.5" aria-hidden="true" />
													</a>
												) : payout.status === "PAID" ? (
													"Đang cập nhật"
												) : (
													"—"
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						<TablePagination
							page={payoutsPage}
							totalPages={payoutsQuery.data.totalPages}
							hasNext={payoutsQuery.data.hasNext}
							onPageChange={setPayoutsPage}
						/>
					</div>
				) : (
					<StatePanel
						variant="empty"
						icon={Wallet}
						title="Chưa có đợt chi trả nào"
						description="Tiền bán thiết bị sau thời hạn kiểm tra 7 ngày sẽ được tổng hợp chi trả vào tài khoản ngân hàng của bạn."
						action={bookNowAction}
					/>
				)
			) : null}

			<SellerItemDetailDrawer
				key={`seller-${selectedItemId ?? "none"}`}
				itemId={selectedItemId}
				onClose={() => setSelectedItemId(null)}
			/>
			<BuyerSaleDetailModal
				key={`buyer-${selectedBuyerSale?.id ?? "none"}`}
				saleId={selectedBuyerSale?.id ?? null}
				fallbackSale={selectedBuyerSale}
				onClose={() => setSelectedBuyerSale(null)}
			/>
		</section>
	);
}
