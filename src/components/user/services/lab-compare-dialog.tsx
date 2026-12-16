"use client";

import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Clock3, MapPin, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { formatMoney } from "@/lib/format";
import {
	buildLabComparisonResult,
	formatPushPullLabel,
	formatScanOptionsSummary,
	formatScanTotalRangeLabel,
	type CompareFilterContext,
} from "@/lib/lab-compare";
import {
	errorMessage,
	photographerApi,
	PhotographerApiError,
	type FilmLab,
	type FilmLabComparison,
	type FilmLabSummary,
	type ServicePackage,
} from "@/lib/photographer-api";

const LABEL_CELL_CLASS =
	"!px-4 !py-4 !pl-0 !align-top !whitespace-nowrap font-medium text-sm text-muted-foreground";
const DATA_CELL_CLASS = "!px-4 !py-4 !align-top !whitespace-normal text-sm text-foreground";

type LabStats = FilmLabComparison["labs"][number];

const STAT_ROWS: { label: string; value: (lab: LabStats) => string }[] = [
	{ label: "In ảnh", value: (lab) => (lab.printAvailable ? "Có" : "Không") },
	{
		label: "Trả Standard",
		value: ({ standardTurnaroundDaysMin: min, standardTurnaroundDaysMax: max }) =>
			min == null || max == null ? "—" : min === max ? `${min} ngày` : `${min}–${max} ngày`,
	},
	{
		label: "Cam kết Express",
		value: (lab) => (lab.expressCommitmentWorkingDays == null ? "—" : `${lab.expressCommitmentWorkingDays} ngày làm việc`),
	},
	{
		label: "Đánh giá",
		value: (lab) => (lab.averageRating == null ? "Chưa có đánh giá" : `${lab.averageRating.toFixed(1)} ★ (${lab.reviewCount ?? 0})`),
	},
	{
		label: "Đúng hạn (90 ngày)",
		value: (lab) => (lab.onTimeRate == null ? "Chưa đủ dữ liệu" : `${Math.round(lab.onTimeRate * 100)}%`),
	},
	{ label: "Nhận đơn", value: (lab) => (lab.acceptingOrders ? "Đang nhận" : "Tạm ngưng") },
];

