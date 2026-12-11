"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	Aperture,
	CalendarPlus,
	Camera,
	CheckCircle2,
	Clock,
	Film,
	Handshake,
	PackageSearch,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ConsignmentItemReviewBody } from "@/components/user/marketplace/consignment-item-review-body";
import {
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	consignmentApi,
	consignmentQueryKeys,
	fetchSellerItemsByStatuses,
	mapConsignmentErrorMessage,
	type PriceOffer,
} from "@/lib/consignment-api";
import { getOfferDeadlineState } from "@/lib/consignment-hub";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const PENDING_OFFER_STATUSES = [
	"AWAITING_SELLER_CONFIRMATION",
	"NEGOTIATING",
] as const;

const ITEM_TYPE_ICONS: Record<string, typeof Camera> = {
	CAMERA_BODY: Camera,
	LENS: Aperture,
	FILM: Film,
};

export function ConsignmentOfferAcceptPanel({
	initialItemId = null,
}: {
	initialItemId?: number | null;
}) {
	const [pickedItemId, setPickedItemId] = useState<number | null>(initialItemId);
	const [recentAccepted, setRecentAccepted] = useState<PriceOffer | null>(null);

	const pendingItemsQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerPendingOffers,
		queryFn: () => fetchSellerItemsByStatuses(PENDING_OFFER_STATUSES, 50),
		staleTime: 20_000,
	});

	const payoutAccountQuery = useQuery({
		queryKey: consignmentQueryKeys.payoutAccount,
		queryFn: () => consignmentApi.getPayoutAccount(),
		staleTime: 60_000,
	});

	const pendingItems = pendingItemsQuery.data ?? [];
	const selectedItemId =
		pendingItems.find((item) => item.id === pickedItemId)?.id ??
		pendingItems.find((item) => item.id === initialItemId)?.id ??
		pendingItems[0]?.id ??
		null;

	const detailQuery = useQuery({
		queryKey: consignmentQueryKeys.sellerItemDetail(selectedItemId ?? 0),
		queryFn: () => consignmentApi.sellerItem(selectedItemId ?? 0),
		enabled: selectedItemId !== null && selectedItemId > 0,
	});

	return (
		<section className="flex flex-col gap-5">
			<div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
				<div className="flex items-start gap-3">
					<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
						<Handshake className="size-5" aria-hidden="true" />
					</span>
					<div>
						<h2 className="text-xl font-semibold text-foreground">
							Duyệt giá đề xuất ký gửi
						</h2>
						<p className="mt-0.5 text-[15px] text-text-secondary">
							Giá đề xuất từ Film Lab kèm biên bản kiểm định, ảnh thực tế và thời hạn phản hồi.
						</p>
					</div>
				</div>

				{pendingItems.length > 0 ? (
					<span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[13px] font-semibold text-amber-800 dark:text-amber-200 tabular-nums">
						{pendingItems.length} thiết bị chờ duyệt giá
					</span>
				) : null}
			</div>

			{recentAccepted ? (
				<InlineMessage tone="success">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="inline-flex items-center gap-1.5">
							<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
							Đã chấp nhận đề nghị giá #{recentAccepted.id} với mức giá{" "}
							<strong className="whitespace-nowrap tabular-nums">
								{formatMoney(recentAccepted.priceVnd)}
							</strong>
							.
						</span>
						<Link
							href="/marketplace/my-hub/items"
							className="font-semibold underline whitespace-nowrap"
						>
							Xem tại Thiết bị đang gửi
						</Link>
					</div>
				</InlineMessage>
			) : null}

			{pendingItemsQuery.isLoading ? (
				<StatePanel
					variant="loading"
					rows={4}
					label="Đang tải danh sách thiết bị có đề xuất giá chờ duyệt…"
				/>
			) : pendingItemsQuery.error ? (
				<StatePanel
					variant="error"
					title="Không tải được danh sách đề xuất giá"
					description={mapConsignmentErrorMessage(pendingItemsQuery.error)}
					onRetry={() => void pendingItemsQuery.refetch()}
				/>
			) : pendingItems.length === 0 ? (
				<StatePanel
					variant="empty"
					icon={Handshake}
					title="Hiện chưa có đề xuất giá nào chờ bạn duyệt"
					description="Khi Film Lab hoàn tất kiểm định và gửi mức giá đề xuất, thiết bị sẽ tự động hiển thị tại đây để bạn đối chiếu và xác nhận."
					action={
						<div className="flex flex-wrap items-center justify-center gap-2">
							<Link
								href="/marketplace/my-hub/items"
								className={buttonVariants({ variant: "outline", className: "rounded-full px-5" })}
							>
								<PackageSearch className="size-4" aria-hidden="true" />
								Xem thiết bị đang gửi
							</Link>
							<Link
								href="/marketplace/my-hub/booking"
								className={buttonVariants({ className: "rounded-full px-5" })}
							>
								<CalendarPlus className="size-4" aria-hidden="true" />
								Đặt lịch ký gửi mới
							</Link>
						</div>
					}
				/>
			) : (
				<div className="grid gap-5 lg:grid-cols-[330px_minmax(0,1fr)] items-start">
					{/* Master List */}
					<aside aria-label="Thiết bị đang chờ duyệt giá" className="grid gap-2.5">
						<p className="text-[13px] font-semibold uppercase tracking-wider text-text-muted">
							Chọn thiết bị ({pendingItems.length})
						</p>
						<div className="grid gap-2.5">
							{pendingItems.map((item) => {
								const TypeIcon = ITEM_TYPE_ICONS[item.itemType] ?? Camera;
								const isSelected = item.id === selectedItemId;
								const deadline = item.pendingOffer
									? getOfferDeadlineState(item.pendingOffer.responseDueAt)
									: null;
								const proposedPrice = item.pendingOffer?.priceVnd ?? null;

								return (
									<button
										key={item.id}
										type="button"
										onClick={() => setPickedItemId(item.id)}
										aria-current={isSelected ? "true" : undefined}
										className={cn(
											"grid gap-2 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
											isSelected
												? "border-brand bg-brand-soft/35 shadow-xs"
												: "border-border bg-surface hover:border-brand/50 hover:bg-surface-muted/40",
										)}
									>
										<div className="flex items-start justify-between gap-2">
											<span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-text-secondary">
												<TypeIcon className="size-4 text-brand" aria-hidden="true" />
												{CONSIGNMENT_ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}
											</span>
											{item.grade ? (
												<span className="inline-flex items-center rounded border border-border bg-surface px-2 py-0.5 text-xs font-semibold text-foreground">
													Hạng {item.grade}
												</span>
											) : null}
										</div>

										<p className="text-[15px] font-semibold text-foreground leading-snug">
											{item.itemName}
										</p>
										<p className="text-[13px] text-text-secondary">
											{item.labName ?? `Lab #${item.filmLabId ?? "—"}`} ·{" "}
											{CONSIGNMENT_ITEM_STATUS_LABELS[item.status] ?? item.status}
										</p>

										<div className="grid grid-cols-2 gap-2 border-t border-border pt-2 text-[13px]">
											<div>
												<span className="text-xs text-text-secondary">Mong muốn</span>
												<p className="font-mono font-medium text-foreground whitespace-nowrap tabular-nums">
													{formatMoney(item.desiredPriceVnd)}
												</p>
											</div>
											<div>
												<span className="text-xs text-text-secondary">Lab đề xuất</span>
												<p className="font-mono font-semibold text-brand whitespace-nowrap tabular-nums">
													{formatMoney(proposedPrice)}
												</p>
											</div>
										</div>

										{deadline ? (
											<div
												className={cn(
													"inline-flex items-center gap-1 text-xs font-medium tabular-nums",
													deadline.expired
														? "text-destructive"
														: deadline.urgent
															? "text-amber-700 dark:text-amber-300"
															: "text-text-secondary",
												)}
											>
												<Clock className="size-3 shrink-0" aria-hidden="true" />
												<span>{deadline.remainingLabel}</span>
											</div>
										) : null}
									</button>
								);
							})}
						</div>
					</aside>

					{/* Inline Detail Review Pane */}
					<div className="min-w-0">
						{detailQuery.isLoading ? (
							<StatePanel
								variant="loading"
								rows={5}
								label="Đang tải biên bản kiểm định và ảnh thực tế…"
							/>
						) : detailQuery.error ? (
							<StatePanel
								variant="error"
								title="Không tải được chi tiết đề xuất giá"
								description={mapConsignmentErrorMessage(detailQuery.error)}
								onRetry={() => void detailQuery.refetch()}
							/>
						) : detailQuery.data ? (
							<ConsignmentItemReviewBody
								detail={detailQuery.data}
								payoutAccount={payoutAccountQuery.data}
								payoutAccountLoading={payoutAccountQuery.isLoading}
								onRefreshDetail={() => void detailQuery.refetch()}
								onAcceptSuccess={(offer) => setRecentAccepted(offer)}
							/>
						) : null}
					</div>
				</div>
			)}
		</section>
	);
}
