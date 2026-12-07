"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, GitCompareArrows, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatMoney } from "@/lib/format";
import {
	filterLabsBySearchQuery,
	MAX_COMPARE_LABS,
	MIN_COMPARE_LABS,
	parseCompareIdsParam,
	serializeCompareIdsParam,
	toggleCompareId,
} from "@/lib/lab-compare";
import { useUserWorkspace } from "../user-workspace";
import { LabCompareDialog } from "./lab-compare-dialog";
import {
	errorMessage,
	isPhotographerRole,
	photographerApi,
	type CatalogItem,
	type FilmLab,
	type FilmLabSummary,
	type ServicePackage,
} from "@/lib/photographer-api";

export type Catalogs = {
	formats: CatalogItem[];
	processes: CatalogItem[];
	serviceTypes: CatalogItem[];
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

function parseOptionalPositiveId(raw: string | null): number | null {
	if (!raw) return null;
	const parsed = Number.parseInt(raw, 10);
	return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function PhotographerServices({ initialCatalogs }: { initialCatalogs?: Catalogs }) {
	const { account, accountLoaded } = useUserWorkspace();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const queryText = searchParams.get("q") ?? "";
	const filmProcessId = searchParams.get("process") ?? "";
	const filmFormatId = searchParams.get("format") ?? "";
	const serviceTypeId = searchParams.get("type") ?? "";
	const rawSort = searchParams.get("sort");
	const page = Math.max(0, Number.parseInt(searchParams.get("page") ?? "0", 10) || 0);
	const compareIds = useMemo(() => parseCompareIdsParam(searchParams.get("compare")), [searchParams]);
	const selectedLabId = parseOptionalPositiveId(searchParams.get("lab"));

	const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
	const [compareOpen, setCompareOpen] = useState(false);
	const [bookingPackage, setBookingPackage] = useState<ServicePackage | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const sort = rawSort === "distance" && coordinates ? "distance" : "price";
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const updateSearchParams = useCallback(
		(mutator: (next: URLSearchParams) => void) => {
			const next = new URLSearchParams(searchParams.toString());
			mutator(next);
			const qs = next.toString();
			router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
		},
		[pathname, router, searchParams],
	);

	const catalogsQuery = useQuery({
		queryKey: ["photographer", "catalogs"],
		queryFn: () => photographerApi.catalogs(),
		enabled: canAccess && !(initialCatalogs && initialCatalogs.formats.length > 0),
		initialData:
			initialCatalogs && initialCatalogs.formats.length > 0 ? initialCatalogs : undefined,
	});

	const labsQuery = useQuery({
		queryKey: [
			"photographer",
			"labs",
			{
				filmProcessId,
				filmFormatId,
				serviceTypeId,
				sort,
				page,
				lat: coordinates?.lat ?? null,
				lng: coordinates?.lng ?? null,
			},
		],
		queryFn: () =>
			photographerApi.labs({
				filmProcessId,
				filmFormatId,
				serviceTypeId,
				sort,
				page,
				size: 20,
				lat: coordinates?.lat,
				lng: coordinates?.lng,
			}),
		enabled: canAccess,
	});

	const selectedLabQuery = useQuery({
		queryKey: ["photographer", "lab", selectedLabId],
		queryFn: () => photographerApi.lab(selectedLabId!),
		enabled: canAccess && selectedLabId !== null,
	});

	const catalogs = catalogsQuery.data ?? initialCatalogs ?? null;
	const rawLabs = useMemo(() => labsQuery.data?.content ?? [], [labsQuery.data]);
	const visibleLabs = useMemo(
		() => filterLabsBySearchQuery(rawLabs, queryText),
		[rawLabs, queryText],
	);
	const summariesById = useMemo(
		() => new Map(rawLabs.map((item) => [item.id, item])),
		[rawLabs],
	);
	const hasNext = labsQuery.data?.hasNext ?? false;

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	const selectedLab = selectedLabQuery.data ?? null;

	if (selectedLabId !== null) {
		if (selectedLabQuery.isLoading) {
			return (
				<section className="subpage-section space-y-4">
					<Button
						variant="ghost"
						onClick={() => {
							setBookingPackage(null);
							updateSearchParams((next) => next.delete("lab"));
						}}
					>
						<ArrowLeft data-icon="inline-start" /> Danh sách Film Lab
					</Button>
					<StatePanel variant="loading" rows={4} label="Đang tải thông tin Film Lab…" />
				</section>
			);
		}
		if (selectedLabQuery.error || !selectedLab) {
			return (
				<section className="subpage-section space-y-4">
					<Button
						variant="ghost"
						onClick={() => {
							setBookingPackage(null);
							updateSearchParams((next) => next.delete("lab"));
						}}
					>
						<ArrowLeft data-icon="inline-start" /> Danh sách Film Lab
					</Button>
					<StatePanel
						variant="error"
						title="Không thể tải chi tiết Film Lab"
						description={selectedLabQuery.error ? errorMessage(selectedLabQuery.error) : "Không tìm thấy Film Lab."}
						onRetry={() => void selectedLabQuery.refetch()}
					/>
				</section>
			);
		}
		if (bookingPackage) {
			return (
				<PhotographerBookingPanel
					key={selectedLab.id}
					lab={selectedLab}
					initialPackage={bookingPackage}
					phone={account?.phoneNumber}
					onBack={() => setBookingPackage(null)}
				/>
			);
		}
		return (
			<LabDetail
				lab={selectedLab}
				onBack={() => {
					setBookingPackage(null);
					updateSearchParams((next) => next.delete("lab"));
				}}
				onBook={setBookingPackage}
			/>
		);
	}

	function updateFilterParam(key: "process" | "format" | "type" | "sort" | "q", value: string) {
		updateSearchParams((next) => {
			if (value) next.set(key, value);
			else next.delete(key);
			next.delete("page");
		});
	}

	function handleToggleCompare(labId: number) {
		setNotice(null);
		const result = toggleCompareId(compareIds, labId);
		if (result.limitReached) {
			setNotice(`Chỉ có thể so sánh tối đa ${MAX_COMPARE_LABS} Film Lab cùng lúc.`);
			return;
		}
		updateSearchParams((next) => {
			if (result.ids.length) next.set("compare", serializeCompareIdsParam(result.ids));
			else next.delete("compare");
		});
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
				updateSearchParams((next) => {
					next.set("sort", "distance");
					next.delete("page");
				});
			},
			() => setNotice("Không thể lấy vị trí. Bạn vẫn có thể sắp xếp theo giá."),
		);
	}

	const hasFilters = Boolean(queryText.trim() || filmProcessId || filmFormatId || serviceTypeId);
	const loading = labsQuery.isLoading;
	const error = labsQuery.error ? errorMessage(labsQuery.error) : null;

	return (
		<section className="subpage-section film-lab-discovery pb-20">
			<p className="eyebrow photographer-eyebrow">Đặt dịch vụ · Khám phá Film Lab</p>
			<div className="subpage-title-row">
				<div>
					<h1>Tìm Film Lab phù hợp</h1>
					<p>Tìm kiếm, lọc gói dịch vụ và so sánh song song 2–3 lab trước khi đặt đơn.</p>
				</div>
				<span className="service-total">{visibleLabs.length} lab hiển thị</span>
			</div>

			<div className="mb-3 flex items-center gap-2">
				<div className="relative flex-1">
					<Search
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						value={queryText}
						onChange={(event) => updateFilterParam("q", event.target.value)}
						placeholder="Tìm tên Film Lab, địa chỉ, quận hoặc tỉnh/thành…"
						aria-label="Tìm kiếm Film Lab"
						className="pl-9"
					/>
				</div>
				{queryText ? (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => updateFilterParam("q", "")}
					>
						Xoá từ khoá
					</Button>
				) : null}
			</div>

			<div className="lab-discovery-toolbar photographer-filter-grid">
				<Filter
					label="Quy trình"
					value={filmProcessId}
					items={catalogs?.processes || []}
					onChange={(value) => updateFilterParam("process", value)}
				/>
				<Filter
					label="Khổ phim"
					value={filmFormatId}
					items={catalogs?.formats || []}
					onChange={(value) => updateFilterParam("format", value)}
				/>
				<Filter
					label="Loại dịch vụ"
					value={serviceTypeId}
					items={catalogs?.serviceTypes || []}
					onChange={(value) => updateFilterParam("type", value)}
				/>
				<label className="photographer-field">
					<span>Sắp xếp</span>
					<select value={sort} onChange={(event) => updateFilterParam("sort", event.target.value)}>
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
						onRetry={() => void labsQuery.refetch()}
					/>
				) : loading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải danh sách Film Lab…" />
				) : visibleLabs.length ? (
					<div className="film-lab-grid">
						{visibleLabs.map((lab) => (
							<LabCard
								key={lab.id}
								lab={lab}
								compared={compareIds.includes(lab.id)}
								onToggleCompare={() => handleToggleCompare(lab.id)}
								onOpen={() => {
									setBookingPackage(null);
									updateSearchParams((next) => next.set("lab", String(lab.id)));
								}}
							/>
						))}
					</div>
				) : (
					<StatePanel
						variant="empty"
						title={hasFilters ? "Không có Film Lab phù hợp" : "Chưa có Film Lab nào"}
						description={
							hasFilters
								? "Không có Film Lab phù hợp với từ khoá hoặc bộ lọc hiện tại. Hãy thử điều chỉnh lại."
								: "Hiện chưa có Film Lab nào đang mở bán dịch vụ."
						}
					/>
				)}
			</div>

			<div className="photographer-pagination">
				<Button
					variant="outline"
					disabled={page === 0 || loading}
					onClick={() =>
						updateSearchParams((next) => {
							const prevPage = page - 1;
							if (prevPage > 0) next.set("page", String(prevPage));
							else next.delete("page");
						})
					}
				>
					Trang trước
				</Button>
				<span>Trang {page + 1}</span>
				<Button
					variant="outline"
					disabled={!hasNext || loading}
					onClick={() => updateSearchParams((next) => next.set("page", String(page + 1)))}
				>
					Trang sau
				</Button>
			</div>

			{compareIds.length > 0 ? (
				<aside
					aria-label="Thanh so sánh Film Lab"
					className="fixed right-4 bottom-4 left-4 z-40 mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 shadow-lg"
				>
					<div className="flex flex-wrap items-center gap-2">
						<span className="inline-flex items-center gap-1.5 text-sm font-semibold">
							<GitCompareArrows className="size-4 text-brand" aria-hidden="true" />
							So sánh ({compareIds.length}/{MAX_COMPARE_LABS})
						</span>
						{compareIds.map((id) => (
							<span
								key={id}
								className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs"
							>
								<span>{summariesById.get(id)?.labName ?? `Lab #${id}`}</span>
								<button
									type="button"
									aria-label={`Bỏ ${summariesById.get(id)?.labName ?? `Lab #${id}`} khỏi so sánh`}
									onClick={() => handleToggleCompare(id)}
									className="text-muted-foreground hover:text-foreground"
								>
									<X className="size-3.5" />
								</button>
							</span>
						))}
					</div>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => updateSearchParams((next) => next.delete("compare"))}
						>
							Xoá chọn
						</Button>
						<Button
							type="button"
							size="sm"
							disabled={compareIds.length < MIN_COMPARE_LABS}
							onClick={() => setCompareOpen(true)}
						>
							{compareIds.length < MIN_COMPARE_LABS
								? `Chọn thêm ${MIN_COMPARE_LABS - compareIds.length} lab`
								: "So sánh ngay"}
						</Button>
					</div>
				</aside>
			) : null}

			<LabCompareDialog
				open={compareOpen && compareIds.length >= MIN_COMPARE_LABS}
				onOpenChange={setCompareOpen}
				labIds={compareIds}
				summariesById={summariesById}
				filterContext={{
					serviceTypeId: parseOptionalPositiveId(serviceTypeId),
					processId: parseOptionalPositiveId(filmProcessId),
					formatId: parseOptionalPositiveId(filmFormatId),
				}}
				onRemoveLab={handleToggleCompare}
				onBookLab={(lab, preferredPackage) => {
					setCompareOpen(false);
					setBookingPackage(preferredPackage);
					updateSearchParams((next) => next.set("lab", String(lab.id)));
				}}
			/>
		</section>
	);
}

