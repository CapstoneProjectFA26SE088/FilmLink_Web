"use client";

import Link from "next/link";
import { useState } from "react";
import {
	ArrowRight,
	CalendarPlus,
	Camera,
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	MapPin,
	RotateCcw,
	Search,
	SlidersHorizontal,
	X,
} from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import {
	CONSIGNMENT_ITEM_TYPE_LABELS,
	type ConsignmentListingSort,
	type ConsignmentListingSummary,
} from "@/lib/consignment-api";
import { formatMoney } from "@/lib/format";

export type MarketplaceLabOption = { id: number; name: string };

const CATEGORY_PILLS = [
	{ value: "ALL", label: "Tất cả" },
	{ value: "CAMERA_BODY", label: "Thân máy ảnh" },
	{ value: "LENS", label: "Ống kính" },
	{ value: "FILM", label: "Cuộn phim" },
] as const;

export function MarketplaceCatalog({
	listings,
	totalElements,
	page,
	totalPages,
	hasNext,
	loading,
	error,
	onRetry,
	search,
	onSearch,
	typeFilter,
	onTypeFilter,
	gradeFilter,
	onGradeFilter,
	labFilter,
	onLabFilter,
	labs,
	minPrice,
	maxPrice,
	onPriceChange,
	sort,
	onSortChange,
	hasActiveServerFilters,
	onResetFilters,
	onPageChange,
}: {
	listings: readonly ConsignmentListingSummary[];
	totalElements: number;
	page: number;
	totalPages: number;
	hasNext: boolean;
	loading: boolean;
	error: string | null;
	onRetry: () => void;
	search: string;
	onSearch: (value: string) => void;
	typeFilter: string;
	onTypeFilter: (value: string) => void;
	gradeFilter: string;
	onGradeFilter: (value: string) => void;
	labFilter: string;
	onLabFilter: (value: string) => void;
	labs: readonly MarketplaceLabOption[];
	minPrice: string;
	maxPrice: string;
	onPriceChange: (nextMin: string, nextMax: string) => void;
	sort: ConsignmentListingSort;
	onSortChange: (value: ConsignmentListingSort) => void;
	hasActiveServerFilters: boolean;
	onResetFilters: () => void;
	onPageChange: (nextPage: number) => void;
}) {
	const hasPriceFilter = Boolean(minPrice || maxPrice);
	const [priceExpandedOverride, setPriceExpandedOverride] = useState<boolean | null>(
		null,
	);
	const priceFilterOpen = priceExpandedOverride ?? hasPriceFilter;

	return (
		<section className="subpage-section marketplace-section !pt-0">
			<div className="mb-6 flex flex-wrap items-end justify-between gap-4">
				<div>
					<p className="eyebrow">FILMLINK · CHỢ KÝ GỬI</p>
					<h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
						Chợ thiết bị
					</h1>
					<p className="mt-1 text-sm text-text-secondary">
						Thiết bị và film đã được Film Lab kiểm định tình trạng thực tế.
					</p>
				</div>
				<span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-medium text-text-secondary tabular-nums">
					{totalElements} sản phẩm đang bán
				</span>
			</div>

			<div className="mb-6 flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-4 sm:p-5">
				<div
					className="flex flex-wrap items-center gap-2"
					role="group"
					aria-label="Chọn nhanh loại thiết bị"
				>
					{CATEGORY_PILLS.map((pill) => {
						const active = typeFilter === pill.value;
						return (
							<button
								key={pill.value}
								type="button"
								aria-pressed={active}
								onClick={() => onTypeFilter(pill.value)}
								className={cn(
									"inline-flex min-h-8.5 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
									active
										? "border-brand bg-brand-soft text-brand font-semibold"
										: "border-border bg-surface text-text-secondary hover:border-brand/50 hover:bg-surface-hover hover:text-foreground",
								)}
							>
								{active ? (
									<Check className="size-3.5 shrink-0" aria-hidden="true" />
								) : null}
								<span>{pill.label}</span>
							</button>
						);
					})}
				</div>

				<div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
					<div className="relative md:col-span-5">
						<Search
							className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-muted"
							aria-hidden="true"
						/>
						<Input
							value={search}
							onChange={(event) => onSearch(event.target.value)}
							placeholder="Tìm nhanh theo tên thiết bị, lab..."
							aria-label="Tìm sản phẩm ký gửi"
							className="h-11 rounded-full bg-surface-muted pr-9 pl-10 text-sm"
						/>
						{search ? (
							<button
								type="button"
								onClick={() => onSearch("")}
								aria-label="Xóa từ khóa tìm kiếm"
								className="absolute top-1/2 right-3 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-surface hover:text-foreground"
							>
								<X className="size-3.5" aria-hidden="true" />
							</button>
						) : null}
					</div>

					<div className="md:col-span-2">
						<StitchDropdown
							ariaLabel="Lọc xếp hạng"
							value={gradeFilter}
							onValueChange={onGradeFilter}
							triggerClassName={
								gradeFilter !== "ALL"
									? "!border-brand !bg-brand-soft/65 !text-brand font-medium"
									: undefined
							}
							options={[
								{ value: "ALL", label: "Mọi hạng" },
								{ value: "A", label: "Hạng A" },
								{ value: "B", label: "Hạng B" },
								{ value: "C", label: "Hạng C" },
								{ value: "D", label: "Hạng D" },
							]}
						/>
					</div>

					<div className="md:col-span-3">
						<StitchDropdown
							ariaLabel="Lọc Film Lab"
							value={labFilter}
							onValueChange={onLabFilter}
							triggerClassName={
								labFilter !== "ALL"
									? "!border-brand !bg-brand-soft/65 !text-brand font-medium"
									: undefined
							}
							options={[
								{ value: "ALL", label: "Tất cả Film Lab" },
								...labs.map((lab) => ({
									value: String(lab.id),
									label: lab.name,
								})),
							]}
						/>
					</div>

					<div className="md:col-span-2">
						<StitchDropdown
							ariaLabel="Sắp xếp"
							value={sort}
							onValueChange={(value) =>
								onSortChange(value === "price" ? "price" : "newest")
							}
							triggerClassName={
								sort !== "newest"
									? "!border-brand !bg-brand-soft/65 !text-brand font-medium"
									: undefined
							}
							options={[
								{ value: "newest", label: "Mới nhất" },
								{ value: "price", label: "Giá thấp trước" },
							]}
						/>
					</div>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							aria-expanded={priceFilterOpen}
							onClick={() => setPriceExpandedOverride(!priceFilterOpen)}
							className={cn(
								"inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
								hasPriceFilter
									? "border-brand bg-brand-soft/65 text-brand"
									: "border-border bg-surface-muted text-text-secondary hover:border-brand/50 hover:text-foreground",
							)}
						>
							<SlidersHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
							<span>Khoảng giá</span>
							{hasPriceFilter ? (
								<span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
							) : null}
							<ChevronDown
								className={cn(
									"size-3.5 shrink-0 transition-transform duration-150",
									priceFilterOpen ? "rotate-180" : "",
								)}
								aria-hidden="true"
							/>
						</button>

						{hasActiveServerFilters || search ? (
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={() => {
									setPriceExpandedOverride(false);
									onResetFilters();
								}}
								className="h-8 rounded-full border-brand/35 text-xs text-brand hover:bg-brand-soft"
							>
								<RotateCcw className="size-3.5" aria-hidden="true" />
								Xóa bộ lọc
							</Button>
						) : null}
					</div>
				</div>

				{priceFilterOpen ? (
					<div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2 md:flex md:flex-wrap md:items-center">
						<label className="flex flex-col gap-1 text-xs text-text-muted sm:flex-row sm:items-center sm:gap-2">
							<span className="shrink-0 font-medium">Giá từ (₫)</span>
							<Input
								type="number"
								min={0}
								step={50000}
								inputMode="numeric"
								className="h-9 w-full tabular-nums md:w-40"
								value={minPrice}
								onChange={(event) => onPriceChange(event.target.value, maxPrice)}
								placeholder="0"
								aria-label="Giá tối thiểu VND"
							/>
						</label>
						<label className="flex flex-col gap-1 text-xs text-text-muted sm:flex-row sm:items-center sm:gap-2">
							<span className="shrink-0 font-medium">Đến (₫)</span>
							<Input
								type="number"
								min={0}
								step={50000}
								inputMode="numeric"
								className="h-9 w-full tabular-nums md:w-40"
								value={maxPrice}
								onChange={(event) => onPriceChange(minPrice, event.target.value)}
								placeholder="Tối đa"
								aria-label="Giá tối đa VND"
							/>
						</label>
						{hasPriceFilter ? (
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={() => onPriceChange("", "")}
								className="h-8 self-start text-xs text-text-secondary sm:self-center"
							>
								Xóa khoảng giá
							</Button>
						) : null}
					</div>
				) : null}
			</div>

			{error ? (
				<StatePanel
					variant="error"
					title="Không thể tải danh sách ký gửi"
					description={error}
					onRetry={onRetry}
				/>
			) : loading ? (
				<StatePanel variant="loading" rows={4} label="Đang tải sản phẩm ký gửi…" />
			) : listings.length ? (
				<>
					<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
						{listings.map((listing) => (
							<Link
								href={`/marketplace/${listing.id}`}
								key={listing.id}
								className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground transition-all hover:-translate-y-0.5 hover:border-brand/55 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
							>
								<div className="relative flex h-48 w-full items-center justify-center overflow-hidden bg-surface-muted">
									<SignedMediaImage
										src={listing.thumbnailUrl}
										alt={listing.title}
										className="absolute inset-0 z-0"
										imgClassName="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
										sizes="(max-width: 760px) 100vw, 33vw"
										fallback={
											<Camera
												className="size-10 text-muted-foreground/55"
												aria-hidden="true"
											/>
										}
									/>
									{listing.overallGrade ? (
										<span className="absolute top-3 right-3 z-10 rounded-full border border-border bg-surface/90 px-2.5 py-0.5 text-xs font-semibold text-foreground backdrop-blur-xs">
											Grade {listing.overallGrade}
										</span>
									) : null}
								</div>

								<div className="flex flex-1 flex-col gap-1.5 p-4">
									<div className="flex items-center gap-1.5 text-xs text-text-muted">
										<span className="truncate">
											{(listing.itemType &&
												CONSIGNMENT_ITEM_TYPE_LABELS[listing.itemType]) ||
												"Thiết bị analog"}
										</span>
										<span aria-hidden="true">·</span>
										<span className="inline-flex min-w-0 items-center gap-1 truncate">
											<MapPin className="size-3 shrink-0" aria-hidden="true" />
											<span className="truncate">
												{listing.labName || `Lab #${listing.filmLabId}`}
											</span>
										</span>
									</div>
									<h2 className="line-clamp-2 text-base font-semibold leading-snug text-foreground">
										{listing.title}
									</h2>
								</div>

								<div className="mt-auto flex items-center justify-between gap-2 border-t border-border px-4 py-3">
									<strong className="whitespace-nowrap text-sm font-semibold text-brand tabular-nums sm:text-base">
										{formatMoney(listing.priceVnd)}
									</strong>
									<span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-text-secondary transition-colors group-hover:text-brand">
										Xem chi tiết
										<ArrowRight className="size-3.5" aria-hidden="true" />
									</span>
								</div>
							</Link>
						))}
					</div>

					{totalPages > 1 || page > 0 || hasNext ? (
						<div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
							<span className="text-muted-foreground tabular-nums">
								Trang {page + 1} / {Math.max(1, totalPages)}
							</span>
							<div className="flex items-center gap-2">
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={page <= 0}
									onClick={() => onPageChange(Math.max(0, page - 1))}
								>
									<ChevronLeft className="size-4" aria-hidden="true" /> Trang trước
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={!hasNext}
									onClick={() => onPageChange(page + 1)}
								>
									Trang sau <ChevronRight className="size-4" aria-hidden="true" />
								</Button>
							</div>
						</div>
					) : null}
				</>
			) : (
				<StatePanel
					variant="empty"
					icon={Camera}
					title="Chưa tìm thấy sản phẩm phù hợp"
					description="Thử từ khóa khác hoặc thay đổi bộ lọc sản phẩm."
					action={
						hasActiveServerFilters || search ? (
							<Button type="button" variant="outline" onClick={onResetFilters}>
								<RotateCcw className="size-4" aria-hidden="true" /> Xóa bộ lọc
							</Button>
						) : (
							<Link
								href="/marketplace/my-hub/booking"
								className={buttonVariants({ variant: "default" })}
							>
								<CalendarPlus className="size-4" aria-hidden="true" /> Đặt lịch ký gửi ngay
							</Link>
						)
					}
				/>
			)}
		</section>
	);
}
