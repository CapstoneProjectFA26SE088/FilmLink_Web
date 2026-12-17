"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ArrowRight,
	ChevronLeft,
	ChevronRight,
	FlaskConical,
	LoaderCircle,
	MapPin,
	RefreshCw,
	RotateCcw,
	Search,
	Sparkles,
	Store,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { LabFilterBar } from "@/components/shared/services/lab-filter-bar";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { Section } from "@/components/shared/model";
import { Button } from "@/components/ui/button";
import { filterLabsBySearchQuery } from "@/lib/lab-compare";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

type Catalog = { id: number; code: string; displayName: string };
type LabSummary = {
	id: number;
	labName: string;
	addressLine: string;
	district: string;
	province: string;
	coverImageUrl: string | null;
	minPriceVnd: number;
	distanceKm: number | null;
};
type PageResult<T> = {
	content: T[];
	number: number;
	totalPages: number;
	totalElements: number;
};
type LabDetail = LabSummary & {
	description?: string | null;
	openingHours: {
		dayOfWeek: string | number;
		closed: boolean;
		opensAt: string | null;
		closesAt: string | null;
	}[];
	images: { id: number; displayOrder: number; url: string }[];
	packages: {
		id: number;
		packageName: string;
		serviceType: Catalog;
		filmProcess: Catalog;
		filmFormat: Catalog;
		priceVnd: number;
		turnaroundDays: number;
		pushPullAvailable: boolean;
		pushPullSurchargePerStopVnd: number;
		scanOptions: { id: number; resolutionLabel: string; priceVnd: number }[];
	}[];
};
type ApiError = { message?: string };
type LabFilters = {
	process: string;
	format: string;
	type: string;
	sort: string;
	lat: string;
	lng: string;
};

const DEFAULT_FILTERS: LabFilters = {
	process: "",
	format: "",
	type: "",
	sort: "price",
	lat: "",
	lng: "",
};

const money = new Intl.NumberFormat("vi-VN", {
	style: "currency",
	currency: "VND",
	maximumFractionDigits: 0,
});

const WEEKDAY_LABELS: Record<string, string> = {
	"1": "Thứ Hai",
	"2": "Thứ Ba",
	"3": "Thứ Tư",
	"4": "Thứ Năm",
	"5": "Thứ Sáu",
	"6": "Thứ Bảy",
	"7": "Chủ nhật",
	MONDAY: "Thứ Hai",
	TUESDAY: "Thứ Ba",
	WEDNESDAY: "Thứ Tư",
	THURSDAY: "Thứ Năm",
	FRIDAY: "Thứ Sáu",
	SATURDAY: "Thứ Bảy",
	SUNDAY: "Chủ nhật",
};

function weekdayLabel(day: string | number) {
	const value = String(day);
	return WEEKDAY_LABELS[value.trim().toUpperCase()] ?? value;
}

async function getJson<T>(url: string): Promise<T> {
	const response = await fetch(url, { cache: "no-store" });
	const data = (await response.json().catch(() => ({}))) as T & ApiError;
	if (!response.ok) {
		throw new Error(data.message || "Không tải được dữ liệu từ máy chủ.");
	}
	return data;
}

async function fetchCatalogs() {
	const [processes, formats, types] = await Promise.all([
		getJson<Catalog[]>("/api/public/film-processes"),
		getJson<Catalog[]>("/api/public/film-formats"),
		getJson<Catalog[]>("/api/public/service-types"),
	]);
	return { processes, formats, types };
}

async function fetchPublicLabs(targetPage: number, current: LabFilters, size: number) {
	const query = new URLSearchParams({
		page: String(targetPage),
		size: String(size),
		sort: current.sort,
	});
	if (current.process) query.set("filmProcessId", current.process);
	if (current.format) query.set("filmFormatId", current.format);
	if (current.type) query.set("serviceTypeId", current.type);
	if (current.lat && current.lng) {
		query.set("lat", current.lat);
		query.set("lng", current.lng);
		query.set("radiusKm", "30");
	}
	return getJson<PageResult<LabSummary>>(`/api/public/film-labs?${query}`);
}