function LabCard({
	lab,
	compared,
	onToggleCompare,
	onOpen,
}: {
	lab: FilmLabSummary;
	compared: boolean;
	onToggleCompare: () => void;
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
				<div className="film-lab-card__footer flex-wrap gap-2">
					<strong>
						Từ {formatMoney(lab.minPriceVnd)} <small>/ cuộn</small>
					</strong>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							size="sm"
							variant={compared ? "secondary" : "outline"}
							aria-pressed={compared}
							aria-label={`So sánh ${lab.labName}`}
							onClick={onToggleCompare}
						>
							{compared ? <Check className="size-3.5" /> : <GitCompareArrows className="size-3.5" />}
							{compared ? "Đã chọn" : "So sánh"}
						</Button>
						<Button
							type="button"
							size="sm"
							aria-label={`Xem lab ${lab.labName}`}
							onClick={onOpen}
						>
							Xem lab <ArrowRight data-icon="inline-end" />
						</Button>
					</div>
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
			{lab.printPrices?.length ? (
				<div className="mt-6">
					<div className="film-lab-package-heading">
						<div>
							<p className="eyebrow photographer-eyebrow">Bảng giá in ảnh</p>
							<h2>In ảnh tại {lab.labName}</h2>
						</div>
						<span>{lab.printPrices.length} khổ ảnh</span>
					</div>
					<div className="film-lab-package-list">
						{lab.printPrices.map((size) => (
							<article className="film-lab-package" key={size.printSizeId}>
								<div className="film-lab-package__icon">
									<span>{size.code}</span>
								</div>
								<div className="film-lab-package__main">
									<h3>{size.displayName}</h3>
									<small>
										{size.tiers
											.map((tier) => `Từ ${tier.minQuantity} tấm: ${formatMoney(tier.unitPriceVnd)}`)
											.join(" · ")}
									</small>
								</div>
							</article>
						))}
					</div>
				</div>
			) : null}
		</section>
	);
}
