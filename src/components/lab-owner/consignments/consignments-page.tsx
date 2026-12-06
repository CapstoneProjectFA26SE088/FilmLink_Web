"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { handoverMethodLabel, paymentMethodLabel } from "@/components/shared/status/labels";
import { Button } from "@/components/ui/button";
import {
	CONSIGNMENT_BOOKING_STATUS_LABELS,
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	CONSIGNMENT_SALE_STATUS_LABELS,
} from "@/lib/consignment-api";
import {
	checkInLabConsignmentBooking,
	fetchLabConsignmentBookings,
	fetchLabConsignmentItems,
	fetchLabConsignmentSales,
	fetchLabConsignmentSettings,
	formatDate,
	formatMoney,
	updateLabConsignmentSettings,
	type LabConsignmentSettings,
	type LabSaleSummary,
} from "@/lib/lab-owner-api";
import styles from "../lab-owner-pages.module.css";
import { LabConsignmentItemDialog, LabSaleHandoverDialog } from "./consignment-dialogs";

type LabConsignmentTab = "bookings" | "items" | "sales";

function ConsignmentSettingsPanel({
	settings,
	onSaved,
}: {
	settings: LabConsignmentSettings;
	onSaved: (next: LabConsignmentSettings) => void;
}) {
	const [accepting, setAccepting] = useState(settings.isAcceptingConsignments);
	const [feeRate, setFeeRate] = useState(String(settings.consignmentFeeRate ?? 5));
	const [slotMinutes, setSlotMinutes] = useState(String(settings.slotMinutes));
	const [capacity, setCapacity] = useState(String(settings.appointmentsPerSlot));
	const [isDirty, setIsDirty] = useState(false);
	const [syncedUpdatedAt, setSyncedUpdatedAt] = useState(settings.updatedAt);

	if (settings.updatedAt !== syncedUpdatedAt) {
		setSyncedUpdatedAt(settings.updatedAt);
		if (!isDirty) {
			setAccepting(settings.isAcceptingConsignments);
			setFeeRate(String(settings.consignmentFeeRate ?? 5));
			setSlotMinutes(String(settings.slotMinutes));
			setCapacity(String(settings.appointmentsPerSlot));
		}
	}

	const mutation = useMutation({
		mutationFn: () =>
			updateLabConsignmentSettings({
				isAcceptingConsignments: accepting,
				consignmentFeeRate: Number(feeRate),
				slotMinutes: Number(slotMinutes),
				appointmentsPerSlot: Number(capacity),
			}),
		onSuccess: (updated) => {
			setIsDirty(false);
			setSyncedUpdatedAt(updated.updatedAt);
			onSaved(updated);
		},
	});

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		mutation.mutate();
	}

	return (
		<form onSubmit={handleSubmit} className={styles.detailBody}>
			<div className={styles.fieldGrid}>
				<label className="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={accepting}
						onChange={(event) => {
							setIsDirty(true);
							setAccepting(event.target.checked);
						}}
					/>
					<span>Đang mở nhận đặt lịch ký gửi</span>
				</label>
				<label className={styles.fieldLabel}>
					Phí ký gửi Lab (%)
					<input
						className={styles.field}
						type="number"
						min={0}
						max={100}
						step="0.5"
						required
						value={feeRate}
						onChange={(event) => {
							setIsDirty(true);
							setFeeRate(event.target.value);
						}}
					/>
				</label>
				<label className={styles.fieldLabel}>
					Độ dài khung giờ (phút)
					<select
						className={styles.select}
						value={slotMinutes}
						onChange={(event) => {
							setIsDirty(true);
							setSlotMinutes(event.target.value);
						}}
					>
						{[15, 30, 45, 60, 90, 120].map((minutes) => (
							<option key={minutes} value={String(minutes)}>
								{minutes} phút
							</option>
						))}
					</select>
				</label>
				<label className={styles.fieldLabel}>
					Số lượt / khung giờ
					<input
						className={styles.field}
						type="number"
						min={1}
						max={20}
						required
						value={capacity}
						onChange={(event) => {
							setIsDirty(true);
							setCapacity(event.target.value);
						}}
					/>
				</label>
			</div>
			{mutation.error ? (
				<InlineMessage tone="error">
					{mutation.error instanceof Error ? mutation.error.message : "Không thể cập nhật cấu hình ký gửi."}
				</InlineMessage>
			) : null}
			{mutation.isSuccess ? (
				<InlineMessage tone="success">Đã cập nhật cấu hình tiếp nhận ký gửi của Film Lab.</InlineMessage>
			) : null}
			<div className={styles.tableActions}>
				<Button type="submit" size="sm" disabled={mutation.isPending}>
					{mutation.isPending ? "Đang lưu…" : "Lưu cấu hình ký gửi"}
				</Button>
			</div>
		</form>
	);
}

