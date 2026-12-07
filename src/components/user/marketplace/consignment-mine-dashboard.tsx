"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Eye, Handshake, ShoppingBag, Wallet } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { handoverMethodLabel, paymentMethodLabel, payoutStatusLabel } from "@/components/shared/status/labels";
import {
	CONDITION_CHECK_LABELS,
	CONDITION_RESULT_LABELS,
	CONSIGNMENT_BOOKING_STATUS_LABELS,
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	CONSIGNMENT_SALE_STATUS_LABELS,
	consignmentApi,
	consignmentQueryKeys,
	mapConsignmentErrorMessage,
	type BuyerSale,
} from "@/lib/consignment-api";
import { formatDate, formatMoney } from "@/lib/format";

type MineTab = "bookings" | "items" | "sales" | "purchases" | "payouts";

function SellerItemDetailModal({
	itemId,
	onClose,
}: {
	itemId: number | null;
	onClose: () => void;
}) {
	const queryClient = useQueryClient();
	const detailQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItemDetail(itemId ?? 0),
		queryFn: () => consignmentApi.sellerItem(itemId ?? 0),
		enabled: itemId !== null && itemId > 0,
	});

	const acceptMutation = useMutation({
		mutationFn: (offerId: number) => consignmentApi.acceptOffer(offerId),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["consignments"] });
			if (itemId) {
				void queryClient.invalidateQueries({ queryKey: consignmentQueryKeys.sellerItemDetail(itemId) });
			}
		},
	});

	const detail = detailQuery.data;
	const pendingOffer = detail?.offers.find((offer) => offer.status === "PENDING") ?? detail?.item.pendingOffer ?? null;

	return (
		<Dialog open={itemId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
			<DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
				<DialogHeader>
					<DialogTitle>
						{detail ? detail.item.itemName : "Chi tiết thiết bị ký gửi"}
					</DialogTitle>
				</DialogHeader>

				{detailQuery.isLoading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải biên bản và đề xuất giá…" />
				) : detailQuery.error ? (
					<InlineMessage tone="error">{mapConsignmentErrorMessage(detailQuery.error)}</InlineMessage>
				) : detail ? (
					<div className="grid gap-4 text-sm">
						<div className="grid gap-2 rounded-lg border border-border bg-surface-muted p-3 sm:grid-cols-2">
							<div>
								<span className="text-xs text-muted-foreground">Trạng thái</span>
								<p className="font-medium">
									{CONSIGNMENT_ITEM_STATUS_LABELS[detail.item.status] ?? detail.item.status}
								</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Film Lab</span>
								<p className="font-medium">{detail.item.labName ?? `Lab #${detail.item.filmLabId ?? "—"}`}</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Giá mong muốn</span>
								<p className="font-medium">{formatMoney(detail.item.desiredPriceVnd)}</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Giá đã chốt / Chi trả dự kiến</span>
								<p className="font-medium">
									{detail.item.agreedPriceVnd ? formatMoney(detail.item.agreedPriceVnd) : "Chưa chốt"}
									{detail.item.sellerPayoutVnd ? ` (Nhận ${formatMoney(detail.item.sellerPayoutVnd)})` : ""}
								</p>
							</div>
						</div>

						{pendingOffer ? (
							<div className="rounded-lg border border-brand/40 bg-brand-soft/40 p-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<strong className="flex items-center gap-1.5 text-foreground">
											<Handshake className="size-4 text-brand" aria-hidden="true" />
											Đề xuất giá #{pendingOffer.id} · {formatMoney(pendingOffer.priceVnd)}
										</strong>
										<p className="mt-1 text-xs text-muted-foreground">{pendingOffer.justification}</p>
										<p className="mt-1 text-xs text-muted-foreground">
											Hạn phản hồi: {formatDate(pendingOffer.responseDueAt)}
										</p>
									</div>
									<Button
										type="button"
										size="sm"
										disabled={acceptMutation.isPending}
										onClick={() => acceptMutation.mutate(pendingOffer.id)}
									>
										{acceptMutation.isPending ? "Đang xác nhận…" : "Chấp nhận mức giá"}
									</Button>
								</div>
								{acceptMutation.error ? (
									<InlineMessage tone="error" className="mt-2">
										{mapConsignmentErrorMessage(acceptMutation.error)}
									</InlineMessage>
								) : null}
								{acceptMutation.isSuccess ? (
									<InlineMessage tone="success" className="mt-2">
										<span className="inline-flex items-center gap-1">
											<CheckCircle2 className="size-4" aria-hidden="true" /> Đã chốt giá bán thành công.
										</span>
									</InlineMessage>
								) : null}
							</div>
						) : null}

						{detail.conditionReport ? (
							<div className="grid gap-3 rounded-lg border border-border p-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<strong>Biên bản kiểm định ({detail.conditionReport.conclusion})</strong>
									{detail.conditionReport.overallGrade ? (
										<span className="status-pill">Hạng {detail.conditionReport.overallGrade}</span>
									) : null}
								</div>
								{detail.conditionReport.declineReason ? (
									<InlineMessage tone="warning">
										Lý do từ chối: {detail.conditionReport.declineReason}
									</InlineMessage>
								) : null}
								{detail.conditionReport.discrepancyNote ? (
									<p className="text-xs text-muted-foreground">{detail.conditionReport.discrepancyNote}</p>
								) : null}
								{detail.conditionReport.checks.length ? (
									<ul className="grid gap-1.5 sm:grid-cols-2">
										{detail.conditionReport.checks.map((check) => (
											<li
												key={check.checkCode}
												className="flex items-center justify-between rounded border border-border px-2.5 py-1.5 text-xs"
											>
												<span>{CONDITION_CHECK_LABELS[check.checkCode] ?? check.checkCode}</span>
												<strong>{CONDITION_RESULT_LABELS[check.result] ?? check.result}</strong>
											</li>
										))}
									</ul>
								) : null}
								{detail.conditionReport.photos.length ? (
									<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
										{detail.conditionReport.photos.map((photo) => (
											<div key={photo.id} className="relative aspect-square overflow-hidden rounded border border-border">
												<SignedMediaImage
													src={photo.downloadUrl ?? null}
													alt={`Ảnh kiểm định ${photo.displayOrder}`}
													className="absolute inset-0"
													sizes="120px"
													onRefreshUrl={() => void detailQuery.refetch()}
												/>
											</div>
										))}
									</div>
								) : null}
							</div>
						) : (
							<p className="text-xs text-muted-foreground">Thiết bị chưa có biên bản kiểm định tại Lab.</p>
						)}
					</div>
				) : null}
			</DialogContent>
		</Dialog>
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
		<Dialog open={saleId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>{sale ? `Đơn mua ${sale.saleCode}` : "Chi tiết đơn mua ký gửi"}</DialogTitle>
				</DialogHeader>
				{detailQuery.isLoading && !sale ? (
					<StatePanel variant="loading" rows={3} label="Đang tải đơn mua…" />
				) : sale ? (
					<div className="grid gap-3 text-sm">
						<p className="font-medium">{sale.listingTitle ?? sale.listing?.title ?? `Đơn #${sale.id}`}</p>
						<div className="grid gap-1 text-xs text-muted-foreground">
							<span>Film Lab: {sale.labName ?? `Lab #${sale.filmLabId ?? "—"}`}</span>
							<span>Trạng thái: {CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ?? sale.status}</span>
							<span>Thanh toán: {paymentMethodLabel(sale.paymentMethod)}</span>
							<span>Nhận hàng: {handoverMethodLabel(sale.handoverMethod)}</span>
							<span>Tổng tiền: {formatMoney(sale.totalVnd)}</span>
							<span>Hạn thanh toán: {formatDate(sale.paymentDueAt)}</span>
							{sale.handedOverAt ? <span>Bàn giao lúc: {formatDate(sale.handedOverAt)}</span> : null}
							{sale.cancellationReason ? (
								<span className="text-danger">Lý do hủy: {sale.cancellationReason}</span>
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
					<InlineMessage tone="error">Không thể tải thông tin đơn mua.</InlineMessage>
				)}
			</DialogContent>
		</Dialog>
	);
}

export function ConsignmentMineDashboard({
	onBack,
	onBookConsignment,
	onOpenBalance,
}: {
	onBack: () => void;
	onBookConsignment: () => void;
	onOpenBalance: () => void;
}) {
	const [tab, setTab] = useState<MineTab>("bookings");
	const [bookingStatus, setBookingStatus] = useState("");
	const [bookingPage, setBookingPage] = useState(0);
	const [itemStatus, setItemStatus] = useState("");
	const [itemPage, setItemPage] = useState(0);
	const [salesPage, setSalesPage] = useState(0);
	const [purchasesPage, setPurchasesPage] = useState(0);
	const [payoutsPage, setPayoutsPage] = useState(0);
	const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
	const [selectedBuyerSale, setSelectedBuyerSale] = useState<BuyerSale | null>(null);

	const bookingsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerBookings({ status: bookingStatus || undefined, page: bookingPage }),
		queryFn: () => consignmentApi.sellerBookings({ status: bookingStatus || undefined, page: bookingPage, size: 20 }),
		enabled: tab === "bookings",
	});
	const itemsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItems({ status: itemStatus || undefined, page: itemPage }),
		queryFn: () => consignmentApi.sellerItems({ status: itemStatus || undefined, page: itemPage, size: 20 }),
		enabled: tab === "items",
	});
	const salesQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerSales(salesPage),
		queryFn: () => consignmentApi.sellerSales({ page: salesPage, size: 20 }),
		enabled: tab === "sales",
	});
	const buyerSalesQuery = useQuery({
		queryKey: consignmentQueryKeys.buyerSales(purchasesPage),
		queryFn: () => consignmentApi.buyerSales({ page: purchasesPage, size: 20 }),
		enabled: tab === "purchases",
	});
	const payoutsQuery = useQuery({
		queryKey: consignmentQueryKeys.myPayouts(payoutsPage),
		queryFn: () => consignmentApi.myPayouts({ page: payoutsPage, size: 20 }),
		enabled: tab === "payouts",
	});

	const tabs: { id: MineTab; label: string }[] = [
		{ id: "bookings", label: "Lịch hẹn gửi máy" },
		{ id: "items", label: "Thiết bị đang gửi" },
		{ id: "sales", label: "Doanh số ký gửi" },
		{ id: "purchases", label: "Đơn mua của tôi" },
		{ id: "payouts", label: "Đợt chi trả" },
	];

	return (
		<section className="subpage-section marketplace-section">
			<p className="eyebrow">CHỢ KÝ GỬI · BẢNG ĐIỀU KHIỂN CÁ NHÂN</p>
			<div className="subpage-title-row marketplace-detail-heading">
				<div>
					<h1>Ký gửi &amp; Đơn mua của tôi</h1>
					<p>Theo dõi lịch hẹn kiểm định, đề xuất giá, đơn mua thiết bị và lịch sử chi trả.</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button type="button" variant="outline" onClick={onOpenBalance}>
						<Wallet data-icon="inline-start" /> Tài khoản nhận tiền
					</Button>
					<Button type="button" onClick={onBookConsignment}>
						Đặt lịch ký gửi
					</Button>
					<Button type="button" variant="outline" onClick={onBack}>
						<ArrowLeft data-icon="inline-start" /> Quay lại chợ
					</Button>
				</div>
			</div>

			<div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Phân mục ký gửi cá nhân">
				{tabs.map((item) => (
					<Button
						key={item.id}
						type="button"
						size="sm"
						variant={tab === item.id ? "default" : "outline"}
						onClick={() => setTab(item.id)}
					>
						{item.label}
					</Button>
				))}
			</div>

			{tab === "bookings" ? (
				<div className="grid gap-3">
					<div className="flex items-center justify-end">
						<select
							className="marketplace-select max-w-xs"
							aria-label="Lọc trạng thái lịch hẹn"
							value={bookingStatus}
							onChange={(event) => {
								setBookingStatus(event.target.value);
								setBookingPage(0);
							}}
						>
							<option value="">Tất cả trạng thái</option>
							{Object.entries(CONSIGNMENT_BOOKING_STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>{label}</option>
							))}
						</select>
					</div>
					{bookingsQuery.isLoading ? (
						<StatePanel variant="loading" rows={3} label="Đang tải lịch hẹn ký gửi…" />
					) : bookingsQuery.error ? (
						<StatePanel variant="error" title="Không tải được lịch hẹn" description={mapConsignmentErrorMessage(bookingsQuery.error)} onRetry={() => void bookingsQuery.refetch()} />
					) : bookingsQuery.data?.content.length ? (
						<div className="marketplace-table-wrap">
							<table className="marketplace-table">
								<thead>
									<tr><th>Mã lịch hẹn</th><th>Film Lab</th><th>Khung giờ</th><th>Số thiết bị</th><th>Trạng thái</th></tr>
								</thead>
								<tbody>
									{bookingsQuery.data.content.map((booking) => (
										<tr key={booking.id}>
											<td data-label="Mã lịch hẹn"><strong>{booking.bookingCode}</strong></td>
											<td data-label="Film Lab">{booking.labName ?? `Lab #${booking.filmLabId}`}</td>
											<td data-label="Khung giờ">{formatDate(booking.slotStartAt)}</td>
											<td data-label="Số thiết bị">{booking.itemCount}</td>
											<td data-label="Trạng thái">
												<span className="marketplace-status">
													{CONSIGNMENT_BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
							{bookingsQuery.data.totalPages > 1 ? (
								<div className="mt-3 flex items-center justify-between gap-2 text-xs">
									<Button type="button" size="sm" variant="outline" disabled={bookingPage <= 0} onClick={() => setBookingPage((p) => Math.max(0, p - 1))}>Trang trước</Button>
									<span>Trang {bookingPage + 1}/{bookingsQuery.data.totalPages}</span>
									<Button type="button" size="sm" variant="outline" disabled={!bookingsQuery.data.hasNext} onClick={() => setBookingPage((p) => p + 1)}>Trang sau</Button>
								</div>
							) : null}
						</div>
					) : (
						<StatePanel variant="empty" title="Chưa có lịch hẹn ký gửi" description="Hãy chọn Film Lab để đặt lịch kiểm định thiết bị đầu tiên." />
					)}
				</div>
			) : null}

			{tab === "items" ? (
				<div className="grid gap-3">
					<div className="flex items-center justify-end">
						<select
							className="marketplace-select max-w-xs"
							aria-label="Lọc trạng thái thiết bị"
							value={itemStatus}
							onChange={(event) => {
								setItemStatus(event.target.value);
								setItemPage(0);
							}}
						>
							<option value="">Tất cả trạng thái</option>
							{Object.entries(CONSIGNMENT_ITEM_STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>{label}</option>
							))}
						</select>
					</div>
					{itemsQuery.isLoading ? (
						<StatePanel variant="loading" rows={3} label="Đang tải thiết bị ký gửi…" />
					) : itemsQuery.error ? (
						<StatePanel variant="error" title="Không tải được thiết bị" description={mapConsignmentErrorMessage(itemsQuery.error)} onRetry={() => void itemsQuery.refetch()} />
					) : itemsQuery.data?.content.length ? (
						<div className="marketplace-table-wrap">
							<table className="marketplace-table">
								<thead>
									<tr><th>Thiết bị</th><th>Film Lab</th><th>Giá mong muốn / Chốt</th><th>Trạng thái</th><th>Thao tác</th></tr>
								</thead>
								<tbody>
									{itemsQuery.data.content.map((item) => (
										<tr key={item.id}>
											<td data-label="Thiết bị">
												<strong>{item.itemName}</strong>
												<div className="text-xs text-muted-foreground">
													{CONSIGNMENT_ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}
													{item.grade ? ` · Hạng ${item.grade}` : ""}
												</div>
											</td>
											<td data-label="Film Lab">{item.labName ?? `Lab #${item.filmLabId ?? "—"}`}</td>
											<td data-label="Giá">
												{formatMoney(item.agreedPriceVnd ?? item.desiredPriceVnd)}
												{item.pendingOffer ? (
													<div className="text-xs font-medium text-brand">
														Có đề nghị giá #{item.pendingOffer.id}: {formatMoney(item.pendingOffer.priceVnd)}
													</div>
												) : null}
											</td>
											<td data-label="Trạng thái">
												<span className="marketplace-status">
													{CONSIGNMENT_ITEM_STATUS_LABELS[item.status] ?? item.status}
												</span>
											</td>
											<td data-label="Thao tác">
												<Button type="button" size="sm" variant="outline" onClick={() => setSelectedItemId(item.id)}>
													<Eye className="size-3.5" aria-hidden="true" /> Chi tiết
												</Button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
							{itemsQuery.data.totalPages > 1 ? (
								<div className="mt-3 flex items-center justify-between gap-2 text-xs">
									<Button type="button" size="sm" variant="outline" disabled={itemPage <= 0} onClick={() => setItemPage((p) => Math.max(0, p - 1))}>Trang trước</Button>
									<span>Trang {itemPage + 1}/{itemsQuery.data.totalPages}</span>
									<Button type="button" size="sm" variant="outline" disabled={!itemsQuery.data.hasNext} onClick={() => setItemPage((p) => p + 1)}>Trang sau</Button>
								</div>
							) : null}
						</div>
					) : (
						<StatePanel variant="empty" title="Chưa có thiết bị ký gửi" description="Thiết bị của bạn sẽ xuất hiện sau khi tạo lịch hẹn." />
					)}
				</div>
			) : null}

			{tab === "sales" ? (
				salesQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải doanh số ký gửi…" />
				) : salesQuery.error ? (
					<StatePanel variant="error" title="Không tải được doanh số" description={mapConsignmentErrorMessage(salesQuery.error)} onRetry={() => void salesQuery.refetch()} />
				) : salesQuery.data?.content.length ? (
					<div className="marketplace-table-wrap">
						<table className="marketplace-table">
							<thead>
								<tr><th>Mã đơn</th><th>Thiết bị</th><th>Giá bán</th><th>Phí &amp; Hoa hồng</th><th>Thực nhận</th><th>Trạng thái</th></tr>
							</thead>
							<tbody>
								{salesQuery.data.content.map((sale) => (
									<tr key={sale.id}>
										<td data-label="Mã đơn"><strong>{sale.saleCode}</strong></td>
										<td data-label="Thiết bị">{sale.itemName ?? "Thiết bị ký gửi"}</td>
										<td data-label="Giá bán">{formatMoney(sale.itemPriceVnd)}</td>
										<td data-label="Phí">
											{formatMoney(sale.consignmentFeeVnd + sale.commissionVnd)}
										</td>
										<td data-label="Thực nhận"><strong>{formatMoney(sale.sellerPayoutVnd)}</strong></td>
										<td data-label="Trạng thái">
											<span className="marketplace-status">
												{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ?? sale.status}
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
						{salesQuery.data.totalPages > 1 ? (
							<div className="mt-3 flex items-center justify-between gap-2 text-xs">
								<Button type="button" size="sm" variant="outline" disabled={salesPage <= 0} onClick={() => setSalesPage((p) => Math.max(0, p - 1))}>Trang trước</Button>
								<span>Trang {salesPage + 1}/{salesQuery.data.totalPages}</span>
								<Button type="button" size="sm" variant="outline" disabled={!salesQuery.data.hasNext} onClick={() => setSalesPage((p) => p + 1)}>Trang sau</Button>
							</div>
						) : null}
					</div>
				) : (
					<StatePanel variant="empty" title="Chưa có giao dịch bán thành công" description="Đơn bán thiết bị của bạn sẽ được ghi nhận tại đây." />
				)
			) : null}

			{tab === "purchases" ? (
				buyerSalesQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải đơn mua ký gửi…" />
				) : buyerSalesQuery.error ? (
					<StatePanel variant="error" title="Không tải được đơn mua" description={mapConsignmentErrorMessage(buyerSalesQuery.error)} onRetry={() => void buyerSalesQuery.refetch()} />
				) : buyerSalesQuery.data?.content.length ? (
					<div className="marketplace-table-wrap">
						<table className="marketplace-table">
							<thead>
								<tr><th>Mã đơn</th><th>Sản phẩm</th><th>Film Lab</th><th>Tổng tiền</th><th>Trạng thái</th><th>Thao tác</th></tr>
							</thead>
							<tbody>
								{buyerSalesQuery.data.content.map((sale) => (
									<tr key={sale.id}>
										<td data-label="Mã đơn"><strong>{sale.saleCode}</strong></td>
										<td data-label="Sản phẩm">{sale.listingTitle ?? sale.listing?.title ?? "Thiết bị"}</td>
										<td data-label="Film Lab">{sale.labName ?? `Lab #${sale.filmLabId ?? "—"}`}</td>
										<td data-label="Tổng tiền">{formatMoney(sale.totalVnd)}</td>
										<td data-label="Trạng thái">
											<span className="marketplace-status">
												{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ?? sale.status}
											</span>
										</td>
										<td data-label="Thao tác">
											<Button type="button" size="sm" variant="outline" onClick={() => setSelectedBuyerSale(sale)}>
												<ShoppingBag className="size-3.5" aria-hidden="true" /> Xem đơn
											</Button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
						{buyerSalesQuery.data.totalPages > 1 ? (
							<div className="mt-3 flex items-center justify-between gap-2 text-xs">
								<Button type="button" size="sm" variant="outline" disabled={purchasesPage <= 0} onClick={() => setPurchasesPage((p) => Math.max(0, p - 1))}>Trang trước</Button>
								<span>Trang {purchasesPage + 1}/{buyerSalesQuery.data.totalPages}</span>
								<Button type="button" size="sm" variant="outline" disabled={!buyerSalesQuery.data.hasNext} onClick={() => setPurchasesPage((p) => p + 1)}>Trang sau</Button>
							</div>
						) : null}
					</div>
				) : (
					<StatePanel variant="empty" title="Chưa có đơn mua thiết bị" description="Các sản phẩm bạn đặt mua trên chợ ký gửi sẽ hiển thị tại đây." />
				)
			) : null}

			{tab === "payouts" ? (
				payoutsQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải lịch sử chi trả…" />
				) : payoutsQuery.error ? (
					<StatePanel variant="error" title="Không tải được đợt chi trả" description={mapConsignmentErrorMessage(payoutsQuery.error)} onRetry={() => void payoutsQuery.refetch()} />
				) : payoutsQuery.data?.content.length ? (
					<div>
						<div className="marketplace-table-wrap">
						<table className="marketplace-table">
							<thead>
								<tr><th>Mã chi trả</th><th>Ngân hàng</th><th>Số tiền</th><th>Trạng thái</th><th>Thời gian</th></tr>
							</thead>
							<tbody>
								{payoutsQuery.data.content.map((payout) => (
									<tr key={payout.id}>
										<td data-label="Mã chi trả"><strong>{payout.payoutCode}</strong></td>
										<td data-label="Ngân hàng">
											{payout.bankName ?? "—"}
											{payout.bankAccountNumber ? ` · •••• ${payout.bankAccountNumber.slice(-4)}` : ""}
										</td>
										<td data-label="Số tiền"><strong>{formatMoney(payout.amountVnd)}</strong></td>
										<td data-label="Trạng thái">
											<span className="marketplace-status">{payoutStatusLabel(payout.status)}</span>
										</td>
										<td data-label="Thời gian">{formatDate(payout.paidAt ?? payout.createdAt)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					{payoutsQuery.data.totalPages > 1 ? (
						<div className="mt-3 flex items-center justify-between gap-2 text-xs">
							<Button type="button" size="sm" variant="outline" disabled={payoutsPage <= 0} onClick={() => setPayoutsPage((p) => Math.max(0, p - 1))}>Trang trước</Button>
							<span>Trang {payoutsPage + 1}/{payoutsQuery.data.totalPages}</span>
							<Button type="button" size="sm" variant="outline" disabled={!payoutsQuery.data.hasNext} onClick={() => setPayoutsPage((p) => p + 1)}>Trang sau</Button>
						</div>
					) : null}
				</div>
				) : (
					<StatePanel variant="empty" title="Chưa có đợt chi trả nào" description="Tiền bán thiết bị sau thời hạn kiểm tra 7 ngày sẽ được tổng hợp chi trả vào tài khoản ngân hàng của bạn." />
				)
			) : null}

			<SellerItemDetailModal key={selectedItemId ?? "none"} itemId={selectedItemId} onClose={() => setSelectedItemId(null)} />
			<BuyerSaleDetailModal
				key={selectedBuyerSale?.id ?? "none"}
				saleId={selectedBuyerSale?.id ?? null}
				fallbackSale={selectedBuyerSale}
				onClose={() => setSelectedBuyerSale(null)}
			/>
		</section>
	);
}
