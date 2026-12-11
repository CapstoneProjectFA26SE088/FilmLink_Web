"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
	onBooked,
}: {
	onBooked?: (booking: ConsignmentBooking) => void;
}) {
	const queryClient = useQueryClient();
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
	const [createdBooking, setCreatedBooking] = useState<ConsignmentBooking | null>(
		null,
	);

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
		if (
			slotStartAt &&
			slots.some((slot) => slot.slotStartAt === slotStartAt && slot.available)
		) {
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
			setError(
				"Mô tả tình trạng cần tối thiểu 20 ký tự (tối đa 2.000 ký tự).",
			);
			return;
		}
		const parsedPrice = desiredPrice.trim() ? Number(desiredPrice.trim()) : null;
		if (
			parsedPrice !== null &&
			(!Number.isInteger(parsedPrice) ||
				parsedPrice < 1 ||
				parsedPrice > 500_000_000)
		) {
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
			void queryClient.invalidateQueries({ queryKey: ["consignments"] });
		} catch (cause) {
			setError(mapConsignmentErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className="flex flex-col gap-5">
			<div className="flex items-start gap-3 border-b border-border pb-4">
				<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
					<CalendarDays className="size-5" aria-hidden="true" />
				</span>
				<div>
					<h2 className="text-lg font-semibold text-foreground">
						Đặt lịch ký gửi tại Film Lab
					</h2>
					<p className="mt-0.5 text-sm text-text-secondary">
						Chọn khung giờ còn trống để mang thiết bị tới lab kiểm định và định giá.
					</p>
				</div>
			</div>

			{createdBooking ? (
				<div className="space-y-4 rounded-xl border border-border bg-surface-muted p-5">
					<div className="flex items-center gap-2 text-base font-semibold text-success">
						<CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
						<span>
							Đặt lịch thành công · Mã lịch hẹn{" "}
							<span className="tabular-nums">{createdBooking.bookingCode}</span>
						</span>
					</div>
					<dl className="grid gap-3 text-sm sm:grid-cols-2">
						<div>
							<dt className="text-muted-foreground">Khung giờ kiểm định</dt>
							<dd className="font-medium tabular-nums">
								{formatDate(createdBooking.slotStartAt)} –{" "}
								{formatSlotTimeRange(
									createdBooking.slotStartAt,
									createdBooking.slotEndAt,
								)}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Trạng thái</dt>
							<dd className="font-medium">
								{CONSIGNMENT_BOOKING_STATUS_LABELS[createdBooking.status] ??
									createdBooking.status}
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
									<dd className="font-medium tabular-nums">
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
						<Link
							href="/marketplace/my-hub/bookings"
							className={buttonVariants({ variant: "outline" })}
						>
							Xem lịch hẹn gửi máy
						</Link>
					</div>
				</div>
			) : (
				<form className="flex flex-col gap-5" onSubmit={(event) => void handleSubmit(event)}>
					{!payoutAccountQuery.isLoading &&
					!payoutAccountQuery.isError &&
					payoutAccountQuery.data === null ? (
						<InlineMessage tone="info">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span>
									Bạn chưa thiết lập tài khoản ngân hàng nhận tiền ký gửi. Bạn vẫn có thể đặt lịch trước, nhưng cần cập nhật thông tin ngân hàng trước khi chấp nhận đề xuất giá.
								</span>
								<Link
									href="/marketplace/my-hub/balance"
									className={buttonVariants({ size: "sm", variant: "outline" })}
								>
									Thiết lập tài khoản nhận tiền
								</Link>
							</div>
						</InlineMessage>
					) : null}

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<label className="grid gap-1.5 text-sm font-medium text-foreground sm:col-span-2">
							<span>Tên sản phẩm (2–150 ký tự)</span>
							<Input
								required
								minLength={2}
								maxLength={150}
								value={itemName}
								onChange={(event) => setItemName(event.target.value)}
								placeholder="Ví dụ: Canon AE-1 Program + 50mm f/1.8"
								className="h-11"
							/>
						</label>

						<div className="grid gap-1.5 text-sm font-medium text-foreground">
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

						<div className="grid gap-1.5 text-sm font-medium text-foreground">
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

						<label className="grid gap-1.5 text-sm font-medium text-foreground">
							<span>Ngày hẹn</span>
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
								className="h-11 tabular-nums"
							/>
							<small className="text-xs font-normal text-muted-foreground">
								Đặt lịch kiểm định tối đa trong 14 ngày tới.
							</small>
						</label>

						<div className="grid gap-1.5 text-sm font-medium text-foreground self-start">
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

						<label className="grid gap-1.5 text-sm font-medium text-foreground sm:col-span-2">
							<span>Giá mong muốn (VNĐ, không bắt buộc)</span>
							<Input
								type="number"
								min={1}
								max={500000000}
								inputMode="numeric"
								value={desiredPrice}
								onChange={(event) => setDesiredPrice(event.target.value)}
								placeholder="6500000"
								className="h-11 tabular-nums"
							/>
						</label>

						<label className="grid gap-1.5 text-sm font-medium text-foreground sm:col-span-2">
							<span>Mô tả và tình trạng thực tế (20–2.000 ký tự)</span>
							<textarea
								required
								minLength={20}
								maxLength={2000}
								className="min-h-28 w-full resize-y rounded-xl border border-input bg-surface px-3.5 py-2.5 text-sm font-normal text-foreground placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
								value={description}
								onChange={(event) => setDescription(event.target.value)}
								placeholder="Mô tả tình trạng hoạt động, ngoại hình, phụ kiện đi kèm và các dấu hiệu sử dụng..."
							/>
						</label>
					</div>

					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

					<div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
						<p className="flex items-center gap-2 text-xs text-text-muted">
							<Clock3 className="size-4 shrink-0" aria-hidden="true" />
							<span>
								Mang theo thiết bị đúng khung giờ đã chọn để Film Lab kiểm định trực tiếp.
							</span>
						</p>
						<Button
							type="submit"
							disabled={pending || !activeSlot}
							className="rounded-full px-5"
						>
							<span>{pending ? "Đang đặt lịch…" : "Xác nhận đặt lịch"}</span>
							<ArrowRight className="size-4" aria-hidden="true" />
						</Button>
					</div>
				</form>
			)}
		</section>
	);
}
