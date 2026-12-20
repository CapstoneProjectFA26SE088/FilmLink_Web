"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	ArrowLeft,
	ArrowRight,
	Camera,
	Check,
	GitCompareArrows,
	LocateFixed,
	MapPin,
	RotateCcw,
	X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { LabDetail } from "./lab-detail";
import { LabFinderToolbar } from "./lab-finder-toolbar";
import { LabRecommendationStrip } from "./lab-recommendation-strip";
import {
	errorMessage,
	isPhotographerRole,
	photographerApi,
	type CatalogItem,
	type FilmLabSummary,
} from "@/lib/photographer-api";

export type Catalogs = {
	formats: CatalogItem[];
	processes: CatalogItem[];
	serviceTypes: CatalogItem[];
};

const NOT_PHOTOGRAPHER_TITLE = "Khu vực này chỉ dành cho tài khoản Photographer.";

function BookingPanelSkeleton() {
	return (
		<section className="space-y-4 py-5" aria-busy="true" aria-label="Đang tải biểu mẫu đặt dịch vụ">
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
	const bookingPackageId = parseOptionalPositiveId(searchParams.get("package"));

	const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
	const [compareOpen, setCompareOpen] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);

	const sort = rawSort === "distance" && coordinates ? "distance" : "price";
	const canAccess = accountLoaded && isPhotographerRole(account?.role);

	const updateSearchParams = useCallback(
		(mutator: (next: URLSearchParams) => void, history: "replace" | "push" = "replace") => {
			const next = new URLSearchParams(searchParams.toString());
			mutator(next);
			const qs = next.toString();
			router[history](qs ? `${pathname}?${qs}` : pathname, { scroll: false });
		},
		[pathname, router, searchParams],
	);

	/** Mỗi bước (lab, gói) là một mục lịch sử để nút Quay lại của trình duyệt lùi đúng một bước. */
	function openLab(labId: number, packageId?: number) {
		updateSearchParams((next) => {
			next.set("lab", String(labId));
			if (packageId) next.set("package", String(packageId));
			else next.delete("package");
		}, "push");
	}

	function closeLab() {
		updateSearchParams((next) => {
			next.delete("lab");
			next.delete("package");
		});
	}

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
				<section className="lab-finder lf-detail">
					<Button
						variant="ghost"
						className="lf-back"
						onClick={closeLab}
					>
						<ArrowLeft data-icon="inline-start" /> Danh sách Film Lab
					</Button>
					<StatePanel variant="loading" rows={4} label="Đang tải thông tin Film Lab…" />
				</section>
			);
		}
		if (selectedLabQuery.error || !selectedLab) {
			return (
				<section className="lab-finder lf-detail">
					<Button
						variant="ghost"
						className="lf-back"
						onClick={closeLab}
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
		const bookingPackage = selectedLab.packages.find((pkg) => pkg.id === bookingPackageId);
		if (bookingPackage) {
			return (
				<PhotographerBookingPanel
					key={selectedLab.id}
					lab={selectedLab}
					initialPackage={bookingPackage}
					phone={account?.phoneNumber}
					onBack={() => updateSearchParams((next) => next.delete("package"))}
				/>
			);
		}
		return (
			<LabDetail
				lab={selectedLab}
				onBack={closeLab}
				onBook={(pkg) => openLab(selectedLab.id, pkg.id)}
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
	const paginated = page > 0 || hasNext;

	return (
		<section className="lab-finder pb-28">
			<header className="lf-header">
				<div>
					<h1>Tìm Film Lab phù hợp</h1>
					<p>
						Lọc theo quy trình tráng và khổ phim, chọn 2 đến 3 lab để so sánh giá và thời gian trả trước
						khi gửi cuộn.
					</p>
				</div>
				<Button
					type="button"
					variant="outline"
					onClick={requestLocation}
					aria-pressed={Boolean(coordinates)}
					className="lf-locate"
				>
					<LocateFixed aria-hidden="true" />
					{coordinates ? "Đang dùng vị trí của bạn" : "Tìm lab gần tôi"}
				</Button>
			</header>

			<LabFinderToolbar
				processes={catalogs?.processes || []}
				formats={catalogs?.formats || []}
				serviceTypes={catalogs?.serviceTypes || []}
				processValue={filmProcessId}
				formatValue={filmFormatId}
				serviceTypeValue={serviceTypeId}
				sortValue={sort}
				searchValue={queryText}
				canSortByDistance={Boolean(coordinates)}
				onChange={updateFilterParam}
			/>

			{notice ? (
				<InlineMessage tone="warning" className="mt-4">
					{notice}
				</InlineMessage>
			) : null}

			{!queryText.trim() && page === 0 ? (
				<LabRecommendationStrip
					coordinates={coordinates}
					filmFormatId={parseOptionalPositiveId(filmFormatId)}
					filmProcessId={parseOptionalPositiveId(filmProcessId)}
					onOpenLab={openLab}
				/>
			) : null}

			<div className="lf-results-bar">
				<div>
					<h2 role="status" className="tabular-nums">
						{loading ? "Đang tìm Film Lab…" : `${visibleLabs.length} Film Lab`}
					</h2>
					<p>
						{sort === "distance" ? "Xếp theo khoảng cách, gần bạn nhất trước" : "Xếp theo giá, rẻ nhất trước"}
						{paginated ? `, trang ${page + 1}` : ""}
					</p>
				</div>
				{hasFilters ? (
					<Button type="button" variant="ghost" size="sm" onClick={resetAllFilters} className="lf-reset">
						<RotateCcw aria-hidden="true" />
						Xoá bộ lọc
					</Button>
				) : null}
			</div>

			<div aria-busy={loading}>
				{error ? (
					<StatePanel
						variant="error"
						title="Không thể tải danh sách Film Lab"
						description={error}
						onRetry={() => void labsQuery.refetch()}
					/>
				) : loading ? (
					<div className="lf-grid" aria-label="Đang tải danh sách Film Lab">
						{[0, 1, 2].map((index) => (
							<div key={index} className="lf-print" aria-hidden="true">
								<Skeleton className="lf-print__photo rounded-[2px]" />
								<div className="lf-print__body">
									<Skeleton className="h-5 w-2/3" />
									<Skeleton className="mt-2 h-4 w-full" />
								</div>
								<div className="lf-print__foot">
									<Skeleton className="h-5 w-24" />
									<Skeleton className="h-9 w-24 rounded-full" />
								</div>
							</div>
						))}
					</div>
				) : visibleLabs.length ? (
					<ul className="lf-grid">
						{visibleLabs.map((lab) => (
							<li key={lab.id}>
								<LabCard
									lab={lab}
									compared={compareIds.includes(lab.id)}
									onToggleCompare={() => handleToggleCompare(lab.id)}
									onOpen={() => openLab(lab.id)}
								/>
							</li>
						))}
					</ul>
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

			{paginated ? (
				<nav aria-label="Phân trang Film Lab" className="lf-pagination">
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
						<ArrowLeft data-icon="inline-start" aria-hidden="true" />
						Trang trước
					</Button>
					<span className="tabular-nums">Trang {page + 1}</span>
					<Button
						variant="outline"
						disabled={!hasNext || loading}
						onClick={() => updateSearchParams((next) => next.set("page", String(page + 1)))}
					>
						Trang sau
						<ArrowRight data-icon="inline-end" aria-hidden="true" />
					</Button>
				</nav>
			) : null}

			{compareIds.length > 0 ? (
				<aside aria-label="Thanh so sánh Film Lab" className="lf-compare-bar">
					<div className="lf-compare-bar__picked">
						<span className="lf-compare-bar__count tabular-nums">
							Đã chọn {compareIds.length}/{MAX_COMPARE_LABS} lab
						</span>
						{compareIds.map((id) => {
							const labLabel = summariesById.get(id)?.labName ?? `Lab #${id}`;
							return (
								<span key={id} className="lf-compare-chip">
									<span>{labLabel}</span>
									<button
										type="button"
										aria-label={`Bỏ ${labLabel} khỏi so sánh`}
										onClick={() => handleToggleCompare(id)}
									>
										<X aria-hidden="true" />
									</button>
								</span>
							);
						})}
					</div>
					<div className="lf-compare-bar__actions">
						<button
							type="button"
							className="lf-compare-bar__clear"
							onClick={() => {
								setCompareOpen(false);
								updateSearchParams((next) => next.delete("compare"));
							}}
						>
							Bỏ chọn tất cả
						</button>
						<Button
							type="button"
							size="sm"
							className="lf-compare-bar__go"
							disabled={compareIds.length < MIN_COMPARE_LABS}
							onClick={() => setCompareOpen(true)}
						>
							{compareIds.length < MIN_COMPARE_LABS
								? `Chọn thêm ${MIN_COMPARE_LABS - compareIds.length} lab để so sánh`
								: `So sánh ${compareIds.length} lab`}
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
					openLab(labId);
				}}
				onBookLab={(lab, preferredPackage) => {
					setCompareOpen(false);
					openLab(lab.id, preferredPackage?.id);
				}}
			/>
		</section>
	);
}

function LabCoverFallback({ name }: { name: string }) {
	const monogram = name.trim().slice(0, 2).toUpperCase() || "FL";
	return (
		<div aria-hidden="true" className="lf-cover-fallback">
			<Camera />
			<span>{monogram}</span>
		</div>
	);
}

function formatKm(value: number) {
	return value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

/** Thẻ lab trình bày như một tấm ảnh in: viền giấy, ảnh 3:2 của khổ 35mm, chú thích bên dưới. */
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
		<article className="lf-print" data-compared={compared || undefined}>
			<button type="button" className="lf-print__photo" onClick={onOpen} tabIndex={-1} aria-hidden="true">
				<SignedMediaImage
					src={lab.coverImageUrl}
					alt=""
					decorative
					sizes="(max-width: 760px) 100vw, 360px"
					fallback={<LabCoverFallback name={lab.labName} />}
				/>
				{lab.distanceKm != null ? <span className="lf-print__distance">{formatKm(lab.distanceKm)} km</span> : null}
			</button>

			<div className="lf-print__body">
				<h3>{lab.labName}</h3>
				<p>
					<MapPin aria-hidden="true" />
					<span>{address || "Đang cập nhật địa chỉ"}</span>
				</p>
			</div>

			<div className="lf-print__foot">
				<p className="lf-price">
					<small>Từ</small> <strong>{formatMoney(lab.minPriceVnd)}</strong> <small>/ cuộn</small>
				</p>
				<div className="lf-print__actions">
					<button
						type="button"
						className="lf-compare-toggle"
						aria-pressed={compared}
						aria-label={compared ? `Bỏ ${lab.labName} khỏi so sánh` : `Thêm ${lab.labName} vào so sánh`}
						title={compared ? "Bỏ khỏi so sánh" : "Thêm vào so sánh"}
						onClick={onToggleCompare}
					>
						{compared ? <Check aria-hidden="true" /> : <GitCompareArrows aria-hidden="true" />}
					</button>
					<Button type="button" size="sm" className="lf-open" onClick={onOpen} aria-label={`Xem lab ${lab.labName}`}>
						Xem lab
					</Button>
				</div>
			</div>
		</article>
	);
}
