"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { formatMoney } from "@/lib/format";
import type { FilmLab, PrintLineDraftInput } from "@/lib/photographer-api";
import { resolveTierUnitPrice } from "@/lib/scan-print-profile";
import styles from "./booking.module.css";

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

	if (availableSizes.length === 0) return null;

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
		<section className={styles.section} aria-labelledby="booking-print-heading">
			<div className={styles.sectionHead}>
				<div>
					<h2 id="booking-print-heading">In ảnh kèm theo</h2>
					<p>Không bắt buộc. In càng nhiều tấm cùng khổ, giá mỗi tấm càng giảm.</p>
				</div>
				<Button type="button" variant="outline" disabled={disabled || lines.length >= MAX_PRINT_LINES} onClick={addLine}>
					<Plus aria-hidden="true" /> Thêm khổ ảnh
				</Button>
			</div>

			{lines.length ? (
				<ul className={styles.prints}>
					{lines.map((line, index) => {
						const size = availableSizes.find((item) => item.printSizeId === line.printSizeId) ?? availableSizes[0];
						const unitPrice = resolveTierUnitPrice(size.tiers, line.quantity);
						const nextTier = size.tiers
							.filter((tier) => tier.minQuantity > line.quantity)
							.sort((a, b) => a.minQuantity - b.minQuantity)[0];
						return (
							<li key={index}>
								<div className={styles.field}>
									<span>Khổ ảnh</span>
									<StitchDropdown
										ariaLabel={`Khổ ảnh dòng ${index + 1}`}
										disabled={disabled}
										value={String(line.printSizeId)}
										onValueChange={(value) => updateLine(index, { printSizeId: Number(value) })}
										options={availableSizes.map((item) => ({ value: String(item.printSizeId), label: item.displayName }))}
										triggerClassName={styles.select}
									/>
								</div>
								<label className={styles.field}>
									<span>Số tấm</span>
									<Input
										type="number"
										inputMode="numeric"
										min={1}
										max={500}
										disabled={disabled}
										value={draftQuantities[index] ?? String(line.quantity)}
										onChange={(event) => {
											const raw = event.target.value;
											setDraftQuantities((prev) => ({ ...prev, [index]: raw }));
											const parsed = Math.round(Number(raw));
											if (parsed >= 1) updateLine(index, { quantity: Math.min(500, parsed) });
										}}
										onBlur={() => {
											const raw = draftQuantities[index];
											if (raw === undefined) return;
											updateLine(index, { quantity: Math.max(1, Math.min(500, Math.round(Number(raw)) || 1)) });
											setDraftQuantities((prev) => {
												const next = { ...prev };
												delete next[index];
												return next;
											});
										}}
									/>
								</label>
								<div className={styles.field}>
									<span>In từ</span>
									<StitchDropdown
										ariaLabel={`Cuộn dùng để in dòng ${index + 1}`}
										disabled={disabled}
										value={line.rollSequence == null ? "" : String(line.rollSequence)}
										onValueChange={(value) => updateLine(index, { rollSequence: value ? Number(value) : null })}
										options={[
											{ value: "", label: "Cả đơn" },
											...Array.from({ length: rollCount }, (_, i) => ({ value: String(i + 1), label: `Cuộn ${i + 1}` })),
										]}
										triggerClassName={styles.select}
									/>
								</div>
								<Button
									type="button"
									size="icon"
									variant="ghost"
									disabled={disabled}
									aria-label={`Xoá dòng in ${index + 1}`}
									onClick={() => removeLine(index)}
								>
									<Trash2 aria-hidden="true" />
								</Button>
								<p className={styles.hint}>
									{unitPrice == null
										? "Lab chưa có giá cho số lượng này."
										: `${formatMoney(unitPrice)} mỗi tấm.${nextTier ? ` Từ ${nextTier.minQuantity} tấm còn ${formatMoney(nextTier.unitPriceVnd)}.` : ""}`}
								</p>
							</li>
						);
					})}
				</ul>
			) : null}
		</section>
	);
}
