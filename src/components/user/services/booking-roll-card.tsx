"use client";

import type { ReactNode } from "react";
import { Copy, Trash2 } from "lucide-react";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isFilmStockCompatibleWithProcess } from "@/lib/film-stock-compatibility";
import { formatMoney } from "@/lib/format";
import type { FilmStock, RollDraft, ServicePackage } from "@/lib/photographer-api";
import { MAX_EXPOSURES, defaultExposures, filmStockName, formatStops, suggestPushPull } from "@/lib/roll-booking";
import { FilmCanister } from "./film-canister";
import { FilmStockField } from "./film-stock-field";
import styles from "./booking.module.css";

export type RollEntry = { key: string; draft: RollDraft; stock: FilmStock | null };

const STOPS = [-3, -2, -1, 0, 1, 2, 3];

function Hint({ id, error, children }: { id: string; error?: string; children?: ReactNode }) {
	if (error) {
		return (
			<p id={id} role="alert" className={styles.error}>
				{error}
			</p>
		);
	}
	return children ? (
		<p id={id} className={styles.hint}>
			{children}
		</p>
	) : null;
}

export function BookingRollCard({
	entry,
	number,
	pkg,
	packages,
	stocks,
	stocksFailed,
	disabled,
	canDuplicate,
	fieldError,
	onChange,
	onDuplicate,
	onRemove,
}: {
	entry: RollEntry;
	number: number;
	pkg: ServicePackage;
	packages: ServicePackage[];
	stocks: FilmStock[];
	stocksFailed: boolean;
	disabled: boolean;
	canDuplicate: boolean;
	fieldError: (fieldId: string) => string | undefined;
	onChange: (patch: Partial<RollDraft>, stock?: FilmStock | null) => void;
	onDuplicate: () => void;
	onRemove?: () => void;
}) {
	const { key, draft, stock } = entry;
	const customName = draft.filmStockNameText?.trim() ?? "";
	const mismatch = stock !== null && !isFilmStockCompatibleWithProcess(stock, pkg.filmProcess.id);
	const filmError = mismatch
		? `${filmStockName(stock)} cần quy trình ${stock.defaultFilmProcessName ?? "khác"}, gói này dùng ${pkg.filmProcess.displayName}. Đổi gói hoặc đổi phim.`
		: fieldError(`${key}-film`);
	const exposureError = fieldError(`${key}-exposures`);
	const isoError = fieldError(`${key}-iso`);
	const surcharge = pkg.pushPullSurchargePerStopVnd ?? 0;
	const suggested = suggestPushPull(stock?.iso, draft.shootingIso);
	const needsStops = suggested !== 0 && draft.pushPullStops === 0;
	const suggestedName = `${suggested > 0 ? "push" : "pull"} ${formatStops(suggested)}`;

	function selectPackage(id: number) {
		const next = packages.find((item) => item.id === id);
		if (!next || next.id === pkg.id) return;
		const untouched = draft.exposureCount === defaultExposures(pkg.filmFormat.code);
		onChange({
			servicePackageId: id,
			filmFormatId: next.filmFormat.id,
			servicePackageScanOptionId: null,
			pushPullStops: 0,
			exposureCount: untouched ? defaultExposures(next.filmFormat.code) : draft.exposureCount,
		});
	}

	return (
		<article className={styles.roll} aria-labelledby={`${key}-title`}>
			<header className={styles.rollHeader}>
				<h2 id={`${key}-title`} tabIndex={-1}>
					Cuộn {number}
				</h2>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={disabled || !canDuplicate}
					aria-label={`Nhân đôi cuộn ${number}`}
					onClick={onDuplicate}
				>
					<Copy aria-hidden="true" /> Nhân đôi
				</Button>
				{onRemove ? (
					<Button
						type="button"
						size="sm"
						variant="ghost"
						disabled={disabled}
						aria-label={`Xoá cuộn ${number}`}
						onClick={onRemove}
					>
						<Trash2 aria-hidden="true" /> Xoá
					</Button>
				) : null}
			</header>

			<FilmCanister
				className={styles.canister}
				formatCode={pkg.filmFormat.code}
				processCode={pkg.filmProcess.code}
				manufacturer={stock?.manufacturer}
				handwritten={!stock && Boolean(customName)}
				text={stock ? stock.stockName : customName || `${pkg.filmFormat.displayName} ${pkg.filmProcess.displayName}`}
			/>

			<div className={styles.grid}>
				<div className={styles.field}>
					<span>Gói tráng</span>
					<StitchDropdown
						ariaLabel={`Gói tráng cuộn ${number}`}
						disabled={disabled}
						value={String(pkg.id)}
						onValueChange={(value) => selectPackage(Number(value))}
						options={packages.map((item) => ({ value: String(item.id), label: item.packageName }))}
						triggerClassName={styles.select}
					/>
					<Hint id={`${key}-package-hint`}>
						{pkg.filmFormat.displayName}, {pkg.filmProcess.displayName}, {formatMoney(pkg.priceVnd)} mỗi cuộn
					</Hint>
				</div>

				<div className={styles.field}>
					<label htmlFor={`${key}-film`}>Tên phim</label>
					<FilmStockField
						id={`${key}-film`}
						stocks={stocks}
						processId={pkg.filmProcess.id}
						stock={stock}
						customName={draft.filmStockNameText ?? ""}
						disabled={disabled}
						describedBy={`${key}-film-hint`}
						invalid={Boolean(filmError)}
						onSelectStock={(next) =>
							onChange(
								{ filmStockId: next.id, filmStockNameText: null, shootingIso: next.iso ?? draft.shootingIso },
								next,
							)
						}
						onCustomName={(name) => onChange({ filmStockId: null, filmStockNameText: name }, null)}
					/>
					<Hint id={`${key}-film-hint`} error={filmError}>
						{stocksFailed ? "Không tải được danh mục phim. Bạn vẫn gõ tên phim vào đơn được." : null}
					</Hint>
				</div>

				<div className={styles.field}>
					<label htmlFor={`${key}-exposures`}>Số kiểu</label>
					<Input
						id={`${key}-exposures`}
						type="number"
						inputMode="numeric"
						min={1}
						max={MAX_EXPOSURES}
						value={draft.exposureCount || ""}
						aria-invalid={exposureError ? true : undefined}
						aria-describedby={`${key}-exposures-hint`}
						onChange={(event) => onChange({ exposureCount: Number(event.target.value) })}
					/>
					<Hint id={`${key}-exposures-hint`} error={exposureError}>
						{pkg.filmFormat.code === "120" ? "Thường 8 đến 16 kiểu, tuỳ máy" : "Thường 24 hoặc 36 kiểu"}
					</Hint>
				</div>

				<div className={styles.field}>
					<label htmlFor={`${key}-iso`}>ISO đã chụp</label>
					<Input
						id={`${key}-iso`}
						type="number"
						inputMode="numeric"
						min={1}
						max={12800}
						value={draft.shootingIso ?? ""}
						aria-invalid={isoError ? true : undefined}
						aria-describedby={`${key}-iso-hint`}
						onChange={(event) => onChange({ shootingIso: Number(event.target.value) || null })}
					/>
					<Hint id={`${key}-iso-hint`} error={isoError}>
						{stock?.iso ? `Phim này ISO ${stock.iso}. Sửa nếu bạn chỉnh máy khác đi` : "Mức ISO bạn đặt trên máy ảnh"}
					</Hint>
				</div>

				<div className={`${styles.field} ${styles.wide}`}>
					<span id={`${key}-scan-label`}>Scan</span>
					{pkg.scanOptions.length ? (
						<div role="radiogroup" aria-labelledby={`${key}-scan-label`} className={styles.chips}>
							{[{ id: null, resolutionLabel: "Không scan", priceVnd: 0 }, ...pkg.scanOptions].map((option) => (
								<label key={option.id ?? "none"}>
									<input
										type="radio"
										name={`${key}-scan`}
										checked={draft.servicePackageScanOptionId === option.id}
										onChange={() => onChange({ servicePackageScanOptionId: option.id })}
									/>
									<span>
										{option.resolutionLabel}
										{option.id === null ? null : <small>+{formatMoney(option.priceVnd)}</small>}
									</span>
								</label>
							))}
						</div>
					) : (
						<Hint id={`${key}-scan-hint`}>Gói này không kèm scan.</Hint>
					)}
				</div>

				<div className={`${styles.field} ${styles.wide}`}>
					<span id={`${key}-stops-label`}>Push/pull</span>
					{pkg.pushPullAvailable ? (
						<div role="radiogroup" aria-labelledby={`${key}-stops-label`} className={styles.stops}>
							{STOPS.map((stop) => (
								<label key={stop}>
									<input
										type="radio"
										name={`${key}-stops`}
										aria-label={
											stop === 0 ? "Tráng bình thường" : `${stop > 0 ? "Push" : "Pull"} ${Math.abs(stop)} stop`
										}
										checked={draft.pushPullStops === stop}
										onChange={() => onChange({ pushPullStops: stop })}
									/>
									<span>{formatStops(stop)}</span>
								</label>
							))}
						</div>
					) : null}
					{needsStops ? (
						<div className={styles.suggestion} role="status">
							<p>
								Bạn chụp ISO {draft.shootingIso} trên phim ISO {stock?.iso}, thường cần {suggestedName} stop.
								{pkg.pushPullAvailable ? null : " Gói này không nhận push/pull, nên hỏi lab trước khi gửi."}
							</p>
							{pkg.pushPullAvailable ? (
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={disabled}
									onClick={() => onChange({ pushPullStops: suggested })}
								>
									Chọn {suggestedName}
								</Button>
							) : null}
						</div>
					) : (
						<Hint id={`${key}-stops-hint`}>
							{!pkg.pushPullAvailable
								? "Gói này không nhận push/pull."
								: draft.pushPullStops
									? `Phụ phí ${formatMoney(surcharge * Math.abs(draft.pushPullStops))} cho cuộn này.`
									: `Để 0 nếu bạn chụp đúng ISO trên vỏ. Mỗi stop thêm ${formatMoney(surcharge)}.`}
						</Hint>
					)}
				</div>
			</div>
		</article>
	);
}
