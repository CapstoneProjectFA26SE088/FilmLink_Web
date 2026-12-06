"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatMoney } from "@/lib/format";
import { useUserWorkspace } from "../user-workspace";
import {
	errorMessage,
	isPhotographerRole,
	photographerApi,
	type CatalogItem,
	type FilmLab,
	type FilmLabSummary,
	type ServicePackage,
} from "@/lib/photographer-api";

type Catalogs = {
	formats: CatalogItem[];
	processes: CatalogItem[];
	serviceTypes: CatalogItem[];
};

type Filters = {
	filmProcessId: string;
	filmFormatId: string;
	serviceTypeId: string;
	sort: string;
};

const NOT_PHOTOGRAPHER_TITLE = "Khu vực này chỉ dành cho tài khoản Photographer.";

function BookingPanelSkeleton() {
	return (
		<section className="service-booking-page space-y-4" aria-busy="true" aria-label="Đang tải biểu mẫu đặt dịch vụ">
			<Skeleton className="h-9 w-44" />
			<Skeleton className="h-8 w-64" />
			<div className="grid gap-6 md:grid-cols-[1fr_20rem]">
				<Skeleton className="h-80 w-full rounded-xl" />
				<Skeleton className="h-56 w-full rounded-xl" />
			</div>
		</section>
	);
}

const PhotographerBookingPanel = dynamic(
	() => import("./photographer-booking-panel").then((mod) => mod.PhotographerBookingPanel),
	{ ssr: false, loading: () => <BookingPanelSkeleton /> },
);

