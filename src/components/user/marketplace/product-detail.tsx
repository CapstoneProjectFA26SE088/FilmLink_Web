"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowLeft,
	Camera,
	CheckCircle2,
	CreditCard,
	ExternalLink,
	Maximize2,
	RefreshCw,
	ShieldCheck,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaLightboxDialog, type MediaLightboxItem } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { ReportContentButton } from "@/components/shared/feedback/report-content-dialog";
import { useUserWorkspace } from "@/components/user/user-workspace";
import {
	CONDITION_CHECK_LABELS,
	CONDITION_RESULT_LABELS,
	CONSIGNMENT_GRADE_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	CONSIGNMENT_SALE_STATUS_LABELS,
	consignmentApi,
	consignmentQueryKeys,
	mapConsignmentErrorMessage,
	type ConsignmentListingDetail,
	type ConsignmentSale,
} from "@/lib/consignment-api";
import { formatDate, formatMoney } from "@/lib/format";
import { isSafeHttpUrl } from "@/lib/photographer-api";

export function MarketplaceProductDetail({
	listingId,
	initialListing,
}: {
	listingId: number;
	initialListing?: ConsignmentListingDetail | null;
}) {
	const queryClient = useQueryClient();
	const { account, accountLoaded } = useUserWorkspace();
	const [createdSale, setCreatedSale] = useState<ConsignmentSale | null>(null);
	const [photoIndex, setPhotoIndex] = useState(0);
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
	const [tab, setTab] = useState<"returns" | "lab">("returns");
	const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
	const [purchasing, setPurchasing] = useState(false);
	const [purchaseError, setPurchaseError] = useState<string | null>(null);

	const listingQuery = useQuery({
		queryKey: consignmentQueryKeys.listing(listingId),
		queryFn: () => consignmentApi.listing(listingId),
		initialData: initialListing ?? undefined,
		enabled: createdSale === null,
	});

	const txCode = createdSale?.paymentLink?.transactionCode ?? "";
	const paymentStatusQuery = useQuery({
		queryKey: consignmentQueryKeys.paymentByCode(txCode),
		queryFn: () => consignmentApi.paymentByCode(txCode),
		enabled: Boolean(txCode),
		refetchOnWindowFocus: true,
		refetchOnReconnect: true,
		refetchInterval: (query) => (query.state.data?.status === "SUCCEEDED" ? false : 5_000),
	});

	const listing = listingQuery.data ?? initialListing ?? null;

	const lightboxItems: MediaLightboxItem[] = useMemo(() => {
		const rawPhotos = listing?.conditionReport.photos ?? [];
		return rawPhotos.map((photo, index) => ({
			src: photo.downloadUrl ?? null,
			alt: `${listing?.title ?? "Sản phẩm"} – Ảnh kiểm định ${index + 1}`,
			title: listing?.title ?? "Ảnh kiểm định kỹ thuật",
			meta: `Ảnh ${index + 1}/${rawPhotos.length}`,
		}));
	}, [listing]);

	if (!listing) {
		return (
			<section className="subpage-section marketplace-section marketplace-detail-page">
				<Link href="/marketplace" className={buttonVariants({ variant: "outline" })}>
					<ArrowLeft data-icon="inline-start" /> Quay lại chợ ký gửi
				</Link>
				{listingQuery.isLoading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải chi tiết sản phẩm…" />
				) : (
					<StatePanel
						variant="error"
						title="Không tìm thấy sản phẩm ký gửi"
						description={
							listingQuery.error
								? mapConsignmentErrorMessage(listingQuery.error)
								: "Sản phẩm đã được đặt mua hoặc không còn mở bán."
						}
						onRetry={() => void listingQuery.refetch()}
					/>
				)}
			</section>
		);
	}

	const photos = listing.conditionReport.photos;
	const activePhoto = photos[photoIndex] ?? photos[0] ?? null;

	async function handlePurchase() {
		if (purchasing || createdSale || !listing || !listing.isPickupAtLab) return;
		setPurchasing(true);
		setPurchaseError(null);
		try {
			const returnUrl =
				typeof window !== "undefined"
					? `${window.location.origin}/payments/vnpay-return`
					: undefined;
			const sale = await consignmentApi.createPurchase(listing.id, {
				idempotencyKey,
				paymentMethod: "ONLINE",
				handoverMethod: "PICKUP_AT_LAB",
				...(returnUrl ? { returnUrl } : {}),
			});
			setCreatedSale(sale);
			void queryClient.invalidateQueries({ queryKey: consignmentQueryKeys.listingsRoot });
			void queryClient.invalidateQueries({ queryKey: ["consignment-sales"] });
		} catch (cause) {
			setPurchaseError(mapConsignmentErrorMessage(cause));
			setIdempotencyKey(crypto.randomUUID());
		} finally {
			setPurchasing(false);
		}
	}

	const checkoutUrl =
		createdSale?.paymentLink?.paymentUrl && isSafeHttpUrl(createdSale.paymentLink.paymentUrl)
			? createdSale.paymentLink.paymentUrl
			: null;
	const paymentSettled = paymentStatusQuery.data?.status === "SUCCEEDED";

	const tabContent = {
		returns: (
			<>
				<h2>Chính sách kiểm tra &amp; hoàn trả</h2>
				<p>
					Người mua kiểm tra ngoại quan và kỹ thuật sản phẩm trực tiếp cùng nhân viên Film Lab khi nhận hàng tại quầy,
					hoặc theo thời hạn hoàn trả quy định nếu phát hiện sai lệch so với biên bản kiểm định.
				</p>
			</>
		),
		lab: (
			<>
				<h2>Film Lab lưu giữ &amp; kiểm định</h2>
				<p>
					<strong>{listing.labName || `Film Lab #${listing.filmLabId}`}</strong>
					{listing.labAddress ? ` · ${listing.labAddress}` : ""}
				</p>
			</>
		),
	};

	const statusLabel = listing.status === "ON_SALE" ? "Đang mở bán" : listing.status;
	const requiresLoginForCheckout = accountLoaded && !account;

	return (
		<section className="subpage-section marketplace-section marketplace-detail-page">
			<p className="eyebrow">CHỢ KÝ GỬI · CHI TIẾT SẢN PHẨM</p>
			<div className="subpage-title-row marketplace-detail-heading">
				<div>
					<h1>{listing.title}</h1>
					<p>Kiểm định và lưu giữ bởi {listing.labName || `Lab #${listing.filmLabId}`}</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{account ? <ReportContentButton targetType="CONSIGNMENT_LISTING" targetId={listing.id} /> : null}
					<Link href="/marketplace" className={buttonVariants({ variant: "outline" })}>
						<ArrowLeft data-icon="inline-start" /> Quay lại chợ
					</Link>
				</div>
			</div>

			<div className="marketplace-product-detail">
				<div className="flex flex-col gap-3">
					<button
						type="button"
						disabled={!activePhoto}
						onClick={() => activePhoto && setLightboxIndex(photoIndex)}
						className="marketplace-product-image relative w-full overflow-hidden text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
						aria-label={activePhoto ? `Phóng to ảnh ${photoIndex + 1} của ${listing.title}` : listing.title}
					>
						<SignedMediaImage
							src={activePhoto?.downloadUrl ?? null}
							alt={listing.title}
							className="absolute inset-0"
							imgClassName="object-contain"
							sizes="(max-width: 760px) 100vw, 480px"
							fallback={<Camera aria-hidden="true" />}
							onRefreshUrl={() => {
								if (!createdSale) void listingQuery.refetch();
							}}
						/>
						{activePhoto?.downloadUrl ? (
							<span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm">
								<Maximize2 className="size-3.5" aria-hidden="true" />
								Phóng to
							</span>
						) : null}
					</button>
					{photos.length > 1 ? (
						<div className="flex flex-wrap gap-2">
							{photos.map((photo, index) => (
								<button
									type="button"
									key={photo.id}
									onClick={() => setPhotoIndex(index)}
									className={`relative flex size-16 items-center justify-center overflow-hidden rounded-lg border bg-surface-muted ${
										index === photoIndex ? "border-brand ring-2 ring-ring" : "border-border"
									}`}
									aria-label={`Ảnh kiểm định ${index + 1}`}
								>
									<SignedMediaImage
										src={photo.downloadUrl}
										alt=""
										decorative
										className="absolute inset-0"
										sizes="64px"
										fallback={
											<Camera
												className="size-4 text-muted-foreground/55"
												aria-hidden="true"
											/>
										}
									/>
								</button>
							))}
						</div>
					) : null}
				</div>

				<div className="marketplace-product-summary">
					<span className="status-pill">
						{statusLabel}
						{listing.conditionReport.overallGrade ? ` · Hạng ${listing.conditionReport.overallGrade}` : ""}
					</span>
					<h2>{listing.itemName}</h2>
					<strong className="marketplace-product-price">{formatMoney(listing.priceVnd)}</strong>
					<p>
						<ShieldCheck aria-hidden="true" /> Đã được {listing.labName || "Film Lab"} kiểm định
					</p>

					{createdSale ? (
						<div className="mt-3 flex flex-col gap-3 rounded-xl border border-border bg-surface-muted p-4 text-sm">
							<div className="flex items-center gap-2 font-semibold text-success">
								<CheckCircle2 className="size-4" aria-hidden="true" />
								<span>Đã tạo giao dịch mua {createdSale.saleCode}</span>
							</div>
							<div className="grid gap-1 text-xs text-muted-foreground">
								<span>Mã giao dịch ký gửi (#sale): {createdSale.id}</span>
								<span>Tổng thanh toán: {formatMoney(createdSale.totalVnd)}</span>
								<span>Hạn thanh toán: {formatDate(createdSale.paymentDueAt)}</span>
								<span>
									Trạng thái:{" "}
									{paymentSettled
										? `Đã thanh toán thành công (giao dịch #${createdSale.id})`
										: CONSIGNMENT_SALE_STATUS_LABELS[createdSale.status] ?? createdSale.status}
								</span>
							</div>
							{checkoutUrl && !paymentSettled ? (
								<div className="flex flex-wrap gap-2">
									<Button
										type="button"
										onClick={() => window.open(checkoutUrl, "_blank", "noopener,noreferrer")}
									>
										<CreditCard className="size-4" aria-hidden="true" /> Thanh toán qua VNPay
										<ExternalLink className="size-3.5" aria-hidden="true" />
									</Button>
									<Button
										type="button"
										variant="outline"
										disabled={paymentStatusQuery.isFetching}
										onClick={() => void paymentStatusQuery.refetch()}
									>
										<RefreshCw
											className={`size-4 ${paymentStatusQuery.isFetching ? "animate-spin" : ""}`}
											aria-hidden="true"
										/>
										Kiểm tra thanh toán
									</Button>
								</div>
							) : null}
						</div>
					) : (
						<div className="mt-3 flex flex-col gap-3">
							<div className="grid gap-2 rounded-xl border border-border bg-surface-muted p-3 text-sm">
								<div className="flex items-center justify-between gap-2">
									<span className="text-muted-foreground">Hình thức nhận hàng</span>
									<strong className="font-medium text-foreground">Nhận trực tiếp tại Film Lab</strong>
								</div>
								<div className="flex items-center justify-between gap-2">
									<span className="text-muted-foreground">Phương thức thanh toán</span>
									<strong className="font-medium text-foreground">Thanh toán trực tuyến qua VNPay</strong>
								</div>
								<p className="m-0 text-xs text-muted-foreground">
									Đơn ký gửi hiện áp dụng thanh toán trực tuyến qua VNPay và kiểm tra, nhận thiết bị trực tiếp tại Film Lab.
								</p>
							</div>

							{!listing.isPickupAtLab ? (
								<InlineMessage tone="warning">
									Sản phẩm này chưa bật chế độ nhận trực tiếp tại Film Lab nên tạm thời chưa thể đặt mua.
								</InlineMessage>
							) : null}

							{purchaseError ? <InlineMessage tone="error">{purchaseError}</InlineMessage> : null}

							{requiresLoginForCheckout ? (
								<Link
									href={`/login?next=/marketplace/${listing.id}`}
									className={buttonVariants({ size: "default" })}
								>
									Đăng nhập để đặt mua
								</Link>
							) : (
								<Button
									type="button"
									disabled={purchasing || listing.status !== "ON_SALE" || !listing.isPickupAtLab}
									onClick={() => void handlePurchase()}
								>
									{purchasing
										? "Đang tạo đơn mua…"
										: listing.status === "ON_SALE"
											? "Đặt mua & Thanh toán VNPay"
											: "Sản phẩm hiện không mở bán"}
								</Button>
							)}
						</div>
					)}
				</div>
			</div>

			<section className="marketplace-tab-panel mb-6" aria-label="Báo cáo kiểm định kỹ thuật">
				<h2>Báo cáo kiểm định kỹ thuật</h2>
				<p>{listing.description}</p>
				<dl className="marketplace-condition-list">
					<div>
						<dt>Xếp loại</dt>
						<dd>
							{(listing.conditionReport.overallGrade &&
								CONSIGNMENT_GRADE_LABELS[listing.conditionReport.overallGrade]) ||
								listing.conditionReport.overallGrade ||
								"—"}
						</dd>
					</div>
					<div>
						<dt>Loại thiết bị</dt>
						<dd>{CONSIGNMENT_ITEM_TYPE_LABELS[listing.itemType] || listing.itemType}</dd>
					</div>
					<div>
						<dt>Ngày kiểm định</dt>
						<dd>{formatDate(listing.conditionReport.inspectedAt)}</dd>
					</div>
					{listing.conditionReport.filmExpiryDate ? (
						<div>
							<dt>Hạn sử dụng phim</dt>
							<dd>{listing.conditionReport.filmExpiryDate}</dd>
						</div>
					) : null}
				</dl>
				{listing.conditionReport.checks.length ? (
					<ul className="mt-3 grid gap-2 sm:grid-cols-2">
						{listing.conditionReport.checks.map((check) => (
							<li
								key={check.checkCode}
								className="flex items-start justify-between gap-2 rounded-lg border border-border bg-surface p-2.5 text-sm"
							>
								<div>
									<strong className="font-medium">
										{CONDITION_CHECK_LABELS[check.checkCode] || check.checkCode}
									</strong>
									{check.note ? <p className="text-xs text-muted-foreground">{check.note}</p> : null}
								</div>
								<span className="shrink-0 rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs">
									{CONDITION_RESULT_LABELS[check.result] || check.result}
								</span>
							</li>
						))}
					</ul>
				) : null}
			</section>

			<div className="marketplace-tabs" role="tablist" aria-label="Thông tin sản phẩm">
				<button
					type="button"
					role="tab"
					id="marketplace-returns-tab"
					aria-controls="marketplace-tab-panel"
					aria-selected={tab === "returns"}
					onClick={() => setTab("returns")}
				>
					Chính sách trả hàng
				</button>
				<button
					type="button"
					role="tab"
					id="marketplace-lab-tab"
					aria-controls="marketplace-tab-panel"
					aria-selected={tab === "lab"}
					onClick={() => setTab("lab")}
				>
					Thông tin lab
				</button>
			</div>
			<div
				className="marketplace-tab-panel"
				id="marketplace-tab-panel"
				role="tabpanel"
				aria-labelledby={`marketplace-${tab}-tab`}
				tabIndex={0}
			>
				{tabContent[tab]}
			</div>

			<MediaLightboxDialog
				items={lightboxItems}
				activeIndex={lightboxIndex}
				fallbackTitle={listing.title}
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
				onRefreshUrl={() => {
					if (!createdSale) void listingQuery.refetch();
				}}
			/>
		</section>
	);
}
