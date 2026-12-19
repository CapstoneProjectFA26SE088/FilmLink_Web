"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, GitCompareArrows, MapPin, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LabFilterBar } from "@/components/shared/services/lab-filter-bar";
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
import { LabRecommendationStrip } from "./lab-recommendation-strip";
import { FeedPostList } from "@/components/shared/community/feed-post-list";
import { LabReviews } from "./lab-reviews";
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
		if (result.ids.length < MIN_COMPARE_LABS) {
			setCompareOpen(false);
		}
		updateSearchParams((next) => {
			if (result.ids.length) next.set("compare", serializeCompareIdsParam(result.ids));
			else next.delete("compare");
		});
	}

	function resetAllFilters() {
		setNotice(null);
		updateSearchParams((next) => {
			next.delete("q");
			next.delete("process");
			next.delete("format");
			next.delete("type");
			next.delete("sort");
			next.delete("page");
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
		<section className="subpage-section film-lab-discovery pb-28">
			<p className="eyebrow photographer-eyebrow">Đặt dịch vụ · Khám phá Film Lab</p>
			<div className="subpage-title-row">
				<div>
					<h1>Tìm Film Lab phù hợp</h1>
					<p>Tìm kiếm, lọc gói dịch vụ và so sánh song song 2–3 lab trước khi đặt đơn.</p>
				</div>
				<span
					role="status"
					className="!box-border inline-flex items-center rounded-full bg-accent px-3.5 py-1.5 font-mono text-xs font-medium text-accent-foreground tabular-nums"
				>
					{visibleLabs.length} lab hiển thị
				</span>
			</div>

			<LabFilterBar
				ariaLabel="Bộ lọc tìm Film Lab"
				processes={catalogs?.processes || []}
				formats={catalogs?.formats || []}
				serviceTypes={catalogs?.serviceTypes || []}
				processValue={filmProcessId}
				formatValue={filmFormatId}
				serviceTypeValue={serviceTypeId}
				sortValue={sort}
				canSortByDistance={Boolean(coordinates)}
				onProcessChange={(value) => updateFilterParam("process", value)}
				onFormatChange={(value) => updateFilterParam("format", value)}
				onServiceTypeChange={(value) => updateFilterParam("type", value)}
				onSortChange={(value) => updateFilterParam("sort", value)}
				onUseLocation={requestLocation}
				locationLabel="Dùng vị trí"
				searchValue={queryText}
				onSearchChange={(value) => updateFilterParam("q", value)}
			/>

			{notice ? (
				<InlineMessage tone="warning" className="photographer-message">
					{notice}
				</InlineMessage>
			) : null}

			{!queryText.trim() && page === 0 ? (
				<LabRecommendationStrip
					coordinates={coordinates}
					filmFormatId={parseOptionalPositiveId(filmFormatId)}
					filmProcessId={parseOptionalPositiveId(filmProcessId)}
					onOpenLab={(labId) => {
						setBookingPackage(null);
						updateSearchParams((next) => next.set("lab", String(labId)));
					}}
				/>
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
					<div
						className="grid grid-cols-1 gap-6 md:grid-cols-2"
						aria-label="Đang tải danh sách Film Lab"
					>
						{[0, 1, 2, 3].map((index) => (
							<div
								key={index}
								className="!box-border overflow-hidden rounded-2xl border border-border bg-surface"
							>
								<Skeleton className="h-44 w-full rounded-none" />
								<div className="flex flex-col gap-3 p-5">
									<Skeleton className="h-6 w-2/3" />
									<Skeleton className="h-4 w-full" />
									<div className="mt-2 flex items-center justify-between border-t border-border pt-3.5">
										<Skeleton className="h-5 w-28" />
										<div className="flex items-center gap-2">
											<Skeleton className="h-8 w-24 rounded-full" />
											<Skeleton className="h-8 w-24 rounded-full" />
										</div>
									</div>
								</div>
							</div>
						))}
					</div>
				) : visibleLabs.length ? (
					<div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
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
						action={
							hasFilters ? (
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="!h-9 !rounded-full !px-4"
									onClick={resetAllFilters}
								>
									<RotateCcw className="size-3.5" aria-hidden="true" />
									Xoá bộ lọc
								</Button>
							) : undefined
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
				<span className="tabular-nums">Trang {page + 1}</span>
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
					className="!box-border fixed bottom-5 max-[760px]:bottom-20 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[920px] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-5 py-3 shadow-xl backdrop-blur-md sm:rounded-full"
				>
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground tabular-nums">
							<GitCompareArrows className="size-4 text-primary" aria-hidden="true" />
							So sánh ({compareIds.length}/{MAX_COMPARE_LABS})
						</span>
						{compareIds.map((id) => {
							const labLabel = summariesById.get(id)?.labName ?? `Lab #${id}`;
							return (
								<span
									key={id}
									className="!box-border inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
								>
									<span className="max-w-44 truncate">{labLabel}</span>
									<button
										type="button"
										aria-label={`Bỏ ${labLabel} khỏi so sánh`}
										onClick={() => handleToggleCompare(id)}
										className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
									>
										<X className="size-3" aria-hidden="true" />
									</button>
								</span>
							);
						})}
					</div>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="!h-9 !rounded-full !px-3.5 text-muted-foreground hover:text-foreground"
							onClick={() => {
								setCompareOpen(false);
								updateSearchParams((next) => next.delete("compare"));
							}}
						>
							Xoá chọn
						</Button>
						<Button
							type="button"
							size="sm"
							className="!box-border !h-9 !rounded-full !px-5 font-medium"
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
				coordinates={coordinates}
				summariesById={summariesById}
				filterContext={{
					serviceTypeId: parseOptionalPositiveId(serviceTypeId),
					processId: parseOptionalPositiveId(filmProcessId),
					formatId: parseOptionalPositiveId(filmFormatId),
				}}
				onRemoveLab={handleToggleCompare}
				onOpenLab={(labId) => {
					setCompareOpen(false);
					setBookingPackage(null);
					updateSearchParams((next) => next.set("lab", String(labId)));
				}}
				onBookLab={(lab, preferredPackage) => {
					setCompareOpen(false);
					setBookingPackage(preferredPackage);
					updateSearchParams((next) => next.set("lab", String(lab.id)));
				}}
			/>
		</section>
	);
}

function LabCoverFallback() {
	return (
		<div
			aria-hidden="true"
			className="flex size-full items-center justify-center bg-gradient-to-br from-surface-muted via-surface-hover to-accent/50 text-muted-foreground/60"
		>
			<div className="flex size-14 items-center justify-center rounded-2xl border border-border/70 bg-surface/75 backdrop-blur-xs">
				<Camera className="size-6" />
			</div>
		</div>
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
	const monogram = lab.labName.trim().slice(0, 2).toUpperCase() || "FL";

	return (
		<article
			className={
				compared
					? "!box-border flex h-full flex-col overflow-hidden rounded-2xl border-2 border-primary bg-surface shadow-sm transition-colors"
					: "!box-border flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-border-strong"
			}
		>
			<div className="relative h-44 overflow-hidden bg-surface-muted">
				<SignedMediaImage
					src={lab.coverImageUrl}
					alt={lab.labName}
					className="absolute inset-0 z-0"
					sizes="(max-width: 760px) 100vw, 50vw"
					fallback={<LabCoverFallback />}
				/>
				<span
					aria-hidden="true"
					className="!box-border absolute top-3 left-3 z-10 flex size-9 items-center justify-center rounded-lg bg-foreground/80 font-mono text-xs font-semibold text-background backdrop-blur-xs"
				>
					{monogram}
				</span>
				{lab.distanceKm != null ? (
					<span className="!box-border absolute top-3 right-3 z-10 inline-flex items-center rounded-full border border-border/70 bg-surface/90 px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums backdrop-blur-xs">
						{lab.distanceKm.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km
					</span>
				) : null}
			</div>

			<div className="!box-border flex flex-1 flex-col justify-between gap-4 p-5">
				<div className="flex flex-col gap-1.5">
					<h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">{lab.labName}</h2>
					<div className="flex items-start gap-1.5 text-sm text-muted-foreground">
						<MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						<p className="m-0 leading-snug">{address || "Đang cập nhật địa chỉ"}</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
					<span className="whitespace-nowrap font-mono text-sm font-semibold text-primary tabular-nums">
						Từ {formatMoney(lab.minPriceVnd)}{" "}
						<span className="font-sans text-xs font-normal text-muted-foreground">/ cuộn</span>
					</span>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							size="sm"
							variant={compared ? "secondary" : "outline"}
							aria-pressed={compared}
							aria-label={`So sánh ${lab.labName}`}
							onClick={onToggleCompare}
							className={
								compared
									? "!box-border !h-8 !rounded-full !border-transparent !bg-accent !px-3.5 !text-accent-foreground hover:!bg-accent/80"
									: "!box-border !h-8 !rounded-full !px-3.5 hover:!border-primary"
							}
						>
							{compared ? (
								<Check className="size-3.5" aria-hidden="true" />
							) : (
								<GitCompareArrows className="size-3.5" aria-hidden="true" />
							)}
							{compared ? "Đã chọn" : "So sánh"}
						</Button>
						<Button
							type="button"
							size="sm"
							aria-label={`Xem lab ${lab.labName}`}
							onClick={onOpen}
							className="!box-border !h-8 !rounded-full !px-3.5"
						>
							Xem lab <ArrowRight data-icon="inline-end" aria-hidden="true" />
						</Button>
					</div>
				</div>
			</div>
		</article>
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
			<section className="grid gap-3" aria-labelledby="lab-posts-title">
				<h2 id="lab-posts-title" className="text-lg font-semibold">Bài đăng của lab</h2>
				<FeedPostList source={{ kind: "lab", labId: lab.id }} signedIn emptyText="Lab chưa đăng bài nào." />
			</section>
			<LabReviews labId={lab.id} labName={lab.labName} />
		</section>
	);
}
