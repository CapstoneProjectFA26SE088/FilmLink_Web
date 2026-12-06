"use client";

import Link from "next/link";
import { ArrowRight, Camera, ChevronLeft, ChevronRight, ClipboardList, MapPin, Search, Tag, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import {
	CONSIGNMENT_ITEM_TYPE_LABELS,
	type ConsignmentListingSort,
	type ConsignmentListingSummary,
} from "@/lib/consignment-api";
import { formatMoney } from "@/lib/format";

export type MarketplaceLabOption = { id: number; name: string };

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
	onBookConsignment,
	onOpenOffers,
	onOpenBalance,
	onOpenMine,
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
	onBookConsignment: () => void;
	onOpenOffers: () => void;
	onOpenBalance: () => void;
	onOpenMine: () => void;
}) {
	return (
		<section className="subpage-section marketplace-section">
			<p className="eyebrow">FILMLINK · CHỢ KÝ GỬI</p>
			<div className="subpage-title-row">
				<div>
					<h1>Chợ ký gửi</h1>
					<p>Thiết bị và film đã được Film Lab kiểm định tình trạng thực tế.</p>
				</div>
				<span className="service-total">{totalElements} sản phẩm đang bán</span>
			</div>

			<div className="marketplace-actions" aria-label="Lối tắt chợ ký gửi">
				<Button type="button" onClick={onBookConsignment}>
					<Tag data-icon="inline-start" /> Đặt lịch ký gửi
				</Button>
				<Button type="button" variant="outline" onClick={onOpenMine}>
					<ClipboardList data-icon="inline-start" /> Ký gửi &amp; Đơn mua của tôi
				</Button>
				<Button type="button" variant="outline" onClick={onOpenOffers}>
					Chấp nhận đề nghị giá
				</Button>
				<Button type="button" variant="outline" onClick={onOpenBalance}>
					<Wallet data-icon="inline-start" /> Tài khoản nhận tiền
				</Button>
			</div>

			<div className="marketplace-toolbar">
				<label className="service-search marketplace-search">
					<Search aria-hidden="true" />
					<Input
						value={search}
						onChange={(event) => onSearch(event.target.value)}
						placeholder="Tìm nhanh trong trang theo tên, lab..."
						aria-label="Tìm sản phẩm ký gửi"
					/>
				</label>
				<label className="marketplace-filter-label">
					<span className="sr-only">Lọc loại sản phẩm</span>
					<select
						className="marketplace-select"
						value={typeFilter}
						onChange={(event) => onTypeFilter(event.target.value)}
					>
						<option value="ALL">Tất cả loại</option>
						<option value="CAMERA_BODY">Thân máy ảnh</option>
						<option value="LENS">Ống kính</option>
						<option value="FILM">Cuộn phim</option>
					</select>
				</label>
				<label className="marketplace-filter-label">
					<span className="sr-only">Lọc xếp hạng</span>
					<select
						className="marketplace-select"
						value={gradeFilter}
						onChange={(event) => onGradeFilter(event.target.value)}
					>
						<option value="ALL">Mọi hạng</option>
						<option value="A">Hạng A</option>
						<option value="B">Hạng B</option>
						<option value="C">Hạng C</option>
						<option value="D">Hạng D</option>
					</select>
				</label>
				<label className="marketplace-filter-label">
					<span className="sr-only">Lọc Film Lab</span>
					<select
						className="marketplace-select"
						value={labFilter}
						onChange={(event) => onLabFilter(event.target.value)}
					>
						<option value="ALL">Tất cả Film Lab</option>
						{labs.map((lab) => (
							<option key={lab.id} value={String(lab.id)}>
								{lab.name}
							</option>
						))}
					</select>
				</label>
			</div>

			<div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
				<label className="flex items-center gap-1.5">
					<span className="text-xs text-muted-foreground">Giá từ (đ)</span>
					<Input
						type="number"
						min={0}
						step={50000}
						inputMode="numeric"
						className="h-9 w-36"
						value={minPrice}
						onChange={(event) => onPriceChange(event.target.value, maxPrice)}
						placeholder="0"
						aria-label="Giá tối thiểu VND"
					/>
				</label>
				<label className="flex items-center gap-1.5">
					<span className="text-xs text-muted-foreground">Đến (đ)</span>
					<Input
						type="number"
						min={0}
						step={50000}
						inputMode="numeric"
						className="h-9 w-36"
						value={maxPrice}
						onChange={(event) => onPriceChange(minPrice, event.target.value)}
						placeholder="Tối đa"
						aria-label="Giá tối đa VND"
					/>
				</label>
				<label className="flex items-center gap-1.5">
					<span className="text-xs text-muted-foreground">Sắp xếp</span>
					<select
						className="marketplace-select h-9 min-h-0 py-1"
						value={sort}
						onChange={(event) => onSortChange(event.target.value === "price" ? "price" : "newest")}
					>
						<option value="newest">Mới đăng nhất</option>
						<option value="price">Giá thấp đến cao</option>
					</select>
				</label>
				{hasActiveServerFilters || search ? (
					<Button type="button" size="sm" variant="ghost" onClick={onResetFilters}>
						Xóa bộ lọc
					</Button>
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
					<div className="marketplace-grid">
						{listings.map((listing) => (
							<Link
								href={`/marketplace/${listing.id}`}
								className="marketplace-card"
								key={listing.id}
							>
								<span className="marketplace-card__art relative overflow-hidden">
									<SignedMediaImage
										src={listing.thumbnailUrl}
										alt={listing.title}
										className="absolute inset-0 z-0"
										sizes="(max-width: 760px) 100vw, 320px"
										fallback={<Camera aria-hidden="true" />}
									/>
									{listing.overallGrade ? (
										<span className="relative z-1">Grade {listing.overallGrade}</span>
									) : null}
								</span>
								<span className="marketplace-card__details">
									<span className="marketplace-card__type">
										{(listing.itemType && CONSIGNMENT_ITEM_TYPE_LABELS[listing.itemType]) || "Thiết bị analog"} ·{" "}
										<MapPin className="inline size-3" aria-hidden="true" />{" "}
										{listing.labName || `Lab #${listing.filmLabId}`}
									</span>
									<strong>{listing.title}</strong>
									<span className="marketplace-card__bottom">
										<strong>{formatMoney(listing.priceVnd)}</strong>
										<span>
											Xem chi tiết <ArrowRight aria-hidden="true" />
										</span>
									</span>
								</span>
							</Link>
						))}
					</div>
					{totalPages > 1 || page > 0 || hasNext ? (
						<div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
							<span className="text-muted-foreground">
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
				<div className="empty-state marketplace-empty">
					<Camera aria-hidden="true" />
					<strong>Chưa tìm thấy sản phẩm phù hợp</strong>
					<span>Thử từ khóa khác hoặc thay đổi bộ lọc sản phẩm.</span>
				</div>
			)}
		</section>
	);
}