export function ConsignmentsPage() {
	const queryClient = useQueryClient();
	const [tab, setTab] = useState<LabConsignmentTab>("bookings");
	const [bookingDate, setBookingDate] = useState("");
	const [bookingStatus, setBookingStatus] = useState("");
	const [itemStatus, setItemStatus] = useState("");
	const [itemPage, setItemPage] = useState(0);
	const [saleStatus, setSaleStatus] = useState("");
	const [salePage, setSalePage] = useState(0);
	const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
	const [handoverSale, setHandoverSale] = useState<LabSaleSummary | null>(null);

	const bookingsQuery = useQuery({
		queryKey: ["lab", "consignments", "bookings", bookingDate, bookingStatus],
		queryFn: () => fetchLabConsignmentBookings(bookingDate || undefined, bookingStatus || undefined),
	});
	const itemsQuery = useQuery({
		queryKey: ["lab", "consignments", "items", itemStatus, itemPage],
		queryFn: () => fetchLabConsignmentItems(itemStatus || undefined, itemPage, 20),
	});
	const salesQuery = useQuery({
		queryKey: ["lab", "consignments", "sales", saleStatus, salePage],
		queryFn: () => fetchLabConsignmentSales(saleStatus || undefined, salePage, 20),
	});
	const settingsQuery = useQuery({
		queryKey: ["lab", "consignments", "settings"],
		queryFn: () => fetchLabConsignmentSettings(),
	});

	const checkInMutation = useMutation({
		mutationFn: (bookingId: number) => checkInLabConsignmentBooking(bookingId),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["lab", "consignments"] });
		},
	});

	const bookings = bookingsQuery.data ?? [];
	const items = itemsQuery.data?.content ?? [];
	const sales = salesQuery.data?.content ?? [];

	return (
		<div className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Ký gửi thiết bị</p>
					<h1>Kho hàng ký gửi</h1>
					<p>Tiếp nhận lịch hẹn, lập biên bản kiểm định, gửi đề xuất giá, đăng bán và bàn giao tại quầy.</p>
				</div>
			</header>

			<section className={styles.stats}>
				<div className={styles.stat}>
					<span>Lịch hẹn trong ngày</span>
					<strong>{bookings.length}</strong>
				</div>
				<div className={styles.stat}>
					<span>Thiết bị đang quản lý</span>
					<strong>{itemsQuery.data?.totalElements ?? items.length}</strong>
				</div>
				<div className={styles.stat}>
					<span>Đơn bán ký gửi</span>
					<strong>{salesQuery.data?.totalElements ?? sales.length}</strong>
				</div>
				<div className={styles.stat}>
					<span>Trạng thái tiếp nhận</span>
					<strong>
						{settingsQuery.data ? (settingsQuery.data.isAcceptingConsignments ? "Đang mở" : "Tạm đóng") : "—"}
					</strong>
				</div>
			</section>

			<div className="mb-4 flex flex-wrap gap-2">
				<Button type="button" variant={tab === "bookings" ? "default" : "outline"} onClick={() => setTab("bookings")}>
					Lịch hẹn tiếp nhận
				</Button>
				<Button type="button" variant={tab === "items" ? "default" : "outline"} onClick={() => setTab("items")}>
					Thiết bị &amp; Kiểm định
				</Button>
				<Button type="button" variant={tab === "sales" ? "default" : "outline"} onClick={() => setTab("sales")}>
					Đơn bán &amp; Bàn giao
				</Button>
			</div>

			{tab === "bookings" ? (
				<section className={styles.panel}>
					<div className={styles.panelHeader}>
						<div>
							<h2>Lịch hẹn mang thiết bị tới Lab</h2>
							<p>Check-in khi người bán mang thiết bị đến quầy để chuyển sang hàng chờ kiểm định.</p>
						</div>
					</div>
					<div className={styles.tools}>
						<input
							className={styles.search}
							type="date"
							aria-label="Lọc theo ngày hẹn"
							value={bookingDate}
							onChange={(event) => setBookingDate(event.target.value)}
						/>
						<select
							className={styles.select}
							aria-label="Lọc trạng thái lịch hẹn"
							value={bookingStatus}
							onChange={(event) => setBookingStatus(event.target.value)}
						>
							<option value="">Tất cả trạng thái</option>
							{Object.entries(CONSIGNMENT_BOOKING_STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>{label}</option>
							))}
						</select>
					</div>
					{checkInMutation.error ? (
						<InlineMessage tone="error">
							{checkInMutation.error instanceof Error ? checkInMutation.error.message : "Không thể check-in lịch hẹn."}
						</InlineMessage>
					) : null}
					{bookingsQuery.isLoading ? (
						<StatePanel variant="loading" rows={3} label="Đang tải lịch hẹn ký gửi…" />
					) : bookingsQuery.error ? (
						<StatePanel variant="error" title="Không tải được lịch hẹn" description="Vui lòng thử lại." onRetry={() => void bookingsQuery.refetch()} />
					) : (
						<div className={styles.tableWrap}>
							<table className={styles.table}>
								<thead>
									<tr><th>Mã hẹn</th><th>Thiết bị</th><th>Người gửi</th><th>Khung giờ</th><th>Trạng thái</th><th>Thao tác</th></tr>
								</thead>
								<tbody>
									{bookings.map((booking) => (
										<tr key={booking.id}>
											<td><strong>{booking.bookingCode}</strong></td>
											<td>{booking.itemName ?? "Thiết bị ký gửi"}</td>
											<td>{booking.sellerName ?? `#${booking.sellerAccountId}`}</td>
											<td>{formatDate(booking.slotStartAt)}</td>
											<td>
												<span className={styles.badge}>
													{CONSIGNMENT_BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
												</span>
											</td>
											<td>
												{booking.status === "BOOKED" ? (
													<Button
														size="sm"
														disabled={checkInMutation.isPending}
														onClick={() => checkInMutation.mutate(booking.id)}
													>
														Check-in nhận máy
													</Button>
												) : (
													"—"
												)}
											</td>
										</tr>
									))}
									{bookings.length === 0 ? (
										<tr><td colSpan={6} className={styles.empty}>Không có lịch hẹn ký gửi phù hợp trong ngày.</td></tr>
									) : null}
								</tbody>
							</table>
						</div>
					)}
				</section>
			) : null}

			{tab === "items" ? (
				<section className={styles.panel}>
					<div className={styles.panelHeader}>
						<div>
							<h2>Kho thiết bị ký gửi tại Lab</h2>
							<p>Chọn thiết bị để lập biên bản kiểm định, gửi đề xuất giá hoặc đăng bán công khai.</p>
						</div>
					</div>
					<div className={styles.tools}>
						<select
							className={styles.select}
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
						<StatePanel variant="loading" rows={3} label="Đang tải danh sách thiết bị…" />
					) : itemsQuery.error ? (
						<StatePanel variant="error" title="Không tải được kho thiết bị" description="Vui lòng thử lại." onRetry={() => void itemsQuery.refetch()} />
					) : (
						<div className={styles.tableWrap}>
							<table className={styles.table}>
								<thead>
									<tr><th>Thiết bị</th><th>Người gửi</th><th>Giá mong muốn / Chốt</th><th>Xếp hạng</th><th>Trạng thái</th><th>Thao tác</th></tr>
								</thead>
								<tbody>
									{items.map((item) => (
										<tr key={item.id}>
											<td>
												<strong>{item.itemName}</strong>
												<small>{CONSIGNMENT_ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}</small>
											</td>
											<td>{item.sellerName ?? `#${item.sellerAccountId ?? "—"}`}</td>
											<td>{formatMoney(item.agreedPriceVnd ?? item.desiredPriceVnd)}</td>
											<td>{item.grade ? `Hạng ${item.grade}` : "—"}</td>
											<td>
												<span className={styles.badge}>
													{CONSIGNMENT_ITEM_STATUS_LABELS[item.status] ?? item.status}
												</span>
											</td>
											<td>
												<Button size="sm" variant="outline" onClick={() => setSelectedItemId(item.id)}>
													Chi tiết &amp; Xử lý
												</Button>
											</td>
										</tr>
									))}
									{items.length === 0 ? (
										<tr><td colSpan={6} className={styles.empty}>Không có thiết bị ký gửi phù hợp.</td></tr>
									) : null}
								</tbody>
							</table>
							{(itemsQuery.data?.totalPages ?? 0) > 1 ? (
								<div className="mt-3 flex items-center justify-between gap-2 text-xs">
									<Button type="button" size="sm" variant="outline" disabled={itemPage <= 0} onClick={() => setItemPage((p) => Math.max(0, p - 1))}>
										Trang trước
									</Button>
									<span>Trang {itemPage + 1}/{itemsQuery.data?.totalPages ?? 1}</span>
									<Button type="button" size="sm" variant="outline" disabled={!itemsQuery.data?.hasNext} onClick={() => setItemPage((p) => p + 1)}>
										Trang sau
									</Button>
								</div>
							) : null}
						</div>
					)}
				</section>
			) : null}

			{tab === "sales" ? (
				<section className={styles.panel}>
					<div className={styles.panelHeader}>
						<div>
							<h2>Đơn bán &amp; Bàn giao ký gửi</h2>
							<p>Ghi nhận ảnh bàn giao tại quầy cho các đơn ở trạng thái chờ bàn giao.</p>
						</div>
					</div>
					<div className={styles.tools}>
						<select
							className={styles.select}
							aria-label="Lọc trạng thái đơn bán"
							value={saleStatus}
							onChange={(event) => {
								setSaleStatus(event.target.value);
								setSalePage(0);
							}}
						>
							<option value="">Tất cả trạng thái</option>
							{Object.entries(CONSIGNMENT_SALE_STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>{label}</option>
							))}
						</select>
					</div>
					{salesQuery.isLoading ? (
						<StatePanel variant="loading" rows={3} label="Đang tải đơn bán ký gửi…" />
					) : salesQuery.error ? (
						<StatePanel variant="error" title="Không tải được đơn bán" description="Vui lòng thử lại." onRetry={() => void salesQuery.refetch()} />
					) : (
						<div className={styles.tableWrap}>
							<table className={styles.table}>
								<thead>
									<tr><th>Mã đơn</th><th>Thiết bị</th><th>Người mua</th><th>Phương thức</th><th>Tổng tiền</th><th>Trạng thái</th><th>Thao tác</th></tr>
								</thead>
								<tbody>
									{sales.map((sale) => (
										<tr key={sale.id}>
											<td><strong>{sale.saleCode}</strong></td>
											<td>{sale.itemName ?? "Thiết bị ký gửi"}</td>
											<td>{sale.buyerName ?? `#${sale.buyerAccountId}`}</td>
											<td>
												{paymentMethodLabel(sale.paymentMethod)}
												<small>{handoverMethodLabel(sale.handoverMethod)}</small>
											</td>
											<td>{formatMoney(sale.totalVnd)}</td>
											<td>
												<span className={styles.badge}>
													{CONSIGNMENT_SALE_STATUS_LABELS[sale.status] ?? sale.status}
												</span>
											</td>
											<td>
												{sale.status === "AWAITING_HANDOVER" ? (
													<Button size="sm" onClick={() => setHandoverSale(sale)}>
														Bàn giao thiết bị
													</Button>
												) : (
													"—"
												)}
											</td>
										</tr>
									))}
									{sales.length === 0 ? (
										<tr><td colSpan={7} className={styles.empty}>Chưa có đơn bán ký gửi nào.</td></tr>
									) : null}
								</tbody>
							</table>
							{(salesQuery.data?.totalPages ?? 0) > 1 ? (
								<div className="mt-3 flex items-center justify-between gap-2 text-xs">
									<Button type="button" size="sm" variant="outline" disabled={salePage <= 0} onClick={() => setSalePage((p) => Math.max(0, p - 1))}>
										Trang trước
									</Button>
									<span>Trang {salePage + 1}/{salesQuery.data?.totalPages ?? 1}</span>
									<Button type="button" size="sm" variant="outline" disabled={!salesQuery.data?.hasNext} onClick={() => setSalePage((p) => p + 1)}>
										Trang sau
									</Button>
								</div>
							) : null}
						</div>
					)}
				</section>
			) : null}

			<section className={styles.panel} aria-label="Cấu hình tiếp nhận ký gửi">
				<div className={styles.panelHeader}>
					<div>
						<h2>Cấu hình tiếp nhận ký gửi tại Lab</h2>
						<p>Thiết lập trạng thái nhận ký gửi, tỷ lệ phí và khung giờ kiểm định.</p>
					</div>
				</div>
				{settingsQuery.isLoading ? (
					<StatePanel variant="loading" rows={1} label="Đang tải cấu hình…" />
				) : settingsQuery.data ? (
					<ConsignmentSettingsPanel
						settings={settingsQuery.data}
						onSaved={(updated) => queryClient.setQueryData(["lab", "consignments", "settings"], updated)}
					/>
				) : (
					<p className={styles.detailBody}>Không tải được cấu hình tiếp nhận ký gửi.</p>
				)}
			</section>

			<LabConsignmentItemDialog key={selectedItemId ?? "none"} itemId={selectedItemId} onClose={() => setSelectedItemId(null)} />
			<LabSaleHandoverDialog
				key={handoverSale?.id ?? "none"}
				sale={handoverSale}
				onClose={() => setHandoverSale(null)}
			/>
		</div>
	);
}
