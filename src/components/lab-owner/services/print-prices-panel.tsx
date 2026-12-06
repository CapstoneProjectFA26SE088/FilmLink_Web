"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { StatusBadge } from "@/components/shared/status/status-badge";
import { formatMoney } from "@/lib/format";
import {
	fetchActivePrintSizes,
	fetchMyPrintPrices,
	LabOwnerApiError,
	replaceMyPrintPrices,
	type LabPrintSizePrice,
	type PrintSizeOption,
} from "@/lib/lab-owner-api";
import { validateSavePrintPriceList } from "@/lib/scan-print-profile";
import styles from "../lab-owner-pages.module.css";

type TierRow = { minQuantity: string; unitPriceVnd: string };
type SizeRow = {
	printSizeId: number;
	code: string;
	displayName: string;
	dimensions: string;
	enabled: boolean;
	discontinued: boolean;
	tiers: TierRow[];
};

function buildInitialRows(catalog: PrintSizeOption[], saved: LabPrintSizePrice[]): SizeRow[] {
	const savedById = new Map(saved.map((item) => [item.printSizeId, item]));
	const rows: SizeRow[] = catalog.map((size) => {
		const existing = savedById.get(size.id);
		return {
			printSizeId: size.id,
			code: size.code,
			displayName: size.displayName,
			dimensions: `${size.widthMm}×${size.heightMm} mm`,
			enabled: Boolean(existing),
			discontinued: false,
			tiers: existing?.tiers.length
				? existing.tiers.map((tier) => ({
						minQuantity: String(tier.minQuantity),
						unitPriceVnd: String(tier.unitPriceVnd),
					}))
				: [{ minQuantity: "1", unitPriceVnd: "15000" }],
		};
	});
	for (const extra of saved) {
		if (!catalog.some((size) => size.id === extra.printSizeId)) {
			rows.push({
				printSizeId: extra.printSizeId,
				code: extra.code,
				displayName: extra.displayName,
				dimensions: "Đã ngừng hỗ trợ",
				enabled: true,
				discontinued: true,
				tiers: extra.tiers.map((tier) => ({
					minQuantity: String(tier.minQuantity),
					unitPriceVnd: String(tier.unitPriceVnd),
				})),
			});
		}
	}
	return rows;
}

function mapPrintPriceError(error: unknown): string {
	if (error instanceof LabOwnerApiError) {
		const code = typeof error.details?.errorCode === "string" ? error.details.errorCode : undefined;
		if (code === "LAB_PRINT_PRICE_BASE_TIER_MISSING") {
			return "Mỗi khổ ảnh bật nhận in bắt buộc phải có bậc giá nền từ 1 tấm (minQuantity = 1).";
		}
		if (code === "LAB_PRINT_SIZE_NOT_ACTIVE") {
			return "Có khổ ảnh không còn hoạt động trong hệ thống. Vui lòng tắt khổ đó rồi lưu lại.";
		}
		return error.message;
	}
	return error instanceof Error ? error.message : "Không thể lưu bảng giá in.";
}