export function LabCompareDialog({
	open,
	onOpenChange,
	labIds,
	coordinates,
	summariesById,
	filterContext,
	onRemoveLab,
	onOpenLab,
	onBookLab,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	labIds: readonly number[];
	coordinates: { lat: number; lng: number } | null;
	summariesById: ReadonlyMap<number, FilmLabSummary>;
	filterContext: CompareFilterContext;
	onRemoveLab: (labId: number) => void;
	onOpenLab: (labId: number) => void;
	onBookLab: (lab: FilmLab, preferredPackage: ServicePackage | null) => void;
}) {
	const labQueries = useQueries({
		queries: labIds.map((id) => ({
			queryKey: ["photographer", "lab", id],
			queryFn: () => photographerApi.lab(id),
			enabled: open && id > 0,
		})),
	});

	// Criteria the detail endpoint does not provide: print, turnaround, express, rating, on-time.
	const statsQuery = useQuery({
		queryKey: ["photographer", "lab-compare", labIds, coordinates],
		queryFn: () => photographerApi.compareLabs([...labIds], coordinates),
		enabled: open && labIds.length >= 2,
		retry: false,
	});
	const statsById = useMemo(
		() => new Map((statsQuery.data?.labs ?? []).map((lab) => [lab.id, lab])),
		[statsQuery.data],
	);

	const comparison = useMemo(() => {
		const inputs = labIds.map((labId, index) => {
			const query = labQueries[index];
			return {
				labId,
				summary: summariesById.get(labId) ?? null,
				detail: query?.data ?? null,
				isLoading: Boolean(query?.isLoading || query?.isPending),
				errorMessage: query?.error ? errorMessage(query.error) : null,
			};
		});
		return buildLabComparisonResult(inputs, filterContext);
	}, [filterContext, labIds, labQueries, summariesById]);

	const isAnyLoading = labQueries.some((query) => query.isLoading || query.isFetching);
	const failedIndices = labQueries.reduce<number[]>((acc, query, index) => {
		if (query.isError) acc.push(index);
		return acc;
	}, []);

	function retryFailedQueries() {
		for (const index of failedIndices) {
			void labQueries[index]?.refetch();
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				showCloseButton={false}
				aria-busy={isAnyLoading}
				className="!box-border !w-[min(calc(100%-2rem),1040px)] !max-w-[1040px] max-h-[88vh] overflow-y-auto rounded-2xl border border-border bg-surface !p-6 sm:!p-8 shadow-2xl"
			>
				<DialogHeader className="flex flex-row items-start justify-between gap-4">
					<div className="flex min-w-0 flex-col gap-1.5">
						<DialogTitle className="!text-xl sm:!text-2xl font-semibold tracking-tight text-foreground">
							So sánh Film Lab song song ({comparison.columns.length})
						</DialogTitle>
						<DialogDescription className="text-sm text-muted-foreground">
							Đối chiếu giá gói tiêu biểu, thời gian xử lý, tùy chọn scan và giờ mở cửa theo bộ lọc hiện tại.
						</DialogDescription>
					</div>
					<DialogClose
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Đóng hộp thoại so sánh"
								className="!size-10 shrink-0 !rounded-full text-muted-foreground hover:text-foreground"
							/>
						}
					>
						<X className="size-5" aria-hidden="true" />
					</DialogClose>
				</DialogHeader>

				{!comparison.specsAligned ? (
					<InlineMessage tone="info" className="rounded-xl px-4 py-3">
						Các lab đang hiển thị gói khác nhau về loại dịch vụ, quy trình hoặc khổ phim. Hãy chọn thêm bộ lọc
						trước khi so sánh giá trực tiếp.
					</InlineMessage>
				) : null}

				{failedIndices.length > 0 ? (
					<InlineMessage tone="error" className="rounded-xl px-4 py-3">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<span>
								Không thể tải đầy đủ dữ liệu cho {failedIndices.length} Film Lab. Vui lòng thử lại.
							</span>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={retryFailedQueries}
								className="!box-border !h-8 !rounded-full !border-current/30 !bg-surface !px-3.5 text-destructive hover:!bg-surface-hover"
							>
								<RefreshCw className="size-3.5" aria-hidden="true" />
								Thử lại
							</Button>
						</div>
					</InlineMessage>
				) : null}

				{statsQuery.isError ? (
					<InlineMessage tone="error" className="rounded-xl px-4 py-3">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<span>
								{statsQuery.error instanceof PhotographerApiError && statsQuery.error.code === "LAB_NOT_FOUND"
									? "Một lab không còn hiển thị, vui lòng bỏ chọn."
									: errorMessage(statsQuery.error)}
							</span>
							<Button type="button" variant="outline" size="sm" onClick={() => void statsQuery.refetch()}>Thử lại</Button>
						</div>
					</InlineMessage>
				) : null}

				<Table className="border-collapse">
					<TableHeader>
						<TableRow className="hover:bg-transparent">
							<TableHead className="!h-auto w-36 sm:w-40 !px-4 !py-3 !pl-0 !align-middle text-xs font-medium uppercase tracking-wider text-muted-foreground">
								Tiêu chí
							</TableHead>
							{comparison.columns.map((col) => (
								<TableHead key={col.labId} className="!h-auto min-w-[220px] !px-4 !py-3 !align-top !whitespace-normal">
									<div className="flex items-start justify-between gap-2">
										<span className="text-base font-semibold leading-snug text-foreground">
											{col.labName}
										</span>
										<Button
											type="button"
											size="icon-sm"
											variant="ghost"
											aria-label={`Bỏ ${col.labName} khỏi so sánh`}
											onClick={() => onRemoveLab(col.labId)}
											className="shrink-0 !rounded-full text-muted-foreground hover:text-destructive"
										>
											<Trash2 className="size-4" aria-hidden="true" />
										</Button>
									</div>
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Địa chỉ</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={`${DATA_CELL_CLASS} text-muted-foreground`}>
									{col.isLoading && !col.address ? (
										<div className="flex flex-col gap-1.5">
											<Skeleton className="h-4 w-44" />
											<Skeleton className="h-4 w-32" />
										</div>
									) : (
										<div className="flex items-start gap-1.5">
											<MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
											<span className="leading-snug">
												{col.address || "Đang cập nhật địa chỉ"}
												{col.distanceKm != null ? (
													<span className="whitespace-nowrap font-mono text-xs tabular-nums">
														{" "}
														({col.distanceKm.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km)
													</span>
												) : null}
											</span>
										</div>
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Gói đối chiếu</TableCell>
							{comparison.columns.map((col, index) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									{col.isLoading ? (
										<div className="flex flex-col gap-1.5">
											<Skeleton className="h-5 w-40" />
											<Skeleton className="h-4 w-32" />
										</div>
									) : col.errorMessage ? (
										<div className="flex flex-col items-start gap-2">
											<span className="text-xs text-destructive">{col.errorMessage}</span>
											<Button
												type="button"
												variant="outline"
												size="xs"
												className="!rounded-full"
												onClick={() => void labQueries[index]?.refetch()}
											>
												<RefreshCw className="size-3" aria-hidden="true" />
												Thử lại
											</Button>
										</div>
									) : col.featuredPackage ? (
										<div className="flex flex-col gap-1">
											<span className="font-medium leading-snug text-foreground">
												{col.featuredPackage.packageName}
											</span>
											<span className="font-mono text-xs text-muted-foreground tabular-nums">
												{col.featuredPackage.serviceType.displayName} ·{" "}
												{col.featuredPackage.filmProcess.displayName} ·{" "}
												{col.featuredPackage.filmFormat.displayName}
												{col.matchingPackagesCount > 1
													? ` (${col.matchingPackagesCount} gói phù hợp)`
													: ""}
											</span>
										</div>
									) : (
										<span className="text-muted-foreground">Không có gói khớp bộ lọc</span>
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Giá cơ bản</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									{col.isLoading ? (
										<Skeleton className="h-5 w-24" />
									) : col.featuredPackage ? (
										<div className="flex flex-wrap items-center gap-2">
											<strong className="whitespace-nowrap font-mono text-sm font-semibold text-primary tabular-nums">
												{formatMoney(col.featuredPackage.priceVnd)}
											</strong>
											{col.isCheapest ? (
												<span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
													<CheckCircle2 className="size-3" aria-hidden="true" />
													Tốt nhất
												</span>
											) : null}
										</div>
									) : (
										<span className="text-muted-foreground">—</span>
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Thời gian trả</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									{col.isLoading ? (
										<Skeleton className="h-5 w-20" />
									) : col.featuredPackage ? (
										<div className="flex flex-wrap items-center gap-2">
											<span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
												<Clock3 className="size-4 text-muted-foreground" aria-hidden="true" />
												{col.featuredPackage.turnaroundDays} ngày
											</span>
											{col.isFastest ? (
												<span className="inline-flex items-center whitespace-nowrap rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info">
													Nhanh nhất
												</span>
											) : null}
										</div>
									) : (
										<span className="text-muted-foreground">—</span>
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Tùy chọn scan</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									{col.isLoading ? (
										<div className="flex flex-col gap-1.5">
											<Skeleton className="h-4 w-36" />
											<Skeleton className="h-4 w-40" />
										</div>
									) : col.featuredPackage ? (
										<div className="flex flex-col gap-1 tabular-nums">
											<span className="leading-snug text-foreground">
												{formatScanOptionsSummary(col.featuredPackage)}
											</span>
											{col.scanTotalRange ? (
												<span className="text-xs text-muted-foreground">
													Tổng tráng + scan:{" "}
													<span className="whitespace-nowrap font-mono font-medium text-foreground">
														{formatScanTotalRangeLabel(col.scanTotalRange)}
													</span>
												</span>
											) : null}
										</div>
									) : (
										<span className="text-muted-foreground">—</span>
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Push / Pull</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={`${DATA_CELL_CLASS} text-muted-foreground tabular-nums`}>
									{col.isLoading ? (
										<Skeleton className="h-5 w-24" />
									) : col.featuredPackage ? (
										<span className="whitespace-nowrap">{formatPushPullLabel(col.featuredPackage)}</span>
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Giờ mở cửa</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									{col.isLoading ? (
										<div className="flex flex-col gap-1.5">
											<Skeleton className="h-4 w-32" />
											<Skeleton className="h-4 w-24" />
										</div>
									) : col.detail ? (
										<div className="flex flex-col gap-0.5 tabular-nums">
											<span className={col.openWeekend === null ? "text-muted-foreground" : "text-foreground"}>
												{col.openingSummary}
											</span>
											{col.openWeekend !== null ? (
												<span className="text-xs text-muted-foreground">
													{col.openWeekend ? "Mở cuối tuần" : "Nghỉ cuối tuần"}
												</span>
											) : null}
										</div>
									) : (
										<span className="text-muted-foreground">—</span>
									)}
								</TableCell>
							))}
						</TableRow>

						{STAT_ROWS.map((row) => (
							<TableRow key={row.label} className="hover:bg-transparent">
								<TableCell className={LABEL_CELL_CLASS}>{row.label}</TableCell>
								{comparison.columns.map((col) => {
									const stats = statsById.get(col.labId);
									return (
										<TableCell key={col.labId} className={`${DATA_CELL_CLASS} tabular-nums`}>
											{statsQuery.isLoading ? <Skeleton className="h-5 w-20" /> : stats ? row.value(stats) : "—"}
										</TableCell>
									);
								})}
							</TableRow>
						))}

						<TableRow className="hover:bg-transparent">
							<TableCell className={LABEL_CELL_CLASS}>Hành động</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className={DATA_CELL_CLASS}>
									<div className="flex flex-wrap items-center gap-2">
										<Button
											type="button"
											size="sm"
											disabled={!col.detail}
											className="!box-border !h-9 !rounded-full !px-4 font-medium"
											onClick={() => {
												if (!col.detail) return;
												onBookLab(col.detail, col.featuredPackage);
											}}
										>
											Đặt dịch vụ
										</Button>
										<Button
											type="button"
											size="sm"
											variant="outline"
											className="!box-border !h-9 !rounded-full !px-3.5"
											onClick={() => onOpenLab(col.labId)}
										>
											Xem lab
											<ArrowRight className="size-3.5" aria-hidden="true" />
										</Button>
									</div>
								</TableCell>
							))}
						</TableRow>
					</TableBody>
				</Table>
			</DialogContent>
		</Dialog>
	);
}
