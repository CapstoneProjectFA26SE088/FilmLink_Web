"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	AlertTriangle,
	Building2,
	CheckCircle2,
	Clock,
	ExternalLink,
	Handshake,
	Landmark,
	ShieldCheck,
	Sparkles,
	XCircle,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { ConsignmentOfferTimeline } from "@/components/shared/consignment/consignment-offer-timeline";
import { OfferResponseActions } from "@/components/shared/consignment/offer-response-actions";
import {
	CONDITION_CHECK_LABELS,
	CONDITION_CONCLUSION_LABELS,
	CONDITION_RESULT_LABELS,
	CONSIGNMENT_CLOSING_REASON_LABELS,
	CONSIGNMENT_GRADE_LABELS,
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	CONSIGNMENT_LISTING_STATUS_LABELS,
	CONSIGNMENT_SALE_STATUS_LABELS,
	computeConsignmentSplitPreview,
	consignmentApi,
	consignmentQueryKeys,
	mapConsignmentErrorMessage,
	type ConsignmentItemDetail,
	type PayoutAccount,
	type PriceOffer,
} from "@/lib/consignment-api";
import { getOfferDeadlineState } from "@/lib/consignment-hub";
import { formatDate, formatDateOnly, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type ConsignmentItemReviewBodyProps = {
	detail: ConsignmentItemDetail;
	payoutAccount: PayoutAccount | null | undefined;
	payoutAccountLoading?: boolean;
	onRefreshDetail: () => void;
	onAcceptSuccess?: (offer: PriceOffer) => void;
};

const CHECK_BADGE_CLASSES: Record<string, string> = {
	PASS: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
	DEFECTIVE: "border-destructive/30 bg-destructive/10 text-destructive",
	NOT_CHECKABLE: "border-border bg-surface-muted text-text-secondary",
};

export function ConsignmentItemReviewBody({
	detail,
	payoutAccount,
	payoutAccountLoading = false,
	onRefreshDetail,
	onAcceptSuccess,
}: ConsignmentItemReviewBodyProps) {
	const queryClient = useQueryClient();
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

	const acceptMutation = useMutation({
		mutationFn: (offerId: number) => consignmentApi.acceptOffer(offerId),
		onSuccess: (result) => {
			void queryClient.invalidateQueries({ queryKey: ["consignments"] });
			void queryClient.invalidateQueries({ queryKey: ["me"] });
			void queryClient.invalidateQueries({
				queryKey: consignmentQueryKeys.sellerItemDetail(detail.item.id),
			});
			onAcceptSuccess?.(result);
		},
	});

	const { item, conditionReport, offers } = detail;
	const pendingOffer =
		offers.find((offer) => offer.status === "PENDING") ??
		(item.pendingOffer
			? {
					id: item.pendingOffer.id,
					consignmentItemId: item.id,
					itemStatus: item.status,
					agreedPriceVnd: item.agreedPriceVnd,
					purpose: "INITIAL",
					roundNumber: item.pendingOffer.roundNumber,
					offeredByParty: item.pendingOffer.offeredByParty,
					offeredByAccountId: item.filmLabId ?? item.id,
					priceVnd: item.pendingOffer.priceVnd,
					justification: item.pendingOffer.justification,
					status: "PENDING",
					responseDueAt: item.pendingOffer.responseDueAt,
					respondedAt: null,
					createdAt: item.pendingOffer.responseDueAt,
				}
			: null);

	/** Only an offer from the lab waits on the seller; the seller's own counter waits on the lab. */
	const awaitingSeller = pendingOffer?.offeredByParty === "LAB";

	function afterResponse() {
		void queryClient.invalidateQueries({ queryKey: ["consignments"] });
		void queryClient.invalidateQueries({ queryKey: consignmentQueryKeys.sellerItemDetail(detail.item.id) });
		onRefreshDetail();
	}

	async function respond(action: () => Promise<unknown>) {
		try {
			await action();
		} catch (cause) {
			throw new Error(mapConsignmentErrorMessage(cause));
		}
		afterResponse();
	}

	const deadline = pendingOffer ? getOfferDeadlineState(pendingOffer.responseDueAt) : null;
	const offerSplitPreview = pendingOffer
		? computeConsignmentSplitPreview(pendingOffer.priceVnd)
		: null;

	const sortedPhotos = [...(conditionReport?.photos ?? [])].sort(
		(a, b) => a.displayOrder - b.displayOrder,
	);
	const lightboxItems = sortedPhotos.map((photo, index) => ({
		src: photo.downloadUrl ?? null,
		alt: `Ảnh kiểm định ${index + 1}`,
		title: conditionReport?.correctedItemName ?? item.itemName,
		meta: `Ảnh ${index + 1}/${sortedPhotos.length}`,
	}));

	const listingStatus = item.listingStatus ?? item.listing?.status ?? null;
	const effectiveGrade = conditionReport?.overallGrade ?? item.grade;
	const correctedItemName =
		conditionReport?.correctedItemName &&
		conditionReport.correctedItemName.trim() !== item.itemName.trim()
			? conditionReport.correctedItemName
			: null;

	return (
		<div className="grid gap-4 text-[15px]">
			{/* Item Header Summary */}
			<section className="grid gap-3 rounded-xl border border-border bg-surface-muted/60 p-4">
				<div className="flex flex-wrap items-start justify-between gap-2">
					<div className="grid gap-1">
						<div className="flex flex-wrap items-center gap-2">
							<span className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-text-secondary">
								{CONSIGNMENT_ITEM_TYPE_LABELS[item.itemType] ?? item.itemType}
							</span>
							{effectiveGrade ? (
								<span className="inline-flex items-center rounded-md border border-brand/30 bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
									{CONSIGNMENT_GRADE_LABELS[effectiveGrade] ?? `Hạng ${effectiveGrade}`}
								</span>
							) : null}
							<span className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground">
								{CONSIGNMENT_ITEM_STATUS_LABELS[item.status] ?? item.status}
							</span>
						</div>

						<h3 className="mt-1 text-lg font-semibold text-foreground">
							{item.itemName}
						</h3>
						{correctedItemName ? (
							<p className="text-[13px] text-brand font-medium">
								Tên sau kiểm định tại Lab: {correctedItemName}
							</p>
						) : null}
					</div>

					{item.listingId ? (
						<Link
							href={`/marketplace/${item.listingId}`}
							className={buttonVariants({ variant: "outline", size: "sm" })}
						>
							<ExternalLink className="size-3.5" aria-hidden="true" />
							<span>Xem tin đang mở bán</span>
						</Link>
					) : null}
				</div>

				<div className="grid gap-3 border-t border-border pt-3 text-[13px] sm:grid-cols-2">
					<div className="flex items-start gap-2">
						<Building2 className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
						<div>
							<span className="text-text-secondary">Film Lab phụ trách</span>
							<p className="font-medium text-foreground">
								{item.labName ?? `Lab #${item.filmLabId ?? "—"}`}
							</p>
						</div>
					</div>
					<div>
						<span className="text-text-secondary">Mã thiết bị ký gửi</span>
						<p className="font-mono font-medium text-foreground tabular-nums">#{item.id}</p>
					</div>
					{item.collectionDueAt ? (
						<div className="sm:col-span-2 flex items-center gap-1.5 text-amber-700 dark:text-amber-300 tabular-nums">
							<Clock className="size-3.5 shrink-0" aria-hidden="true" />
							<span>Hạn nhận lại thiết bị tại Lab: {formatDate(item.collectionDueAt)}</span>
						</div>
					) : null}
				</div>

				{detail.sellerDescription ? (
					<div className="rounded-lg border border-border bg-surface p-3 text-[13px]">
						<p className="font-medium text-text-secondary">Mô tả bạn đã gửi khi đặt lịch</p>
						<p className="mt-1 text-foreground leading-relaxed">{detail.sellerDescription}</p>
					</div>
				) : null}

				{item.closingReason ? (
					<InlineMessage tone="warning">
						Lý do đóng hồ sơ:{" "}
						<strong>
							{CONSIGNMENT_CLOSING_REASON_LABELS[item.closingReason] ?? item.closingReason}
						</strong>
					</InlineMessage>
				) : null}

				{listingStatus || item.saleStatus || item.sellerPayoutVnd !== null ? (
					<div className="grid gap-2 rounded-lg border border-border bg-surface p-3 text-[13px] sm:grid-cols-3">
						<div>
							<span className="text-text-secondary">Tin đăng</span>
							<p className="mt-0.5 font-medium text-foreground">
								{listingStatus
									? (CONSIGNMENT_LISTING_STATUS_LABELS[listingStatus] ?? listingStatus)
									: "Chưa đăng bán"}
							</p>
						</div>
						<div>
							<span className="text-text-secondary">Đơn bán</span>
							<p className="mt-0.5 font-medium text-foreground">
								{item.saleStatus
									? (CONSIGNMENT_SALE_STATUS_LABELS[item.saleStatus] ?? item.saleStatus)
									: "Chưa có giao dịch"}
							</p>
						</div>
						<div>
							<span className="text-text-secondary">Chi trả cho người gửi</span>
							<p className="mt-0.5 font-mono font-semibold text-foreground whitespace-nowrap tabular-nums">
								{item.sellerPayoutVnd !== null ? formatMoney(item.sellerPayoutVnd) : "Chưa quyết toán"}
							</p>
						</div>
					</div>
				) : null}
			</section>

			{/* Pending Offer Decision Card */}
			{pendingOffer ? (
				<section className="grid gap-3 rounded-xl border-2 border-brand/40 bg-brand-soft/25 p-4">
					<div className="flex flex-wrap items-start justify-between gap-2">
						<div className="grid gap-1">
							<div className="flex flex-wrap items-center gap-2">
								<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
									<Handshake className="size-4 text-brand" aria-hidden="true" />
									Đề xuất giá #{pendingOffer.id} · Lần {pendingOffer.roundNumber}
								</span>
								<span className="font-mono text-base font-bold text-brand whitespace-nowrap tabular-nums">
									{formatMoney(pendingOffer.priceVnd)}
								</span>
							</div>
							{pendingOffer.justification ? (
								<p className="text-xs leading-relaxed text-foreground">
									{pendingOffer.justification}
								</p>
							) : null}
						</div>

						{deadline ? (
							<span
								className={cn(
									"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums",
									deadline.expired
										? "border-destructive/30 bg-destructive/10 text-destructive"
										: deadline.urgent
											? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
											: "border-brand/30 bg-surface text-brand",
								)}
							>
								<Clock className="size-3.5" aria-hidden="true" />
								<span>{deadline.remainingLabel}</span>
							</span>
						) : null}
					</div>

					<p className="text-xs text-text-secondary tabular-nums">
						Hạn phản hồi: {formatDate(pendingOffer.responseDueAt)}
					</p>

					{/* Payout Account Prerequisite Check */}
					{payoutAccountLoading ? (
						<div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-text-secondary">
							Đang kiểm tra Tài khoản nhận tiền…
						</div>
					) : payoutAccount ? (
						<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
							<span className="inline-flex items-center gap-1.5 font-medium">
								<Landmark className="size-4 shrink-0" aria-hidden="true" />
								Tài khoản nhận tiền đã sẵn sàng: {payoutAccount.bankName} · ••••
								{payoutAccount.bankAccountNumber.slice(-4)} ({payoutAccount.accountHolderName})
							</span>
							<Link href="/marketplace/my-hub/balance" className="underline hover:opacity-80">
								Cập nhật
							</Link>
						</div>
					) : (
						<InlineMessage tone="warning">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span>
									Bạn chưa cấu hình <strong>Tài khoản nhận tiền</strong>. Hãy bổ sung để tránh gián đoạn đối soát khi bán xong.
								</span>
								<Link
									href="/marketplace/my-hub/balance"
									className="font-semibold underline whitespace-nowrap"
								>
									Cấu hình ngay
								</Link>
							</div>
						</InlineMessage>
					)}

					{offerSplitPreview ? (
						<div className="grid gap-2 rounded-lg border border-border bg-surface p-3 text-xs sm:grid-cols-2">
							<div>
								<span className="text-text-secondary">Giá mở bán dự kiến</span>
								<p className="font-mono font-semibold text-foreground whitespace-nowrap tabular-nums">
									{formatMoney(offerSplitPreview.listedPriceVnd)}
								</p>
							</div>
							<div>
								<span className="text-text-secondary">Ước tính thực nhận</span>
								<p className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap tabular-nums">
									{formatMoney(offerSplitPreview.sellerNetVnd)}
								</p>
							</div>
							<div>
								<span className="text-text-secondary">
									Phí ký gửi Lab (~{offerSplitPreview.labFeeRatePct}% mặc định)
								</span>
								<p className="font-mono font-medium text-text-secondary whitespace-nowrap tabular-nums">
									-{formatMoney(offerSplitPreview.labFeeVnd)}
								</p>
							</div>
							<div>
								<span className="text-text-secondary">
									Hoa hồng nền tảng ({offerSplitPreview.commissionRatePct}%)
								</span>
								<p className="font-mono font-medium text-text-secondary whitespace-nowrap tabular-nums">
									-{formatMoney(offerSplitPreview.platformCommissionVnd)}
								</p>
							</div>
							<p className="col-span-full m-0 text-[11px] text-text-secondary">
								Số tiền thực nhận trên đây là ước tính tạm thời theo mức phí mặc định 10% (tỷ lệ thực tế theo cấu hình của Film Lab) và 5% hoa hồng nền tảng.
							</p>
						</div>
					) : null}

					{deadline?.expired ? (
						<InlineMessage tone="warning">
							Đề xuất giá này đã quá hạn phản hồi ({formatDate(pendingOffer.responseDueAt)}). Vui lòng liên hệ Film Lab để kiểm tra lại hồ sơ.
						</InlineMessage>
					) : null}

					{awaitingSeller ? (
						<OfferResponseActions
							currentPriceVnd={pendingOffer.priceVnd}
							justificationMin={1}
							justificationMax={500}
							disabled={acceptMutation.isPending || acceptMutation.isSuccess || Boolean(deadline?.expired)}
							onCounter={(input) => respond(() => consignmentApi.counterOffer(pendingOffer.id, input))}
							onReject={(reason) => respond(() => consignmentApi.rejectOffer(pendingOffer.id, reason || undefined))}
							acceptButton={
								<Button
									type="button"
									disabled={acceptMutation.isPending || Boolean(deadline?.expired) || acceptMutation.isSuccess}
									onClick={() => acceptMutation.mutate(pendingOffer.id)}
								>
									<CheckCircle2 className="size-4" aria-hidden="true" />
									<span>{acceptMutation.isPending ? "Đang xác nhận…" : "Chấp nhận đề nghị giá"}</span>
								</Button>
							}
						/>
					) : (
						<InlineMessage tone="info">
							Bạn đã gửi đề xuất giá này. Film Lab sẽ chấp nhận, đề xuất lại hoặc từ chối trước hạn phản hồi.
						</InlineMessage>
					)}
					<p className="m-0 text-xs text-text-secondary">
						Từ chối sẽ kết thúc thương lượng; bạn đến Film Lab nhận lại thiết bị trước hạn nhận lại.
					</p>

					{acceptMutation.error ? (
						<InlineMessage tone="error">
							{mapConsignmentErrorMessage(acceptMutation.error)}
						</InlineMessage>
					) : null}

					{acceptMutation.isSuccess && acceptMutation.data ? (
						<InlineMessage tone="success">
							<span className="inline-flex items-center gap-1.5">
								<Sparkles className="size-4 shrink-0" aria-hidden="true" />
								Đã chốt giá{" "}
								<strong className="whitespace-nowrap tabular-nums">
									{formatMoney(acceptMutation.data.priceVnd)}
								</strong>{" "}
								thành công. Trạng thái mới:{" "}
								{CONSIGNMENT_ITEM_STATUS_LABELS[
									acceptMutation.data.itemStatus ?? "READY_TO_LIST"
								] ?? acceptMutation.data.itemStatus}
								.
							</span>
						</InlineMessage>
					) : null}
				</section>
			) : null}

			{/* Offer Negotiation Timeline & Price Comparison */}
			<ConsignmentOfferTimeline
				desiredPriceVnd={item.desiredPriceVnd}
				agreedPriceVnd={item.agreedPriceVnd}
				sellerPayoutVnd={item.sellerPayoutVnd}
				pendingOfferPriceVnd={pendingOffer?.priceVnd ?? null}
				offers={offers}
			/>

			{/* Lab Inspection Condition Report */}
			{conditionReport ? (
				<section className="grid gap-3 rounded-xl border border-border bg-surface p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="grid gap-0.5">
							<h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
								<ShieldCheck className="size-4 text-brand" aria-hidden="true" />
								<span>
									Biên bản kiểm định ·{" "}
									{CONDITION_CONCLUSION_LABELS[conditionReport.conclusion] ??
										conditionReport.conclusion}
								</span>
							</h3>
							<p className="text-[13px] text-text-secondary tabular-nums">
								Kiểm định lúc: {formatDate(conditionReport.inspectedAt)}
								{conditionReport.filmExpiryDate
									? ` · Hạn phim: ${formatDateOnly(conditionReport.filmExpiryDate)}`
									: ""}
							</p>
						</div>

						{conditionReport.overallGrade ? (
							<span className="inline-flex items-center rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-[13px] font-semibold text-brand">
								{CONSIGNMENT_GRADE_LABELS[conditionReport.overallGrade] ??
									`Hạng ${conditionReport.overallGrade}`}
							</span>
						) : null}
					</div>

					{conditionReport.declineReason ? (
						<InlineMessage tone="warning">
							<span className="inline-flex items-start gap-1.5">
								<XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
								<span>Lý do từ chối nhận ký gửi: {conditionReport.declineReason}</span>
							</span>
						</InlineMessage>
					) : null}

					{conditionReport.discrepancyNote ? (
						<div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[13px] text-amber-900 dark:text-amber-200">
							<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
							<div>
								<p className="font-semibold">Ghi chú chênh lệch tình trạng thực tế</p>
								<p className="mt-0.5 leading-relaxed">{conditionReport.discrepancyNote}</p>
							</div>
						</div>
					) : null}

					{conditionReport.checks.length > 0 ? (
						<ul className="grid gap-2 sm:grid-cols-2">
							{conditionReport.checks.map((check) => (
								<li
									key={check.checkCode}
									className="grid gap-1 rounded-lg border border-border bg-surface-muted/40 px-3 py-2 text-[13px]"
								>
									<div className="flex items-center justify-between gap-2">
										<span className="font-medium text-foreground">
											{CONDITION_CHECK_LABELS[check.checkCode] ?? check.checkCode}
										</span>
										<span
											className={cn(
												"inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
												CHECK_BADGE_CLASSES[check.result] ??
													"border-border bg-surface text-text-secondary",
											)}
										>
											{CONDITION_RESULT_LABELS[check.result] ?? check.result}
										</span>
									</div>
									{check.note ? (
										<p className="text-xs text-text-secondary">{check.note}</p>
									) : null}
								</li>
							))}
						</ul>
					) : null}

					{sortedPhotos.length > 0 ? (
						<div className="grid gap-2">
							<p className="text-[13px] font-medium text-text-secondary">
								Ảnh kiểm định thực tế ({sortedPhotos.length} ảnh — nhấn để phóng to)
							</p>
							<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
								{sortedPhotos.map((photo, index) => (
									<button
										type="button"
										key={photo.id}
										onClick={() => setLightboxIndex(index)}
										className="relative aspect-square overflow-hidden rounded-lg border border-border bg-surface-muted transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
										aria-label={`Phóng to ảnh kiểm định ${index + 1}`}
									>
										<SignedMediaImage
											src={photo.downloadUrl ?? null}
											alt={`Ảnh kiểm định ${index + 1}`}
											className="absolute inset-0"
											sizes="160px"
											onRefreshUrl={onRefreshDetail}
										/>
									</button>
								))}
							</div>
						</div>
					) : null}
				</section>
			) : (
				<div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-4 text-xs text-text-secondary">
					Thiết bị hiện chưa có biên bản kiểm định tại Film Lab.
				</div>
			)}

			<MediaLightboxDialog
				items={lightboxItems}
				activeIndex={lightboxIndex}
				fallbackTitle={correctedItemName ?? item.itemName}
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
				onRefreshUrl={onRefreshDetail}
			/>
		</div>
	);
}