export function PhotographerServices() {
	const { account, accountLoaded } = useUserWorkspace();
	const [catalogs, setCatalogs] = useState<Catalogs | null>(null);
	const cachedCatalogs = useRef<Catalogs | null>(null);
	const listVersion = useRef(0);
	const [labs, setLabs] = useState<FilmLabSummary[]>([]);
	const [page, setPage] = useState(0);
	const [hasNext, setHasNext] = useState(false);
	const [filters, setFilters] = useState<Filters>({
		filmProcessId: "",
		filmFormatId: "",
		serviceTypeId: "",
		sort: "price",
	});
	const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
	const [selected, setSelected] = useState<FilmLab | null>(null);
	const [bookingPackage, setBookingPackage] = useState<ServicePackage | null>(null);
	const [loading, setLoading] = useState(true);
	const [opening, setOpening] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const load = useCallback(async () => {
		if (!accountLoaded || !isPhotographerRole(account?.role)) return;
		const version = ++listVersion.current;
		setLoading(true);
		setError(null);
		try {
			const [catalogData, result] = await Promise.all([
				cachedCatalogs.current ?? photographerApi.catalogs(),
				photographerApi.labs({
					...filters,
					page,
					size: 20,
					lat: coordinates?.lat,
					lng: coordinates?.lng,
				}),
			]);
			if (version !== listVersion.current) return;
			cachedCatalogs.current = catalogData;
			setCatalogs(catalogData);
			setLabs(result.content);
			setHasNext(result.hasNext);
		} catch (cause) {
			if (version === listVersion.current) setError(errorMessage(cause));
		} finally {
			if (version === listVersion.current) setLoading(false);
		}
	}, [account?.role, accountLoaded, coordinates, filters, page]);

	useEffect(() => {
		const timer = setTimeout(() => {
			void load();
		}, 0);
		return () => {
			clearTimeout(timer);
			listVersion.current += 1;
		};
	}, [load]);

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}
	if (bookingPackage && selected) {
		return (
			<PhotographerBookingPanel
				lab={selected}
				initialPackage={bookingPackage}
				phone={account?.phoneNumber}
				onBack={() => setBookingPackage(null)}
			/>
		);
	}
	if (selected) {
		return <LabDetail lab={selected} onBack={() => setSelected(null)} onBook={setBookingPackage} />;
	}

	async function openLab(id: number) {
		setOpening(id);
		setNotice(null);
		try {
			setSelected(await photographerApi.lab(id));
		} catch (cause) {
			setNotice(errorMessage(cause));
		} finally {
			setOpening(null);
		}
	}

	function updateFilter(key: keyof Filters, value: string) {
		setPage(0);
		setFilters((current) => ({ ...current, [key]: value }));
	}

	function requestLocation() {
		setNotice(null);
		if (!navigator.geolocation) {
			setNotice("Trình duyệt không hỗ trợ định vị.");
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(position) => {
				setCoordinates({ lat: position.coords.latitude, lng: position.coords.longitude });
				setPage(0);
				setFilters((current) => ({ ...current, sort: "distance" }));
			},
			() => setNotice("Không thể lấy vị trí. Bạn vẫn có thể sắp xếp theo giá."),
		);
	}

	const hasFilters = Boolean(filters.filmProcessId || filters.filmFormatId || filters.serviceTypeId);
	const busy = loading || opening !== null;

	return (
		<section className="subpage-section film-lab-discovery">
			<p className="eyebrow photographer-eyebrow">Đặt dịch vụ · Khám phá Film Lab</p>
			<div className="subpage-title-row">
				<div>
					<h1>Tìm Film Lab phù hợp</h1>
					<p>Dữ liệu lab, gói dịch vụ và giá được tải trực tiếp từ FilmLink.</p>
				</div>
				<span className="service-total">{labs.length} lab trong trang</span>
			</div>

			<div className="lab-discovery-toolbar photographer-filter-grid">
				<Filter
					label="Quy trình"
					value={filters.filmProcessId}
					items={catalogs?.processes || []}
					onChange={(value) => updateFilter("filmProcessId", value)}
				/>
				<Filter
					label="Khổ phim"
					value={filters.filmFormatId}
					items={catalogs?.formats || []}
					onChange={(value) => updateFilter("filmFormatId", value)}
				/>
				<Filter
					label="Loại dịch vụ"
					value={filters.serviceTypeId}
					items={catalogs?.serviceTypes || []}
					onChange={(value) => updateFilter("serviceTypeId", value)}
				/>
				<label className="photographer-field">
					<span>Sắp xếp</span>
					<select value={filters.sort} onChange={(event) => updateFilter("sort", event.target.value)}>
						<option value="price">Giá thấp trước</option>
						{coordinates ? <option value="distance">Gần nhất</option> : null}
					</select>
				</label>
				<Button type="button" variant="outline" onClick={requestLocation}>
					<MapPin data-icon="inline-start" /> Dùng vị trí
				</Button>
			</div>

			{notice ? (
				<InlineMessage tone="warning" className="photographer-message">
					{notice}
				</InlineMessage>
			) : null}

			<div className="photographer-list-region" aria-busy={loading}>
				{error ? (
					<StatePanel
						variant="error"
						title="Không thể tải danh sách Film Lab"
						description={error}
						onRetry={() => void load()}
					/>
				) : loading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải danh sách Film Lab…" />
				) : labs.length ? (
					<div className="film-lab-grid">
						{labs.map((lab) => (
							<LabCard
								key={lab.id}
								lab={lab}
								opening={opening === lab.id}
								disabled={opening !== null}
								onOpen={() => void openLab(lab.id)}
							/>
						))}
					</div>
				) : (
					<StatePanel
						variant="empty"
						title={hasFilters ? "Không có Film Lab phù hợp" : "Chưa có Film Lab nào"}
						description={
							hasFilters
								? "Không có Film Lab phù hợp với bộ lọc hiện tại. Hãy thử bỏ bớt bộ lọc."
								: "Hiện chưa có Film Lab nào đang mở bán dịch vụ."
						}
					/>
				)}
			</div>

			<div className="photographer-pagination">
				<Button variant="outline" disabled={page === 0 || busy} onClick={() => setPage((value) => value - 1)}>
					Trang trước
				</Button>
				<span>Trang {page + 1}</span>
				<Button variant="outline" disabled={!hasNext || busy} onClick={() => setPage((value) => value + 1)}>
					Trang sau
				</Button>
			</div>
		</section>
	);
}