function PrintPricesEditor({
	initialRows,
	dataVersion,
	onRefresh,
}: {
	initialRows: SizeRow[];
	dataVersion: string;
	onRefresh: () => void;
}) {
	const queryClient = useQueryClient();
	const [rows, setRows] = useState<SizeRow[]>(initialRows);
	const [isDirty, setIsDirty] = useState(false);
	const [syncedVersion, setSyncedVersion] = useState(dataVersion);
	const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

	if (dataVersion !== syncedVersion) {
		setSyncedVersion(dataVersion);
		if (!isDirty) {
			setRows(initialRows);
		}
	}

	const saveMutation = useMutation({
		mutationFn: (payload: Parameters<typeof replaceMyPrintPrices>[0]) => replaceMyPrintPrices(payload),
		onSuccess: async (updated) => {
			setIsDirty(false);
			queryClient.setQueryData(["lab-owner", "print-prices"], updated);
			await queryClient.invalidateQueries({ queryKey: ["lab-owner", "print-prices"] });
			setFeedback({
				tone: "success",
				text: updated.sizes.length
					? `Đã lưu bảng giá in cho ${updated.sizes.length} khổ ảnh.`
					: "Đã xóa bảng giá in (lab không nhận in ảnh).",
			});
		},
		onError: (cause) => {
			setFeedback({ tone: "error", text: mapPrintPriceError(cause) });
		},
	});

	function updateRow(printSizeId: number, updater: (row: SizeRow) => SizeRow) {
		setIsDirty(true);
		setFeedback(null);
		setRows((current) => current.map((row) => (row.printSizeId === printSizeId ? updater(row) : row)));
	}

	function handleSave() {
		setFeedback(null);
		const enabledSizes = rows
			.filter((row) => row.enabled)
			.map((row) => ({
				printSizeId: row.printSizeId,
				code: row.code,
				tiers: row.tiers.map((tier) => ({
					minQuantity: Number(tier.minQuantity),
					unitPriceVnd: Number(tier.unitPriceVnd),
				})),
			}));

		const validationError = validateSavePrintPriceList(enabledSizes);
		if (validationError) {
			setFeedback({ tone: "error", text: validationError });
			return;
		}

		saveMutation.mutate({
			sizes: enabledSizes.map((size) => ({
				printSizeId: size.printSizeId,
				tiers: [...size.tiers].sort((a, b) => a.minQuantity - b.minQuantity),
			})),
		});
	}

	function handleClearAll() {
		setFeedback(null);
		setRows((current) => current.map((row) => ({ ...row, enabled: false })));
		saveMutation.mutate({ sizes: [] });
	}

	const enabledCount = rows.filter((row) => row.enabled).length;

	return (
		<div className={styles.detailBody}>
			{feedback ? <InlineMessage tone={feedback.tone}>{feedback.text}</InlineMessage> : null}

			<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
				<span>Đang bật nhận in {enabledCount}/{rows.length} khổ ảnh · đơn giá áp cho bậc lớn nhất ≤ số lượng đặt.</span>
				<div className="flex flex-wrap gap-2">
					<Button type="button" size="sm" variant="outline" disabled={saveMutation.isPending} onClick={onRefresh}>
						Tải lại
					</Button>
					<Button type="button" size="sm" variant="ghost" disabled={saveMutation.isPending || enabledCount === 0} onClick={handleClearAll}>
						Không nhận in
					</Button>
					<Button type="button" size="sm" disabled={saveMutation.isPending} onClick={handleSave}>
						{saveMutation.isPending ? "Đang lưu…" : "Lưu bảng giá in"}
					</Button>
				</div>
			</div>

			{rows.length === 0 ? (
				<StatePanel variant="empty" title="Chưa có danh mục khổ ảnh" description="Hệ thống chưa có khổ ảnh in hoạt động." />
			) : (
				<div className="grid gap-3">
					{rows.map((row) => {
						const hasBaseTier = row.tiers.some((tier) => Number(tier.minQuantity) === 1);
						return (
							<div key={row.printSizeId} className="rounded-xl border border-border bg-background p-4">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
										<input
											type="checkbox"
											className="size-4"
											checked={row.enabled}
											onChange={(event) => updateRow(row.printSizeId, (cur) => ({ ...cur, enabled: event.target.checked }))}
										/>
										<span>{row.code} · {row.displayName}</span>
										<span className="font-normal text-muted-foreground">({row.dimensions})</span>
									</label>
									<div className="flex items-center gap-2">
										{row.discontinued ? (
											<StatusBadge label="Ngừng hoạt động — tắt trước khi lưu" tone="warning" />
										) : null}
										<StatusBadge label={row.enabled ? "Đang nhận in" : "Chưa bật"} tone={row.enabled ? "success" : "neutral"} />
										{row.enabled ? (
											<Button
												type="button"
												size="sm"
												variant="outline"
												disabled={row.tiers.length >= 20}
												onClick={() => updateRow(row.printSizeId, (cur) => ({
													...cur,
													tiers: [...cur.tiers, { minQuantity: "10", unitPriceVnd: cur.tiers.at(-1)?.unitPriceVnd ?? "12000" }],
												}))}
											>
												+ Thêm bậc số lượng
											</Button>
										) : null}
									</div>
								</div>

								{row.enabled ? (
									<div className="mt-3 grid gap-2">
										{!hasBaseTier ? (
											<InlineMessage tone="warning">
												Thiếu bậc nền từ 1 tấm (minQuantity = 1). Hãy đặt ít nhất một bậc có số lượng tối thiểu bằng 1.
											</InlineMessage>
										) : null}
										{row.tiers.map((tier, index) => (
											<div key={index} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
												<label className={styles.fieldLabel}>
													Từ số lượng (1–500 tấm)
													<input
														className={styles.field}
														type="number"
														min={1}
														max={500}
														value={tier.minQuantity}
														onChange={(event) => updateRow(row.printSizeId, (cur) => ({
															...cur,
															tiers: cur.tiers.map((item, idx) => (idx === index ? { ...item, minQuantity: event.target.value } : item)),
														}))}
													/>
												</label>
												<label className={styles.fieldLabel}>
													Đơn giá / tấm (VND)
													<input
														className={styles.field}
														type="number"
														min={1}
														max={50000000}
														value={tier.unitPriceVnd}
														onChange={(event) => updateRow(row.printSizeId, (cur) => ({
															...cur,
															tiers: cur.tiers.map((item, idx) => (idx === index ? { ...item, unitPriceVnd: event.target.value } : item)),
														}))}
													/>
													{Number(tier.unitPriceVnd) > 0 ? <small className="text-muted-foreground">{formatMoney(Number(tier.unitPriceVnd))}</small> : null}
												</label>
												<Button
													type="button"
													size="sm"
													variant="ghost"
													disabled={row.tiers.length <= 1}
													onClick={() => updateRow(row.printSizeId, (cur) => ({
														...cur,
														tiers: cur.tiers.filter((_, idx) => idx !== index),
													}))}
												>
													Xóa bậc
												</Button>
											</div>
										))}
									</div>
								) : null}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}

export function PrintPricesPanel() {
	const sizesQuery = useQuery({
		queryKey: ["masterdata", "print-sizes"],
		queryFn: fetchActivePrintSizes,
	});
	const printPricesQuery = useQuery({
		queryKey: ["lab-owner", "print-prices"],
		queryFn: fetchMyPrintPrices,
	});

	const loading = sizesQuery.isLoading || printPricesQuery.isLoading;
	const error = sizesQuery.error || printPricesQuery.error;
	const dataVersion = `${sizesQuery.dataUpdatedAt}-${printPricesQuery.dataUpdatedAt}`;

	return (
		<section className={styles.panel}>
			<div className={styles.panelHeader}>
				<div>
					<h2>Bảng giá in ảnh theo khổ</h2>
					<p>Cấu hình đơn giá in ảnh theo bậc số lượng (BR-63). Đơn giá áp dụng là bậc lớn nhất không vượt quá số lượng khách đặt.</p>
				</div>
			</div>
			{loading ? (
				<StatePanel variant="loading" rows={3} label="Đang tải danh mục khổ ảnh & bảng giá in…" className="p-4" />
			) : error ? (
				<StatePanel
					variant="error"
					title="Không tải được bảng giá in"
					description={mapPrintPriceError(error)}
					onRetry={() => {
						void sizesQuery.refetch();
						void printPricesQuery.refetch();
					}}
					className="m-4"
				/>
			) : (
				<PrintPricesEditor
					dataVersion={dataVersion}
					initialRows={buildInitialRows(sizesQuery.data ?? [], printPricesQuery.data?.sizes ?? [])}
					onRefresh={() => {
						void sizesQuery.refetch();
						void printPricesQuery.refetch();
					}}
				/>
			)}
		</section>
	);
}
