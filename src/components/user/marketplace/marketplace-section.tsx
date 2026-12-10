"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	consignmentApi,
	consignmentQueryKeys,
	filterConsignmentListings,
	mapConsignmentErrorMessage,
	type ConsignmentBooking,
	type ConsignmentListingPage,
	type ConsignmentListingParams,
	type ConsignmentListingSort,
	type PriceOffer,
} from "@/lib/consignment-api";
import { formatDate, formatMoney } from "@/lib/format";
import { ConsignmentBalance } from "./consignment-balance";
import { ConsignmentBookingForm } from "./consignment-booking-form";
import { ConsignmentMineDashboard } from "./consignment-mine-dashboard";
import { MarketplaceCatalog } from "./marketplace-catalog";

type MarketplaceTab = "catalog" | "booking" | "offers" | "balance" | "mine";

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

	const rawTab = searchParams.get("tab");
	const screen: MarketplaceTab =
		rawTab === "booking" || rawTab === "offers" || rawTab === "balance" || rawTab === "mine"
			? rawTab
			: "catalog";
	const search = searchParams.get("q") ?? "";
	const typeFilter = searchParams.get("type") ?? "ALL";
	const gradeFilter = searchParams.get("grade") ?? "ALL";
	const labFilter = searchParams.get("lab") ?? "ALL";
	const minPrice = searchParams.get("minPrice") ?? "";
	const maxPrice = searchParams.get("maxPrice") ?? "";
	const sort: ConsignmentListingSort = searchParams.get("sort") === "price" ? "price" : "newest";
	const page = parsePositiveInt(searchParams.get("page")) ?? 0;

	const [sessionBookings, setSessionBookings] = useState<ConsignmentBooking[]>([]);
	const [offerIdInput, setOfferIdInput] = useState("");
	const [acceptingOffer, setAcceptingOffer] = useState(false);
	const [acceptedOffer, setAcceptedOffer] = useState<PriceOffer | null>(null);
	const [offerError, setOfferError] = useState<string | null>(null);
	const [priceDraft, setPriceDraft] = useState<{ min: string; max: string } | null>(null);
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
		initialData: isDefaultListingQuery ? (initialListingsPage ?? undefined) : undefined,
	});

	const labsQuery = useQuery({
		queryKey: consignmentQueryKeys.publicLabs,
		queryFn: () => consignmentApi.publicLabs(),
		enabled: screen === "catalog",
	});

	const allListings = useMemo(() => listingsQuery.data?.content ?? [], [listingsQuery.data]);
	const visibleListings = useMemo(
		() => filterConsignmentListings(allListings, search, typeFilter),
		[allListings, search, typeFilter],
	);
	const labOptions = useMemo(
		() => (labsQuery.data?.content ?? []).map((lab) => ({ id: lab.id, name: lab.labName })),
		[labsQuery.data],
	);

	function setScreen(nextTab: MarketplaceTab) {
		updateSearchParams((next) => {
			if (nextTab === "catalog") next.delete("tab");
			else next.set("tab", nextTab);
		});
	}

	async function handleAcceptOffer(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (acceptingOffer) return;
		const offerId = Number(offerIdInput.trim());
		if (!Number.isInteger(offerId) || offerId <= 0) {
			setOfferError("Vui lòng nhập Mã đề nghị giá (số nguyên dương).");
			return;
		}
		setAcceptingOffer(true);
		setOfferError(null);
		setAcceptedOffer(null);
		try {
			const result = await consignmentApi.acceptOffer(offerId);
			setAcceptedOffer(result);
			setOfferIdInput("");
		} catch (cause) {
			setOfferError(mapConsignmentErrorMessage(cause));
		} finally {
			setAcceptingOffer(false);
		}
	}

	return (
		<div className="marketplace-workspace">
			{screen === "catalog" ? (
				<MarketplaceCatalog
					listings={visibleListings}
					totalElements={search.trim() ? visibleListings.length : (listingsQuery.data?.totalElements ?? visibleListings.length)}
					page={listingsQuery.data?.page ?? page}
					totalPages={listingsQuery.data?.totalPages ?? 1}
					hasNext={Boolean(listingsQuery.data?.hasNext)}
					loading={listingsQuery.isLoading}
					error={listingsQuery.error ? mapConsignmentErrorMessage(listingsQuery.error) : null}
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
					onBookConsignment={() => setScreen("booking")}
					onOpenOffers={() => setScreen("offers")}
					onOpenBalance={() => setScreen("balance")}
					onOpenMine={() => setScreen("mine")}
				/>
			) : null}

			{screen === "mine" ? (
				<ConsignmentMineDashboard
					onBack={() => setScreen("catalog")}
					onBookConsignment={() => setScreen("booking")}
					onOpenBalance={() => setScreen("balance")}
				/>
			) : null}

			{screen === "booking" ? (
				<ConsignmentBookingForm
					onBack={() => setScreen("catalog")}
					onBooked={(booking) => setSessionBookings((current) => [booking, ...current])}
					onOpenBalance={() => setScreen("balance")}
				/>
			) : null}

			{screen === "balance" ? <ConsignmentBalance onBack={() => setScreen("catalog")} /> : null}

			{screen === "offers" ? (
				<section className="subpage-section marketplace-section">
					<p className="eyebrow">CHỢ KÝ GỬI · ĐỀ NGHỊ GIÁ</p>
					<div className="subpage-title-row marketplace-detail-heading">
						<div>
							<h1>Chấp nhận đề nghị giá ký gửi</h1>
							<p>Xác nhận mức giá Film Lab đề xuất để mở bán thiết bị của bạn lên chợ.</p>
						</div>
						<Button type="button" variant="outline" onClick={() => setScreen("catalog")}>
							<ArrowLeft data-icon="inline-start" /> Quay lại
						</Button>
					</div>

					<form
						onSubmit={(event) => void handleAcceptOffer(event)}
						className="mt-4 grid gap-4 rounded-xl border border-border bg-surface p-5"
					>
						<div className="flex items-center gap-2 font-semibold">
							<Handshake className="size-4 text-brand" aria-hidden="true" />
							<span>Nhập mã đề nghị giá từ Film Lab</span>
						</div>
						<InlineMessage tone="info">
							Hãy đảm bảo bạn đã cấu hình Tài khoản nhận tiền trước khi chấp nhận đề nghị giá ký gửi.
						</InlineMessage>
						<label className="grid gap-1 text-sm">
							<span>Mã đề nghị giá (Offer ID)</span>
							<Input
								type="number"
								min={1}
								step={1}
								inputMode="numeric"
								required
								value={offerIdInput}
								onChange={(event) => setOfferIdInput(event.target.value)}
								placeholder="Ví dụ: 105"
							/>
						</label>
						{offerError ? <InlineMessage tone="error">{offerError}</InlineMessage> : null}
						{acceptedOffer ? (
							<InlineMessage tone="success">
								<span className="inline-flex items-center gap-1.5">
									<CheckCircle2 className="size-4" aria-hidden="true" />
									Đã chấp nhận đề nghị #{acceptedOffer.id} với mức giá {formatMoney(acceptedOffer.priceVnd)} (Trạng
									thái: {acceptedOffer.itemStatus || acceptedOffer.status}).
								</span>
							</InlineMessage>
						) : null}
						<div className="flex flex-wrap justify-end gap-2">
							<Button type="button" variant="outline" onClick={() => setScreen("balance")}>
								Kiểm tra tài khoản ngân hàng
							</Button>
							<Button type="submit" disabled={acceptingOffer}>
								{acceptingOffer ? "Đang xác nhận…" : "Chấp nhận đề nghị giá"}
							</Button>
						</div>
					</form>

					{sessionBookings.length ? (
						<div className="mt-6 space-y-2">
							<h2 className="text-sm font-semibold">Lịch hẹn vừa tạo trong phiên</h2>
							<ul className="grid gap-2">
								{sessionBookings.map((booking) => (
									<li
										key={booking.id}
										className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-sm"
									>
										<div>
											<strong>{booking.bookingCode}</strong> · {booking.item?.itemName || `Booking #${booking.id}`}
											<p className="text-xs text-muted-foreground">
												Khung giờ: {formatDate(booking.slotStartAt)}
											</p>
										</div>
										<span className="rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs">
											{booking.status}
										</span>
									</li>
								))}
							</ul>
						</div>
					) : null}
				</section>
			) : null}
		</div>
	);
}