function LabCard({
	lab,
	opening,
	disabled,
	onOpen,
}: {
	lab: FilmLabSummary;
	opening: boolean;
	disabled: boolean;
	onOpen: () => void;
}) {
	const address = [lab.addressLine, lab.district, lab.province].filter(Boolean).join(", ");
	return (
		<article className="film-lab-card">
			<div className="film-lab-card__art">
				{lab.coverImageUrl ? (
					<SignedMediaImage
						src={lab.coverImageUrl}
						alt=""
						decorative
						className="absolute inset-0 z-0"
						sizes="(max-width: 760px) 100vw, 33vw"
					/>
				) : null}
				<span className="film-lab-card__monogram" aria-hidden="true">
					{lab.labName.slice(0, 2).toUpperCase()}
				</span>
			</div>
			<div className="film-lab-card__body">
				<div className="film-lab-card__title">
					<div>
						<h2>{lab.labName}</h2>
						<span>
							<MapPin aria-hidden="true" /> {address}
						</span>
					</div>
				</div>
				<div className="film-lab-facts">
					{lab.distanceKm != null ? <span>{lab.distanceKm.toLocaleString("vi-VN")} km</span> : null}
				</div>
				<div className="film-lab-card__footer">
					<strong>
						Từ {formatMoney(lab.minPriceVnd)} <small>/ cuộn</small>
					</strong>
					<Button
						type="button"
						disabled={disabled}
						aria-label={`Xem lab ${lab.labName}`}
						onClick={onOpen}
					>
						{opening ? "Đang mở…" : "Xem lab"} <ArrowRight data-icon="inline-end" />
					</Button>
				</div>
			</div>
		</article>
	);
}

function Filter({
	label,
	value,
	items,
	onChange,
}: {
	label: string;
	value: string;
	items: CatalogItem[];
	onChange: (value: string) => void;
}) {
	return (
		<label className="photographer-field">
			<span>{label}</span>
			<select value={value} onChange={(event) => onChange(event.target.value)}>
				<option value="">Tất cả</option>
				{items.map((item) => (
					<option key={item.id} value={item.id}>
						{item.displayName}
					</option>
				))}
			</select>
		</label>
	);
}

function LabDetail({
	lab,
	onBack,
	onBook,
}: {
	lab: FilmLab;
	onBack: () => void;
	onBook: (pkg: ServicePackage) => void;
}) {
	return (
		<section className="subpage-section film-lab-detail">
			<Button variant="ghost" onClick={onBack}>
				<ArrowLeft data-icon="inline-start" /> Danh sách Film Lab
			</Button>
			<div className="film-lab-profile">
				<div className="film-lab-profile__copy">
					<p className="eyebrow photographer-eyebrow">Hồ sơ Film Lab</p>
					<h1>{lab.labName}</h1>
					<div className="film-lab-profile__facts">
						<span>
							<MapPin aria-hidden="true" />{" "}
							{[lab.addressLine, lab.district, lab.province].filter(Boolean).join(", ")}
						</span>
					</div>
					<p>{lab.description || "Lab chưa cập nhật phần giới thiệu."}</p>
				</div>
			</div>
			<div className="film-lab-package-heading">
				<div>
					<p className="eyebrow photographer-eyebrow">Gói đang cung cấp</p>
					<h2>Dịch vụ của {lab.labName}</h2>
				</div>
				<span>{lab.packages.length} gói</span>
			</div>
			{lab.packages.length === 0 ? (
				<StatePanel
					variant="empty"
					title="Chưa có gói dịch vụ"
					description="Lab hiện chưa có gói dịch vụ đang bán."
				/>
			) : (
				<div className="film-lab-package-list">
					{lab.packages.map((pkg) => (
						<article className="film-lab-package" key={pkg.id}>
							<div className="film-lab-package__icon">
								<span>{pkg.filmFormat.displayName}</span>
							</div>
							<div className="film-lab-package__main">
								<h3>{pkg.packageName}</h3>
								<p>
									{pkg.serviceType.displayName} · {pkg.filmProcess.displayName} · {pkg.turnaroundDays} ngày
								</p>
								<small>
									{pkg.scanOptions.length
										? `${pkg.scanOptions.length} lựa chọn scan`
										: "Không có tuỳ chọn scan"}{" "}
									· {pkg.pushPullAvailable ? "Có push/pull" : "Không nhận push/pull"}
								</small>
							</div>
							<div className="film-lab-package__price">
								<strong>{formatMoney(pkg.priceVnd)}</strong>
								<small>/ cuộn</small>
							</div>
							<Button aria-label={`Chọn gói ${pkg.packageName}`} onClick={() => onBook(pkg)}>
								Chọn gói
							</Button>
						</article>
					))}
				</div>
			)}
		</section>
	);
}