export function ServicesSection({
	onBook,
	onSelect,
	initialServiceType = "",
	query,
	onQueryChange,
}: {
	initialServiceType?: string;
	query: string;
	onQueryChange: (query: string) => void;
	onBook: (id: string) => void;
	onSelect: (section: Section) => void;
}) {
	const [filters, setFilters] = useState<LabFilters>({ ...DEFAULT_FILTERS, type: initialServiceType });
	const [appliedFilters, setAppliedFilters] =
		useState<LabFilters>({ ...DEFAULT_FILTERS, type: initialServiceType });
	const [page, setPage] = useState(0);
	const [locationMessage, setLocationMessage] = useState("");
	const [selectedLab, setSelectedLab] = useState<LabDetail | null>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [detailError, setDetailError] = useState("");

	const { data: catalogs = { processes: [], formats: [], types: [] } } =
		useQuery({
			queryKey: ["public-lab-catalogs"],
			queryFn: fetchCatalogs,
			staleTime: 5 * 60_000,
		});

	// API chưa nhận từ khóa: khi tìm thì lấy danh sách dài hơn rồi lọc theo tên, địa chỉ.
	const searching = query.trim() !== "";
	const requestPage = searching ? 0 : page;
	const requestSize = searching ? 50 : 9;
	const {
		data: labs = { content: [], number: 0, totalPages: 0, totalElements: 0 },
		isPending: loading,
		isError,
		error: labsQueryError,
		refetch,
	} = useQuery({
		queryKey: ["public-labs-directory", requestPage, requestSize, appliedFilters],
		queryFn: () => fetchPublicLabs(requestPage, appliedFilters, requestSize),
	});

	const error = isError
		? labsQueryError instanceof Error
			? labsQueryError.message
			: "Không tải được Film Lab."
		: "";

	const visibleLabs = filterLabsBySearchQuery(labs.content, query);

	const hasActiveFilter = Boolean(
		searching ||
		appliedFilters.process ||
			appliedFilters.format ||
			appliedFilters.type ||
			(appliedFilters.lat && appliedFilters.lng) ||
			appliedFilters.sort !== "price",
	);

	function applyFilters(event?: FormEvent<HTMLFormElement>) {
		event?.preventDefault();
		setPage(0);
		setAppliedFilters(filters);
	}

	function resetFilters() {
		setFilters(DEFAULT_FILTERS);
		setAppliedFilters(DEFAULT_FILTERS);
		setLocationMessage("");
		onQueryChange("");
		setPage(0);
	}

	function useLocation() {
		if (!navigator.geolocation) {
			setLocationMessage("Trình duyệt không hỗ trợ định vị.");
			return;
		}
		setLocationMessage("Đang lấy vị trí...");
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				const next: LabFilters = {
					...filters,
					lat: String(coords.latitude),
					lng: String(coords.longitude),
					sort: "distance",
				};
				setFilters(next);
				setAppliedFilters(next);
				setPage(0);
				setLocationMessage("Đang hiển thị lab trong bán kính 30 km.");
			},
			() =>
				setLocationMessage(
					"Không thể lấy vị trí. Hãy cấp quyền định vị và thử lại.",
				),
			{ timeout: 10000 },
		);
	}

	async function openLab(id: number) {
		setDetailLoading(true);
		setDetailError("");
		setSelectedLab(null);
		try {
			setSelectedLab(await getJson<LabDetail>(`/api/public/film-labs/${id}`));
		} catch (reason) {
			setDetailError(
				reason instanceof Error
					? reason.message
					: "Không tải được chi tiết lab.",
			);
		} finally {
			setDetailLoading(false);
		}
	}

	return (
		<section className="subpage-section guest-lab-browser">
			<div className="subpage-title-row">
				<div>
					<p className="eyebrow">FILM LAB CÔNG KHAI</p>
					<h1>Tìm lab phù hợp với cuộn phim</h1>
					<p>
						So sánh gói đang mở bán, giá và thời gian xử lý trước khi đăng nhập
						đặt dịch vụ.
					</p>
				</div>
				<span className="guest-lab-count-pill tabular-nums" role="status">
					<Store aria-hidden="true" />
					{searching ? visibleLabs.length : labs.totalElements} lab
				</span>
			</div>

			<LabFilterBar
				ariaLabel="Bộ lọc Film Lab"
				processes={catalogs.processes}
				formats={catalogs.formats}
				serviceTypes={catalogs.types}
				processValue={filters.process}
				formatValue={filters.format}
				serviceTypeValue={filters.type}
				sortValue={filters.sort}
				canSortByDistance={Boolean(filters.lat)}
				onProcessChange={(value) => setFilters({ ...filters, process: value })}
				onFormatChange={(value) => setFilters({ ...filters, format: value })}
				onServiceTypeChange={(value) => setFilters({ ...filters, type: value })}
				onSortChange={(value) => setFilters({ ...filters, sort: value })}
				onUseLocation={useLocation}
				locationLabel="Gần tôi"
				onSubmit={applyFilters}
				submitLabel="Lọc lab"
				submitDisabled={loading}
				searchValue={query}
				onSearchChange={onQueryChange}
				note={locationMessage}
			/>

			{detailError && (
				<InlineMessage tone="error">{detailError}</InlineMessage>
			)}

			{loading ? (
				<div className="guest-services-grid" aria-busy="true">
					{[0, 1, 2, 3].map((index) => (
						<div key={index} className="guest-lab-skeleton">
							<div className="guest-lab-skeleton__media guest-lab-skeleton__media--tall" />
							<div className="guest-lab-skeleton__body">
								<div className="guest-lab-skeleton__line guest-lab-skeleton__line--short" />
								<div className="guest-lab-skeleton__line" />
								<div className="guest-lab-skeleton__line guest-lab-skeleton__line--mid" />
							</div>
						</div>
					))}
				</div>
			) : error ? (
				<div className="guest-featured-error">
					<InlineMessage tone="error" title="Không tải được danh sách Film Lab" className="min-w-0 flex-1">
						{error}
					</InlineMessage>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => void refetch()}
					>
						<RefreshCw aria-hidden="true" /> Thử lại
					</Button>
				</div>
			) : visibleLabs.length ? (
				<div className="guest-services-grid">
					{visibleLabs.map((lab) => {
						const address = [lab.addressLine, lab.district, lab.province]
							.filter(Boolean)
							.join(", ");
						return (
							<article key={lab.id} className="guest-service-card">
								<button
									type="button"
									className="guest-service-card__media"
									onClick={() => void openLab(lab.id)}
									aria-label={`Xem chi tiết ${lab.labName}`}
								>
									{lab.coverImageUrl ? (
										<SignedMediaImage
											src={lab.coverImageUrl}
											alt={lab.labName}
											className="absolute inset-0 z-0"
											sizes="(max-width: 760px) 100vw, 50vw"
										/>
									) : (
										<FlaskConical aria-hidden="true" />
									)}
									<span className="guest-service-card__badge">
										<FlaskConical aria-hidden="true" /> Xem chi tiết
									</span>
								</button>
								<div className="guest-service-card__body">
									<div className="guest-service-card__head">
										<h2>{lab.labName}</h2>
										{lab.distanceKm != null && (
											<span className="guest-featured-card__distance tabular-nums">
												{lab.distanceKm.toFixed(1)} km
											</span>
										)}
									</div>
									<p className="guest-service-card__address">
										<MapPin aria-hidden="true" />
										<span>{address || "Đang cập nhật địa chỉ"}</span>
									</p>
									<div className="guest-service-card__footer">
										<strong className="tabular-nums">
											Từ {money.format(lab.minPriceVnd)}
										</strong>
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() => void openLab(lab.id)}
										>
											Xem gói dịch vụ <ArrowRight aria-hidden="true" />
										</Button>
									</div>
								</div>
							</article>
						);
					})}
				</div>
			) : (
				<div className="empty-state">
					<Search aria-hidden="true" />
					<strong>Chưa tìm thấy Film Lab</strong>
					<span>
						Thử thay đổi bộ lọc hoặc bỏ giới hạn vị trí để xem thêm kết quả.
					</span>
					{hasActiveFilter && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={resetFilters}
						>
							<RotateCcw aria-hidden="true" /> Xóa bộ lọc
						</Button>
					)}
				</div>
			)}

			{!searching && labs.totalPages > 1 && (
				<nav className="guest-pagination" aria-label="Phân trang Film Lab">
					<Button
						size="sm"
						variant="outline"
						disabled={page === 0 || loading}
						onClick={() => setPage((p) => Math.max(0, p - 1))}
					>
						<ChevronLeft aria-hidden="true" /> Trước
					</Button>
					<span className="tabular-nums">
						Trang {page + 1}/{labs.totalPages}
					</span>
					<Button
						size="sm"
						variant="outline"
						disabled={page + 1 >= labs.totalPages || loading}
						onClick={() => setPage((p) => p + 1)}
					>
						Sau <ChevronRight aria-hidden="true" />
					</Button>
				</nav>
			)}

			<article className="guest-ai-banner">
				<div className="guest-ai-banner__copy">
					<span className="guest-ai-banner__icon">
						<Sparkles aria-hidden="true" />
					</span>
					<div>
						<h2>Chưa biết chọn dịch vụ nào?</h2>
						<p>
							Đăng nhập để dùng FPT-Film AI gợi ý theo máy ảnh và phong cách bạn
							thích.
						</p>
					</div>
				</div>
				<Button
					type="button"
					onClick={() => onSelect("assistant")}
					className="guest-ai-banner__cta"
				>
					Đăng nhập hỏi AI <ArrowRight aria-hidden="true" />
				</Button>
			</article>

			<Dialog
				open={detailLoading || Boolean(selectedLab)}
				onOpenChange={(open) => {
					if (!open) setSelectedLab(null);
				}}
			>
				<DialogContent className="guest-lab-dialog">
					<DialogHeader>
						<DialogTitle>
							{selectedLab?.labName || "Đang tải Film Lab..."}
						</DialogTitle>
						<DialogDescription>
							{selectedLab
								? [
										selectedLab.addressLine,
										selectedLab.district,
										selectedLab.province,
									]
										.filter(Boolean)
										.join(", ")
								: "Vui lòng chờ."}
						</DialogDescription>
					</DialogHeader>
					{detailLoading && (
						<div className="guest-loading">
							<LoaderCircle className="animate-spin" /> Đang tải chi tiết...
						</div>
					)}
					{selectedLab && (
						<div className="guest-lab-detail">
							{selectedLab.description && <p>{selectedLab.description}</p>}
							<section>
								<h3>Giờ hoạt động</h3>
								{selectedLab.openingHours.length ? <div className="guest-hours">
									{selectedLab.openingHours.map((hour) => (
										<span key={hour.dayOfWeek}>
											<strong>{weekdayLabel(hour.dayOfWeek)}</strong>
											{hour.closed
												? "Đóng cửa"
												: `${hour.opensAt} – ${hour.closesAt}`}
										</span>
									))}
								</div> : <InlineMessage tone="info">Lab chưa cập nhật giờ hoạt động.</InlineMessage>}
							</section>
							<section>
								<h3>Gói đang mở bán</h3>
								<div className="guest-package-list">
									{selectedLab.packages.length ? (
										selectedLab.packages.map((item) => (
											<article key={item.id}>
												<div>
													<strong>{item.packageName}</strong>
													<span>
														{item.serviceType.displayName} ·{" "}
														{item.filmProcess.displayName} ·{" "}
														{item.filmFormat.displayName}
													</span>
													<small>
														{item.turnaroundDays} ngày
														{item.pushPullAvailable ? " · Có push/pull" : ""}
													</small>
												</div>
												<div>
													<strong className="tabular-nums">
														{money.format(item.priceVnd)}
													</strong>
													<Button
														size="sm"
														onClick={() => onBook(String(item.id))}
													>
														Đăng nhập để đặt
													</Button>
												</div>
											</article>
										))
									) : (
										<InlineMessage tone="info">Lab chưa có gói đang mở bán.</InlineMessage>
									)}
								</div>
							</section>
						</div>
					)}
				</DialogContent>
			</Dialog>
		</section>
	);
}
