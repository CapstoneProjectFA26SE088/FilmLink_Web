"use client";

import { Clock, Coins, History } from "lucide-react";
import {
	PRICE_OFFER_PARTY_LABELS,
	PRICE_OFFER_PURPOSE_LABELS,
	PRICE_OFFER_STATUS_LABELS,
	type PriceOffer,
} from "@/lib/consignment-api";
import { getOfferDeadlineState } from "@/lib/consignment-hub";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type ConsignmentOfferTimelineProps = {
	desiredPriceVnd: number | null;
	agreedPriceVnd: number | null;
	sellerPayoutVnd?: number | null;
	pendingOfferPriceVnd?: number | null;
	offers: readonly PriceOffer[];
};

const OFFER_STATUS_CLASSES: Record<string, string> = {
	PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
	ACCEPTED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
	COUNTERED: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
	REJECTED: "border-destructive/30 bg-destructive/10 text-destructive",
	EXPIRED: "border-border bg-surface-muted text-text-secondary",
	WITHDRAWN: "border-border bg-surface-muted text-text-secondary",
};

export function ConsignmentOfferTimeline({
	desiredPriceVnd,
	agreedPriceVnd,
	sellerPayoutVnd = null,
	pendingOfferPriceVnd = null,
	offers,
}: ConsignmentOfferTimelineProps) {
	const sortedOffers = [...offers].sort((a, b) => {
		if (a.roundNumber !== b.roundNumber) return a.roundNumber - b.roundNumber;
		return a.id - b.id;
	});

	const activeOfferPrice =
		pendingOfferPriceVnd ??
		sortedOffers.find((offer) => offer.status === "PENDING")?.priceVnd ??
		sortedOffers[sortedOffers.length - 1]?.priceVnd ??
		null;

	return (
		<section className="grid gap-3 rounded-xl border border-border bg-surface p-4 text-[14px]">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
					<Coins className="size-4 text-brand" aria-hidden="true" />
					<span>Đối chiếu giá &amp; lịch sử đề xuất</span>
				</h3>
				<span className="text-[13px] font-medium text-text-secondary tabular-nums">
					{sortedOffers.length} vòng đề xuất
				</span>
			</div>

			<div className="grid gap-2.5 sm:grid-cols-3">
				<div className="rounded-lg border border-border bg-surface-muted p-3">
					<p className="text-[13px] text-text-secondary">Giá mong muốn</p>
					<p className="mt-1 font-mono text-[15px] font-semibold text-foreground whitespace-nowrap tabular-nums">
						{formatMoney(desiredPriceVnd)}
					</p>
				</div>
				<div className="rounded-lg border border-border bg-surface-muted p-3">
					<p className="text-[13px] text-text-secondary">Đề xuất gần nhất</p>
					<p className="mt-1 font-mono text-[15px] font-semibold text-brand whitespace-nowrap tabular-nums">
						{formatMoney(activeOfferPrice)}
					</p>
				</div>
				<div className="rounded-lg border border-border bg-surface-muted p-3">
					<p className="text-[13px] text-text-secondary">Giá đã chốt</p>
					<p className="mt-1 font-mono text-[15px] font-semibold text-foreground whitespace-nowrap tabular-nums">
						{agreedPriceVnd !== null ? formatMoney(agreedPriceVnd) : "Chưa chốt"}
					</p>
					{sellerPayoutVnd !== null ? (
						<p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300 whitespace-nowrap tabular-nums">
							Thực nhận: {formatMoney(sellerPayoutVnd)}
						</p>
					) : null}
				</div>
			</div>

			{sortedOffers.length === 0 ? (
				<div className="rounded-lg border border-dashed border-border bg-surface-muted/50 px-3 py-4 text-center text-[13px] text-text-secondary">
					Chưa có vòng đề xuất giá nào được ghi nhận cho thiết bị này.
				</div>
			) : (
				<ol className="relative grid gap-2.5 pl-4 before:absolute before:top-2 before:bottom-2 before:left-1.5 before:w-px before:bg-border">
					{sortedOffers.map((offer) => {
						const isPending = offer.status === "PENDING";
						const deadline = isPending ? getOfferDeadlineState(offer.responseDueAt) : null;
						const statusClass =
							OFFER_STATUS_CLASSES[offer.status] ??
							"border-border bg-surface-muted text-text-secondary";
						return (
							<li
								key={offer.id}
								className={cn(
									"relative rounded-lg border p-3.5 text-[13px] transition-colors",
									isPending
										? "border-brand/40 bg-brand-soft/30"
										: "border-border bg-surface-muted/40",
								)}
							>
								<span
									aria-hidden="true"
									className={cn(
										"absolute top-4 -left-[14px] size-2 rounded-full ring-2 ring-surface",
										isPending
											? "bg-brand"
											: offer.status === "ACCEPTED"
												? "bg-emerald-500"
												: "bg-border",
									)}
								/>

								<div className="flex flex-wrap items-start justify-between gap-2">
									<div className="flex flex-wrap items-center gap-1.5">
										<span className="inline-flex items-center gap-1 rounded bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-foreground border border-border tabular-nums">
											<History className="size-3.5 text-text-secondary" aria-hidden="true" />
											Lần #{offer.roundNumber}
										</span>
										<span className="font-medium text-foreground">
											{PRICE_OFFER_PARTY_LABELS[offer.offeredByParty] ?? offer.offeredByParty}
										</span>
										<span className="text-text-secondary">·</span>
										<span className="text-text-secondary">
											{PRICE_OFFER_PURPOSE_LABELS[offer.purpose] ?? offer.purpose}
										</span>
									</div>

									<div className="flex flex-wrap items-center gap-2">
										<span
											className={cn(
												"inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
												statusClass,
											)}
										>
											{PRICE_OFFER_STATUS_LABELS[offer.status] ?? offer.status}
										</span>
										<span className="font-mono text-[15px] font-semibold text-foreground whitespace-nowrap tabular-nums">
											{formatMoney(offer.priceVnd)}
										</span>
									</div>
								</div>

								{offer.justification ? (
									<p className="mt-2 text-[13px] leading-relaxed text-foreground">
										{offer.justification}
									</p>
								) : null}

								<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary tabular-nums">
									<span>Gửi lúc: {formatDate(offer.createdAt)}</span>
									{offer.respondedAt ? (
										<span>Phản hồi: {formatDate(offer.respondedAt)}</span>
									) : null}
									{isPending && deadline ? (
										<span
											className={cn(
												"inline-flex items-center gap-1 font-medium",
												deadline.expired
													? "text-destructive"
													: deadline.urgent
														? "text-amber-700 dark:text-amber-300"
														: "text-brand",
											)}
										>
											<Clock className="size-3" aria-hidden="true" />
											Hạn: {formatDate(offer.responseDueAt)} ({deadline.remainingLabel})
										</span>
									) : null}
								</div>
							</li>
						);
					})}
				</ol>
			)}
		</section>
	);
}
