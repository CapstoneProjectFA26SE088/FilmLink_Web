"use client";

import { useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { formatMoney } from "@/lib/format";
import type { FilmLab, PrintLineDraftInput } from "@/lib/photographer-api";
import { resolveTierUnitPrice } from "@/lib/scan-print-profile";

const MAX_PRINT_LINES = 20;

export function BookingPrintLines({
	lab,
	rollCount,
	lines,
	disabled,
	onChange,
}: {
	lab: FilmLab;
	rollCount: number;
	lines: PrintLineDraftInput[];
	disabled: boolean;
	onChange: (next: PrintLineDraftInput[]) => void;
}) {
	const [draftQuantities, setDraftQuantities] = useState<Record<number, string>>({});
	const availableSizes = lab.printPrices ?? [];

	if (availableSizes.length === 0) {
		return (
			<div className="my-4 rounded-xl border border-border bg-surface-muted p-4">
				<div className="flex items-center gap-2 text-sm font-semibold">
					<Printer className="size-4 text-muted-foreground" aria-hidden="true" />
					<span>In ảnh vật lý (BR-63)</span>
				</div>
				<p className="mt-1 text-xs text-muted-foreground">
					{lab.labName} hiện chưa cấu hình bảng giá in ảnh, nên đơn này chỉ đặt tráng &amp; scan.
				</p>
			</div>
		);
	}

	function addLine() {
		if (lines.length >= MAX_PRINT_LINES || disabled) return;
		const firstSize = availableSizes[0];
		if (!firstSize) return;
		onChange([
			...lines,
			{
				printSizeId: firstSize.printSizeId,
				quantity: 10,
				rollSequence: null,
			},
		]);
	}

	function updateLine(index: number, patch: Partial<PrintLineDraftInput>) {
		onChange(lines.map((line, idx) => (idx === index ? { ...line, ...patch } : line)));
	}

	function removeLine(index: number) {
		setDraftQuantities({});
		onChange(lines.filter((_, idx) => idx !== index));
	}

	return (
		<section className="my-4 rounded-xl border border-border bg-background p-4" aria-labelledby="booking-print-heading">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 id="booking-print-heading" className="flex items-center gap-2 text-base font-semibold">
						<Printer className="size-4 text-brand" aria-hidden="true" /> Đặt in ảnh kèm theo (tùy chọn)
					</h2>
					<p className="text-xs text-muted-foreground">
						Đơn giá tự động áp theo bậc số lượng của {lab.labName}. Tối đa {MAX_PRINT_LINES} dòng in.
					</p>
				</div>
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={disabled || lines.length >= MAX_PRINT_LINES}
					onClick={addLine}
				>
					+ Thêm dòng in ({lines.length}/{MAX_PRINT_LINES})
				</Button>
			</div>

			{lines.length === 0 ? (
				<p className="mt-3 text-xs text-muted-foreground">
					Chưa chọn in ảnh. Nhấn “+ Thêm dòng in” để chọn khổ ảnh ({availableSizes.map((s) => s.code).join(", ")}).
				</p>
			) : (
				<div className="mt-3 grid gap-3">
					{lines.map((line, index) => {
						const sizeConfig = availableSizes.find((s) => s.printSizeId === line.printSizeId) ?? availableSizes[0];
						const tierUnitPrice = sizeConfig ? resolveTierUnitPrice(sizeConfig.tiers, line.quantity) : null;
						const lineEstimate = tierUnitPrice != null && line.quantity > 0 ? tierUnitPrice * line.quantity : null;
						return (
							<div
								key={index}
								className="grid items-end gap-2 rounded-lg border border-border bg-surface-muted p-3 sm:grid-cols-[1.2fr_0.9fr_1fr_auto]"
							>
								<div className="service-order-field">
									<span>Khổ ảnh #{index + 1}</span>
									<StitchDropdown
										ariaLabel={`Khổ ảnh #${index + 1}`}
										disabled={disabled}
										value={String(line.printSizeId)}
										onValueChange={(value) => {
											if (value) updateLine(index, { printSizeId: Number(value) });
										}}
										options={availableSizes.map((size) => ({
											value: String(size.printSizeId),
											label: `${size.code} · ${size.displayName}`,
										}))}
									/>
								</div>
								<label className="service-order-field">
									<span>Số tấm (1–500)</span>
									<Input
										type="number"
										min={1}
										max={500}
										disabled={disabled}
										value={draftQuantities[index] ?? String(line.quantity)}
										onChange={(event) => {
											const raw = event.target.value;
											setDraftQuantities((prev) => ({ ...prev, [index]: raw }));
											const parsed = Number(raw);
											if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 1) {
												updateLine(index, { quantity: Math.min(500, Math.round(parsed)) });
											}
										}}
										onBlur={() => {
											const raw = draftQuantities[index];
											if (raw === undefined) return;
											const parsed = Number(raw);
											const clamped =
												raw.trim() === "" || !Number.isFinite(parsed)
													? 1
													: Math.max(1, Math.min(500, Math.round(parsed)));
											updateLine(index, { quantity: clamped });
											setDraftQuantities((prev) => {
												const next = { ...prev };
												delete next[index];
												return next;
											});
										}}
									/>
								</label>
								<div className="service-order-field">
									<span>Áp dụng cho</span>
									<StitchDropdown
										ariaLabel="Áp dụng cho"
										disabled={disabled}
										value={line.rollSequence == null ? "" : String(line.rollSequence)}
										onValueChange={(value) =>
											updateLine(index, {
												rollSequence: !value ? null : Number(value),
											})
										}
										options={[
											{ value: "", label: "In cho cả đơn" },
											...Array.from({ length: rollCount }, (_, i) => i + 1).map(
												(seq) => ({
													value: String(seq),
													label: `Chỉ cuộn ${seq}`,
												}),
											),
										]}
									/>
								</div>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									disabled={disabled}
									aria-label={`Xóa dòng in ${index + 1}`}
									onClick={() => removeLine(index)}
								>
									<Trash2 className="size-4" aria-hidden="true" />
								</Button>
								<div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
									<span>
										{sizeConfig
											? `Bậc giá: ${sizeConfig.tiers.map((t) => `≥${t.minQuantity}: ${formatMoney(t.unitPriceVnd)}`).join(" · ")}`
											: "Khổ ảnh chưa có bảng giá"}
									</span>
									<strong className="text-foreground">
										{lineEstimate != null && tierUnitPrice != null
											? `${formatMoney(tierUnitPrice)}/tấm → ${formatMoney(lineEstimate)}`
											: "Chưa tính được tạm tính"}
									</strong>
								</div>
							</div>
						);
					})}
					{rollCount > 0 && lines.some((line) => line.rollSequence != null && line.rollSequence > rollCount) ? (
						<InlineMessage tone="warning">
							Có dòng in đang trỏ tới số cuộn lớn hơn số cuộn hiện tại. Vui lòng chọn lại cuộn áp dụng.
						</InlineMessage>
					) : null}
				</div>
			)}
		</section>
	);
}
