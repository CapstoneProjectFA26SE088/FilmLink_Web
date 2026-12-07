"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { CheckCircle2, Clock3, MapPin, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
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
	type CompareFilterContext,
} from "@/lib/lab-compare";
import {
	errorMessage,
	photographerApi,
	type FilmLab,
	type FilmLabSummary,
	type ServicePackage,
} from "@/lib/photographer-api";

export function LabCompareDialog({
	open,
	onOpenChange,
	labIds,
	summariesById,
	filterContext,
	onRemoveLab,
	onBookLab,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	labIds: readonly number[];
	summariesById: ReadonlyMap<number, FilmLabSummary>;
	filterContext: CompareFilterContext;
	onRemoveLab: (labId: number) => void;
	onBookLab: (lab: FilmLab, preferredPackage: ServicePackage | null) => void;
}) {
	const labQueries = useQueries({
		queries: labIds.map((id) => ({
			queryKey: ["photographer", "lab", id],
			queryFn: () => photographerApi.lab(id),
			enabled: open && id > 0,
		})),
	});

	const comparison = useMemo(() => {
		const inputs = labIds.map((labId, index) => {
			const query = labQueries[index];
			return {
				labId,
				summary: summariesById.get(labId) ?? null,
				detail: query?.data ?? null,
				isLoading: Boolean(query?.isLoading),
				errorMessage: query?.error ? errorMessage(query.error) : null,
			};
		});
		return buildLabComparisonResult(inputs, filterContext);
	}, [filterContext, labIds, labQueries, summariesById]);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>So sánh Film Lab song song ({comparison.columns.length})</DialogTitle>
					<DialogDescription>
						Đối chiếu giá gói tiêu biểu, thời gian xử lý, tùy chọn scan và giờ mở cửa theo bộ lọc hiện tại.
					</DialogDescription>
				</DialogHeader>

				{!comparison.specsAligned ? (
					<InlineMessage tone="info">
						Các lab đang hiển thị gói khác nhau về loại dịch vụ, quy trình hoặc khổ phim. Hãy chọn thêm bộ lọc
						trước khi so sánh giá trực tiếp.
					</InlineMessage>
				) : null}

				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="w-40">Tiêu chí</TableHead>
							{comparison.columns.map((col) => (
								<TableHead key={col.labId} className="min-w-48 align-top">
									<div className="flex items-start justify-between gap-2">
										<span className="font-semibold text-foreground">{col.labName}</span>
										<Button
											type="button"
											size="icon-xs"
											variant="ghost"
											aria-label={`Bỏ ${col.labName} khỏi so sánh`}
											onClick={() => onRemoveLab(col.labId)}
										>
											<Trash2 className="size-3.5" />
										</Button>
									</div>
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Địa chỉ</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal text-xs text-muted-foreground">
									<div className="flex items-start gap-1">
										<MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
										<span>
											{col.address || "Đang tải…"}
											{col.distanceKm != null ? ` (${col.distanceKm.toLocaleString("vi-VN")} km)` : ""}
										</span>
									</div>
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Gói đối chiếu</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal">
									{col.isLoading ? (
										<Skeleton className="h-5 w-32" />
									) : col.errorMessage ? (
										<span className="text-xs text-destructive">{col.errorMessage}</span>
									) : col.featuredPackage ? (
										<div className="flex flex-col gap-1">
											<span className="font-medium text-foreground">{col.featuredPackage.packageName}</span>
											<span className="text-xs text-muted-foreground">
												{col.featuredPackage.serviceType.displayName} ·{" "}
												{col.featuredPackage.filmProcess.displayName} ·{" "}
												{col.featuredPackage.filmFormat.displayName}
											</span>
											{col.matchingPackagesCount > 1 ? (
												<span className="text-xs text-muted-foreground">
													({col.matchingPackagesCount} gói phù hợp)
												</span>
											) : null}
										</div>
									) : (
										<span className="text-xs text-muted-foreground">Không có gói khớp bộ lọc</span>
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Giá cơ bản</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal">
									{col.isLoading ? (
										<Skeleton className="h-5 w-24" />
									) : col.featuredPackage ? (
										<div className="flex flex-wrap items-center gap-1.5">
											<strong className="text-sm font-semibold">
												{formatMoney(col.featuredPackage.priceVnd)}
											</strong>
											{col.isCheapest ? (
												<span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
													<CheckCircle2 className="size-3" /> Tốt nhất
												</span>
											) : null}
										</div>
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Thời gian trả</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal">
									{col.isLoading ? (
										<Skeleton className="h-5 w-20" />
									) : col.featuredPackage ? (
										<div className="flex flex-wrap items-center gap-1.5">
											<span className="inline-flex items-center gap-1">
												<Clock3 className="size-3.5 text-muted-foreground" aria-hidden="true" />
												{col.featuredPackage.turnaroundDays} ngày
											</span>
											{col.isFastest ? (
												<span className="inline-flex items-center rounded-full bg-info-soft px-2 py-0.5 text-xs font-medium text-info">
													Nhanh nhất
												</span>
											) : null}
										</div>
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Tùy chọn scan</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal text-xs">
									{col.isLoading ? (
										<Skeleton className="h-5 w-36" />
									) : col.featuredPackage ? (
										<div className="flex flex-col gap-0.5">
											<span>{formatScanOptionsSummary(col.featuredPackage)}</span>
											{col.scanTotalRange ? (
												<span className="text-muted-foreground">
													Tổng tráng + scan: {formatMoney(col.scanTotalRange.minTotalVnd)} –{" "}
													{formatMoney(col.scanTotalRange.maxTotalVnd)}
												</span>
											) : null}
										</div>
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Push / Pull</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal text-xs">
									{col.isLoading ? (
										<Skeleton className="h-5 w-24" />
									) : col.featuredPackage ? (
										formatPushPullLabel(col.featuredPackage)
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Giờ mở cửa</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId} className="whitespace-normal text-xs">
									{col.isLoading ? (
										<Skeleton className="h-5 w-28" />
									) : col.detail ? (
										<div className="flex flex-col gap-0.5">
											<span>{col.openingSummary}</span>
											{col.openWeekend !== null ? (
												<span className="text-muted-foreground">
													{col.openWeekend ? "Mở cuối tuần" : "Nghỉ cuối tuần"}
												</span>
											) : null}
										</div>
									) : (
										"—"
									)}
								</TableCell>
							))}
						</TableRow>
						<TableRow>
							<TableCell className="font-medium text-muted-foreground">Hành động</TableCell>
							{comparison.columns.map((col) => (
								<TableCell key={col.labId}>
									<Button
										type="button"
										size="sm"
										disabled={!col.detail}
										onClick={() => {
											if (!col.detail) return;
											onBookLab(col.detail, col.featuredPackage);
										}}
									>
										Đặt dịch vụ
									</Button>
								</TableCell>
							))}
						</TableRow>
					</TableBody>
				</Table>
			</DialogContent>
		</Dialog>
	);
}
