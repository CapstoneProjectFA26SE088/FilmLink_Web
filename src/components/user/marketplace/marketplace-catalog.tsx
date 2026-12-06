"use client";

import Link from "next/link";
import { ArrowRight, Camera, MapPin, Search, Tag, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import {
	CONSIGNMENT_ITEM_TYPE_LABELS,
	type ConsignmentListingSummary,
} from "@/lib/consignment-api";
import { formatMoney } from "@/lib/format";

export function MarketplaceCatalog({
	listings,
	totalElements,
	loading,
	error,
	onRetry,
	search,
	onSearch,
	typeFilter,
	onTypeFilter,
	onBookConsignment,
	onOpenOffers,
	onOpenBalance,
}: {
	listings: readonly ConsignmentListingSummary[];
	totalElements: number;
	loading: boolean;
	error: string | null;
	onRetry: () => void;
	search: string;
	onSearch: (value: string) => void;
	typeFilter: string;
	onTypeFilter: (value: string) => void;
	onBookConsignment: () => void;
	onOpenOffers: () => void;
	onOpenBalance: () => void;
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
						placeholder="Tìm máy ảnh, ống kính, tên lab, hạng..."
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
			) : (
				<div className="empty-state marketplace-empty">
					<Camera aria-hidden="true" />
					<strong>Chưa tìm thấy sản phẩm phù hợp</strong>
					<span>Thử từ khóa khác hoặc đổi bộ lọc loại sản phẩm.</span>
				</div>
			)}
		</section>
	);
}
