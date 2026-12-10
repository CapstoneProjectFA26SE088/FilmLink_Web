"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	CONSIGNMENT_BOOKING_STATUS_LABELS,
	consignmentApi,
	consignmentQueryKeys,
	mapConsignmentErrorMessage,
	type ConsignmentBooking,
	type ConsignmentItemType,
} from "@/lib/consignment-api";
import { formatDate, formatMoney } from "@/lib/format";
import { photographerApi } from "@/lib/photographer-api";

function formatLocalDate(date: Date): string {
	const yyyy = date.getFullYear();
	const mm = String(date.getMonth() + 1).padStart(2, "0");
	const dd = String(date.getDate()).padStart(2, "0");
	return `${yyyy}-${mm}-${dd}`;
}

function defaultTodayLocalDate(): string {
	return formatLocalDate(new Date());
}

function defaultMaxBookingLocalDate(): string {
	const limit = new Date();
	limit.setDate(limit.getDate() + 14);
	return formatLocalDate(limit);
}

function formatSlotTimeRange(startIso: string, endIso: string): string {
	const fmt = (value: string) => {
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
	};
	return `${fmt(startIso)} – ${fmt(endIso)}`;
}

export function ConsignmentBookingForm({
	onBack,
	onBooked,
	onOpenBalance,
}: {
	onBack: () => void;
	onBooked?: (booking: ConsignmentBooking) => void;
	onOpenBalance?: () => void;
}) {
	const [selectedLabId, setSelectedLabId] = useState<number | null>(null);
	const [date, setDate] = useState(defaultTodayLocalDate);
	const minDate = defaultTodayLocalDate();
	const maxDate = defaultMaxBookingLocalDate();
	const [slotStartAt, setSlotStartAt] = useState("");
	const [itemType, setItemType] = useState<ConsignmentItemType>("CAMERA_BODY");
	const [itemName, setItemName] = useState("");
	const [desiredPrice, setDesiredPrice] = useState("");
	const [description, setDescription] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [createdBooking, setCreatedBooking] = useState<ConsignmentBooking | null>(null);

	const payoutAccountQuery = useQuery({
		queryKey: consignmentQueryKeys.payoutAccount,
		queryFn: () => consignmentApi.getPayoutAccount(),
	});

	const labsQuery = useQuery({
		queryKey: ["photographer", "labs", { page: 0, size: 50, sort: "price" }],
		queryFn: () => photographerApi.labs({ page: 0, size: 50, sort: "price" }),
	});

	const labs = useMemo(() => labsQuery.data?.content ?? [], [labsQuery.data]);
	const activeLabId = selectedLabId ?? labs[0]?.id ?? null;

	const slotsQuery = useQuery({
		queryKey: consignmentQueryKeys.slots(activeLabId ?? 0, date),
		queryFn: () => consignmentApi.slots(activeLabId!, date),
		enabled: Boolean(activeLabId && /^\d{4}-\d{2}-\d{2}$/.test(date)),
	});

	const slots = useMemo(() => slotsQuery.data ?? [], [slotsQuery.data]);
	const activeSlot = useMemo(() => {
		if (slotStartAt && slots.some((slot) => slot.slotStartAt === slotStartAt && slot.available)) {
			return slotStartAt;
		}
		return slots.find((slot) => slot.available)?.slotStartAt ?? "";
	}, [slotStartAt, slots]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending || !activeLabId) return;
		if (!date || date < minDate || date > maxDate) {
			setError("Vui lòng chọn ngày hẹn kiểm định trong vòng 14 ngày tới.");
			return;
		}
		if (!activeSlot) {
			setError("Vui lòng chọn khung giờ kiểm định còn trống tại Film Lab.");
			return;
		}
		const trimmedName = itemName.trim();
		const trimmedDesc = description.trim();
		if (trimmedName.length < 2 || trimmedName.length > 150) {
			setError("Tên sản phẩm cần từ 2 đến 150 ký tự.");
			return;
		}
		if (trimmedDesc.length < 20 || trimmedDesc.length > 2000) {
			setError("Mô tả tình trạng cần tối thiểu 20 ký tự (tối đa 2.000 ký tự).");
			return;
		}
		const parsedPrice = desiredPrice.trim() ? Number(desiredPrice.trim()) : null;
		if (parsedPrice !== null && (!Number.isInteger(parsedPrice) || parsedPrice < 1 || parsedPrice > 500_000_000)) {
			setError("Giá mong muốn phải là số nguyên từ 1 đến 500.000.000 VNĐ.");
			return;
		}

		setPending(true);
		setError(null);
		try {
			const booking = await consignmentApi.createBooking({
				filmLabId: activeLabId,
				slotStartAt: activeSlot,
				item: {
					itemType,
					itemName: trimmedName,
					sellerDescription: trimmedDesc,
					desiredPriceVnd: parsedPrice,
				},
			});
			setCreatedBooking(booking);
			onBooked?.(booking);
		} catch (cause) {
			setError(mapConsignmentErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className="subpage-section marketplace-section">
			<p className="eyebrow">CHỢ KÝ GỬI · LỊCH HẸN TRỰC TIẾP</p>
			<div className="subpage-title-row marketplace-detail-heading">
				<div>
					<h1>Đặt lịch ký gửi tại Film Lab</h1>
					<p>Chọn khung giờ còn trống để mang thiết bị tới lab kiểm định và định giá.</p>
				</div>
				<Button type="button" variant="outline" onClick={onBack}>
					<ArrowLeft data-icon="inline-start" /> Quay lại
				</Button>
			</div>

			{createdBooking ? (
				<div className="rounded-xl border border-border bg-surface p-5 space-y-3">
					<div className="flex items-center gap-2 text-base font-semibold text-success">
						<CheckCircle2 className="size-5" aria-hidden="true" />
						<span>Đặt lịch thành công · Mã lịch hẹn {createdBooking.bookingCode}</span>
					</div>
					<dl className="grid gap-2 text-sm sm:grid-cols-2">
						<div>
							<dt className="text-muted-foreground">Khung giờ kiểm định</dt>
							<dd className="font-medium">
								{formatDate(createdBooking.slotStartAt)} – {formatSlotTimeRange(createdBooking.slotStartAt, createdBooking.slotEndAt)}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Trạng thái</dt>
							<dd className="font-medium">
								{CONSIGNMENT_BOOKING_STATUS_LABELS[createdBooking.status] ?? createdBooking.status}
							</dd>
						</div>
						{createdBooking.item ? (
							<>
								<div>
									<dt className="text-muted-foreground">Sản phẩm</dt>
									<dd className="font-medium">{createdBooking.item.itemName}</dd>
								</div>
								<div>
									<dt className="text-muted-foreground">Giá mong muốn</dt>
									<dd className="font-medium">
										{createdBooking.item.desiredPriceVnd != null
											? formatMoney(createdBooking.item.desiredPriceVnd)
											: "Trao đổi tại lab"}
									</dd>
								</div>
							</>
						) : null}
					</dl>
					<div className="flex flex-wrap gap-2">
						<Button type="button" onClick={() => setCreatedBooking(null)}>
							Đặt thêm lịch khác
						</Button>
						<Button type="button" variant="outline" onClick={onBack}>
							Về chợ ký gửi
						</Button>
					</div>
				</div>
			) : (
				<form className="marketplace-booking-form" onSubmit={(event) => void handleSubmit(event)}>
					{!payoutAccountQuery.isLoading && !payoutAccountQuery.isError && payoutAccountQuery.data === null ? (
						<InlineMessage tone="info" className="mb-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span>
									Bạn chưa thiết lập tài khoản ngân hàng nhận tiền ký gửi. Bạn vẫn có thể đặt lịch trước, nhưng cần cập nhật thông tin ngân hàng trước khi chấp nhận đề xuất giá.
								</span>
								{onOpenBalance ? (
									<Button type="button" size="sm" variant="outline" onClick={onOpenBalance}>
										Thiết lập tài khoản nhận tiền
									</Button>
								) : null}
							</div>
						</InlineMessage>
					) : null}
					<div className="marketplace-form-intro">
						<span>
							<CalendarDays aria-hidden="true" />
						</span>
						<div>
							<strong>Lịch hẹn mang thiết bị đến kiểm định</strong>
							<small>Khung giờ được tải trực tiếp từ lịch nhận ký gửi của Film Lab.</small>
						</div>
					</div>
					<div className="marketplace-form-grid">
						<label className="marketplace-field marketplace-field--wide">
							Tên sản phẩm (2–150 ký tự)
							<Input
								required
								minLength={2}
								maxLength={150}
								value={itemName}
								onChange={(event) => setItemName(event.target.value)}
								placeholder="Ví dụ: Canon AE-1 Program + 50mm f/1.8"
							/>
						</label>
						<div className="marketplace-field">
							<span>Loại sản phẩm</span>
							<StitchDropdown
								ariaLabel="Loại sản phẩm"
								value={itemType}
								onValueChange={(value) => setItemType(value as ConsignmentItemType)}
								options={[
									{ value: "CAMERA_BODY", label: "Thân máy ảnh" },
									{ value: "LENS", label: "Ống kính" },
									{ value: "FILM", label: "Cuộn phim" },
								]}
							/>
						</div>
						<div className="marketplace-field">
							<span>Film Lab nhận ký gửi</span>
							<StitchDropdown
								ariaLabel="Film Lab nhận ký gửi"
								placeholder="Chọn Film Lab"
								value={activeLabId ? String(activeLabId) : ""}
								onValueChange={(value) => {
									setSelectedLabId(!value ? null : Number(value));
									setSlotStartAt("");
								}}
								options={labs.map((lab) => ({
									value: String(lab.id),
									label: `${lab.labName} (${lab.province})`,
								}))}
							/>
						</div>
						<label className="marketplace-field">
							Ngày hẹn
							<Input
								required
								type="date"
								value={date}
								min={minDate}
								max={maxDate}
								onChange={(event) => {
									setDate(event.target.value);
									setSlotStartAt("");
								}}
							/>
							<small className="text-xs text-muted-foreground">
								Đặt lịch kiểm định tối đa trong 14 ngày tới.
							</small>
						</label>
						<div className="marketplace-field">
							<span>Khung giờ trống</span>
							<StitchDropdown
								ariaLabel="Khung giờ trống"
								disabled={slotsQuery.isLoading || slots.every((slot) => !slot.available)}
								value={activeSlot}
								onValueChange={(value) => setSlotStartAt(value)}
								placeholder={
									slotsQuery.isLoading
										? "Đang tải khung giờ…"
										: "Không có khung giờ khả dụng"
								}
								options={slots.map((slot) => ({
									value: slot.slotStartAt,
									disabled: !slot.available,
									label: `${formatSlotTimeRange(slot.slotStartAt, slot.slotEndAt)} (${
										slot.available
											? `còn ${slot.capacity - slot.bookedCount}/${slot.capacity}`
											: "đã đầy"
									})`,
								}))}
							/>
						</div>
						<label className="marketplace-field">
							Giá mong muốn (VNĐ, không bắt buộc)
							<Input
								type="number"
								min={1}
								max={500000000}
								value={desiredPrice}
								onChange={(event) => setDesiredPrice(event.target.value)}
								placeholder="6500000"
							/>
						</label>
						<label className="marketplace-field marketplace-field--wide">
							Mô tả và tình trạng thực tế (20–2.000 ký tự)
							<textarea
								required
								minLength={20}
								maxLength={2000}
								className="marketplace-textarea"
								value={description}
								onChange={(event) => setDescription(event.target.value)}
								placeholder="Mô tả tình trạng hoạt động, ngoại hình, phụ kiện đi kèm và các dấu hiệu sử dụng..."
							/>
						</label>
					</div>

					{error ? <InlineMessage tone="error" className="my-3">{error}</InlineMessage> : null}

					<div className="marketplace-booking-footer">
						<p>
							<Clock3 aria-hidden="true" /> Mang theo thiết bị đúng khung giờ đã chọn để Film Lab kiểm định trực tiếp.
						</p>
						<Button type="submit" disabled={pending || !activeSlot}>
							{pending ? "Đang đặt lịch…" : "Xác nhận đặt lịch ký gửi"}
						</Button>
					</div>
				</form>
			)}
		</section>
	);
}
