"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	consignmentApi,
	consignmentQueryKeys,
	filterConsignmentListings,
	mapConsignmentErrorMessage,
	type ConsignmentListingPage,
	type ConsignmentListingParams,
	type ConsignmentListingSort,
} from "@/lib/consignment-api";
import { MarketplaceCatalog } from "./marketplace-catalog";

function parsePositiveInt(raw: string | null): number | undefined {
	if (!raw) return undefined;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

export function MarketplaceSection({
	initialListingsPage,
}: {
	initialListingsPage?: ConsignmentListingPage | null;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const search = searchParams.get("q") ?? "";
	const typeFilter = searchParams.get("type") ?? "ALL";
	const gradeFilter = searchParams.get("grade") ?? "ALL";
	const labFilter = searchParams.get("lab") ?? "ALL";
	const minPrice = searchParams.get("minPrice") ?? "";
	const maxPrice = searchParams.get("maxPrice") ?? "";
	const sort: ConsignmentListingSort =
		searchParams.get("sort") === "price" ? "price" : "newest";
	const page = parsePositiveInt(searchParams.get("page")) ?? 0;

	const [priceDraft, setPriceDraft] = useState<{ min: string; max: string } | null>(
		null,
	);
	const priceDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(
		() => () => {
			if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
		},
		[],
	);

	const updateSearchParams = useCallback(
		(mutator: (next: URLSearchParams) => void) => {
			const next = new URLSearchParams(searchParams.toString());
			mutator(next);
			const qs = next.toString();
			router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
		},
		[pathname, router, searchParams],
	);

	const listingParams = useMemo<ConsignmentListingParams>(() => {
		const labId = parsePositiveInt(labFilter === "ALL" ? null : labFilter);
		const minPriceVnd = parsePositiveInt(minPrice || null);
		const maxPriceVnd = parsePositiveInt(maxPrice || null);
		return {
			page,
			size: 20,
			sort,
			...(typeFilter !== "ALL" ? { itemType: typeFilter } : {}),
			...(gradeFilter !== "ALL" ? { grade: gradeFilter } : {}),
			...(labId && labId > 0 ? { filmLabId: labId } : {}),
			...(minPriceVnd !== undefined ? { minPriceVnd } : {}),
			...(maxPriceVnd !== undefined ? { maxPriceVnd } : {}),
		};
	}, [gradeFilter, labFilter, maxPrice, minPrice, page, sort, typeFilter]);

	const isDefaultListingQuery =
		page === 0 &&
		sort === "newest" &&
		typeFilter === "ALL" &&
		gradeFilter === "ALL" &&
		labFilter === "ALL" &&
		!minPrice &&
		!maxPrice;

	const listingsQuery = useQuery({
		queryKey: consignmentQueryKeys.listings(listingParams),
		queryFn: () => consignmentApi.listings(listingParams),
		initialData: isDefaultListingQuery
			? (initialListingsPage ?? undefined)
			: undefined,
	});

	const labsQuery = useQuery({
		queryKey: consignmentQueryKeys.publicLabs,
		queryFn: () => consignmentApi.publicLabs(),
	});

	const allListings = useMemo(
		() => listingsQuery.data?.content ?? [],
		[listingsQuery.data],
	);
	const visibleListings = useMemo(
		() => filterConsignmentListings(allListings, search, typeFilter),
		[allListings, search, typeFilter],
	);
	const labOptions = useMemo(
		() =>
			(labsQuery.data?.content ?? []).map((lab) => ({
				id: lab.id,
				name: lab.labName,
			})),
		[labsQuery.data],
	);

	return (
		<MarketplaceCatalog
			listings={visibleListings}
			totalElements={
				search.trim()
					? visibleListings.length
					: (listingsQuery.data?.totalElements ?? visibleListings.length)
			}
			page={listingsQuery.data?.page ?? page}
			totalPages={listingsQuery.data?.totalPages ?? 1}
			hasNext={Boolean(listingsQuery.data?.hasNext)}
			loading={listingsQuery.isLoading}
			error={
				listingsQuery.error
					? mapConsignmentErrorMessage(listingsQuery.error)
					: null
			}
			onRetry={() => void listingsQuery.refetch()}
			search={search}
			onSearch={(value) =>
				updateSearchParams((next) => {
					if (value) next.set("q", value);
					else next.delete("q");
				})
			}
			typeFilter={typeFilter}
			onTypeFilter={(value) =>
				updateSearchParams((next) => {
					if (value && value !== "ALL") next.set("type", value);
					else next.delete("type");
					next.delete("page");
				})
			}
			gradeFilter={gradeFilter}
			onGradeFilter={(value) =>
				updateSearchParams((next) => {
					if (value && value !== "ALL") next.set("grade", value);
					else next.delete("grade");
					next.delete("page");
				})
			}
			labFilter={labFilter}
			onLabFilter={(value) =>
				updateSearchParams((next) => {
					if (value && value !== "ALL") next.set("lab", value);
					else next.delete("lab");
					next.delete("page");
				})
			}
			labs={labOptions}
			minPrice={priceDraft?.min ?? minPrice}
			maxPrice={priceDraft?.max ?? maxPrice}
			onPriceChange={(nextMin, nextMax) => {
				setPriceDraft({ min: nextMin, max: nextMax });
				if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
				priceDebounceRef.current = setTimeout(() => {
					setPriceDraft(null);
					updateSearchParams((next) => {
						if (nextMin) next.set("minPrice", nextMin);
						else next.delete("minPrice");
						if (nextMax) next.set("maxPrice", nextMax);
						else next.delete("maxPrice");
						next.delete("page");
					});
				}, 300);
			}}
			sort={sort}
			onSortChange={(nextSort) =>
				updateSearchParams((next) => {
					if (nextSort === "price") next.set("sort", "price");
					else next.delete("sort");
					next.delete("page");
				})
			}
			hasActiveServerFilters={!isDefaultListingQuery}
			onResetFilters={() => {
				if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
				setPriceDraft(null);
				updateSearchParams((next) => {
					next.delete("q");
					next.delete("type");
					next.delete("grade");
					next.delete("lab");
					next.delete("minPrice");
					next.delete("maxPrice");
					next.delete("sort");
					next.delete("page");
				});
			}}
			onPageChange={(nextPage) =>
				updateSearchParams((next) => {
					if (nextPage > 0) next.set("page", String(nextPage));
					else next.delete("page");
				})
			}
		/>
	);
}
