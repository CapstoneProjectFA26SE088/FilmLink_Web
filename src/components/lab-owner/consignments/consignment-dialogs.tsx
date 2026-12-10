"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePicker } from "@/components/shared/feedback/file-picker";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { ResizableSideSheet } from "@/components/shared/feedback/resizable-side-sheet";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	CONDITION_CHECK_LABELS,
	CONDITION_RESULT_LABELS,
	CONSIGNMENT_ITEM_STATUS_LABELS,
	CONSIGNMENT_ITEM_TYPE_LABELS,
	computeConsignmentSplitPreview,
	mapConsignmentErrorMessage,
	validateConsignmentImages,
} from "@/lib/consignment-api";
import {
	createLabInitialOffer,
	fetchLabConsignmentItem,
	formatDate,
	formatMoney,
	publishLabListing,
	recordLabConditionReport,
	recordLabSaleHandover,
	type LabConsignmentItemDetail,
	type LabSaleSummary,
} from "@/lib/lab-owner-api";

const CHECK_CODES_BY_TYPE: Record<string, readonly string[]> = {
	CAMERA_BODY: ["SHUTTER", "LIGHT_METERING", "MIRROR", "BATTERY_COMPARTMENT", "LIGHT_SEALS", "FRAME_COUNTER"],
	LENS: ["FUNGUS", "SCRATCHES", "HAZE", "APERTURE", "FOCUS_RING", "MOUNT"],
	FILM: ["EXPIRY_DATE", "STORAGE_CONDITIONS", "FACTORY_SEAL"],
};

function ConditionReportForm({
	detail,
	onSuccess,
}: {
	detail: LabConsignmentItemDetail;
	onSuccess: () => void;
}) {
	const checkCodes = CHECK_CODES_BY_TYPE[detail.item.itemType] ?? [];
	const [conclusion, setConclusion] = useState<"ACCEPTED" | "DECLINED">("ACCEPTED");
	const [overallGrade, setOverallGrade] = useState<"A" | "B" | "C" | "D">("B");
	const [declineReason, setDeclineReason] = useState("");
	const [correctedItemName, setCorrectedItemName] = useState("");
	const [discrepancyNote, setDiscrepancyNote] = useState("");
	const [filmExpiryDate, setFilmExpiryDate] = useState("");
	const [checks, setChecks] = useState<Record<string, "PASS" | "DEFECTIVE" | "NOT_CHECKABLE">>(() =>
		Object.fromEntries(checkCodes.map((code) => [code, "PASS"])),
	);
	const [photos, setPhotos] = useState<File[]>([]);
	const [validationError, setValidationError] = useState<string | null>(null);

	const mutation = useMutation({
		mutationFn: (body: FormData) => recordLabConditionReport(detail.item.id, body),
		onSuccess,
	});

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setValidationError(null);
		const photoError = validateConsignmentImages(photos, conclusion === "ACCEPTED" ? 4 : 0, 20);
		if (photoError) {
			setValidationError(photoError);
			return;
		}
		if (conclusion === "DECLINED" && declineReason.trim().length < 20) {
			setValidationError("Lý do từ chối cần tối thiểu 20 ký tự.");
			return;
		}
		const payload = {
			conclusion,
			overallGrade: conclusion === "ACCEPTED" ? overallGrade : null,
			declineReason: conclusion === "DECLINED" ? declineReason.trim() : null,
			correctedItemName: correctedItemName.trim() || null,
			discrepancyNote: discrepancyNote.trim() || null,
			filmExpiryDate: detail.item.itemType === "FILM" && filmExpiryDate ? filmExpiryDate : null,
			checks: checkCodes.map((checkCode) => ({
				checkCode,
				result: checks[checkCode] ?? "PASS",
				note: null,
			})),
		};
		const formData = new FormData();
		formData.append("data", new File([JSON.stringify(payload)], "data.json", { type: "application/json" }));
		for (const file of photos) {
			formData.append("photos", file);
		}
		mutation.mutate(formData);
	}

	return (
		<form onSubmit={handleSubmit} className="grid gap-3 rounded-lg border border-border p-4 text-sm">
			<strong>Lập biên bản kiểm định thiết bị</strong>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="grid gap-1">
					<span>Kết luận kiểm định</span>
					<select
						className="marketplace-select"
						value={conclusion}
						onChange={(event) => setConclusion(event.target.value === "DECLINED" ? "DECLINED" : "ACCEPTED")}
					>
						<option value="ACCEPTED">Đạt kiểm định (ACCEPTED)</option>
						<option value="DECLINED">Từ chối nhận (DECLINED)</option>
					</select>
				</label>
				{conclusion === "ACCEPTED" ? (
					<label className="grid gap-1">
						<span>Xếp hạng tình trạng</span>
						<select
							className="marketplace-select"
							value={overallGrade}
							onChange={(event) => {
								const val = event.target.value;
								setOverallGrade(val === "A" || val === "C" || val === "D" ? val : "B");
							}}
						>
							<option value="A">Hạng A · Như mới</option>
							<option value="B">Hạng B · Rất đẹp</option>
							<option value="C">Hạng C · Khá</option>
							<option value="D">Hạng D · Có dấu thời gian</option>
						</select>
					</label>
				) : null}
			</div>

			{conclusion === "DECLINED" ? (
				<label className="grid gap-1">
					<span>Lý do từ chối (tối thiểu 20 ký tự)</span>
					<textarea
						className="marketplace-select min-h-20"
						required
						minLength={20}
						maxLength={500}
						value={declineReason}
						onChange={(event) => setDeclineReason(event.target.value)}
						placeholder="Mô tả lỗi kỹ thuật hoặc lý do không đạt kiểm định..."
					/>
				</label>
			) : null}

			{checkCodes.length ? (
				<div className="grid gap-2 sm:grid-cols-2">
					{checkCodes.map((code) => (
						<label key={code} className="flex items-center justify-between gap-2 rounded border border-border px-2.5 py-1.5 text-xs">
							<span>{CONDITION_CHECK_LABELS[code] ?? code}</span>
							<select
								className="rounded border border-input bg-surface px-1.5 py-1 text-xs"
								value={checks[code] ?? "PASS"}
								onChange={(event) =>
									setChecks((prev) => ({
										...prev,
										[code]:
											event.target.value === "DEFECTIVE" || event.target.value === "NOT_CHECKABLE"
												? event.target.value
												: "PASS",
									}))
								}
							>
								<option value="PASS">Đạt</option>
								<option value="DEFECTIVE">Có lỗi</option>
								<option value="NOT_CHECKABLE">Không k.tra được</option>
							</select>
						</label>
					))}
				</div>
			) : null}

			<div className="grid gap-3 sm:grid-cols-2">
				<label className="grid gap-1">
					<span>Tên hiệu chỉnh (tuỳ chọn)</span>
					<Input
						maxLength={150}
						value={correctedItemName}
						onChange={(event) => setCorrectedItemName(event.target.value)}
						placeholder="VD: Canon AE-1 Program + 50mm f/1.8"
					/>
				</label>
				{detail.item.itemType === "FILM" ? (
					<label className="grid gap-1">
						<span>Hạn sử dụng phim</span>
						<Input
							type="date"
							value={filmExpiryDate}
							onChange={(event) => setFilmExpiryDate(event.target.value)}
						/>
					</label>
				) : null}
			</div>

			<label className="grid gap-1">
				<span>Ghi chú sai lệch ngoại quan (tuỳ chọn)</span>
				<Input
					maxLength={1000}
					value={discrepancyNote}
					onChange={(event) => setDiscrepancyNote(event.target.value)}
					placeholder="Ghi nhận vết xước, bụi hoặc chi tiết cần lưu ý..."
				/>
			</label>

			<label className="grid gap-1">
				<span>
					Ảnh kiểm định thực tế ({conclusion === "ACCEPTED" ? "bắt buộc 4–20 ảnh" : "tối đa 20 ảnh"} JPG/PNG)
				</span>
				<FilePicker
					name="photos"
					multiple
					accept="image/jpeg,image/png"
					onChange={(event) => setPhotos(Array.from(event.target.files ?? []))}
				/>
			</label>

			{validationError ? <InlineMessage tone="error">{validationError}</InlineMessage> : null}
			{mutation.error ? (
				<InlineMessage tone="error">
					{mapConsignmentErrorMessage(mutation.error)}
				</InlineMessage>
			) : null}
			<div className="flex justify-end">
				<Button type="submit" disabled={mutation.isPending}>
					{mutation.isPending ? "Đang gửi biên bản…" : "Lưu biên bản kiểm định"}
				</Button>
			</div>
		</form>
	);
}

function CreateOfferForm({
	itemId,
	suggestedPriceVnd,
	labFeeRate,
	onSuccess,
}: {
	itemId: number;
	suggestedPriceVnd: number;
	labFeeRate: number;
	onSuccess: () => void;
}) {
	const [priceVnd, setPriceVnd] = useState(String(suggestedPriceVnd || 1_000_000));
	const [justification, setJustification] = useState("");
	const mutation = useMutation({
		mutationFn: () =>
			createLabInitialOffer(itemId, {
				priceVnd: Number(priceVnd),
				justification: justification.trim(),
			}),
		onSuccess,
	});
	const numericPrice = Number(priceVnd);
	const splitPreview =
		Number.isFinite(numericPrice) && numericPrice > 0
			? computeConsignmentSplitPreview(numericPrice, labFeeRate)
			: null;

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				mutation.mutate();
			}}
			className="grid gap-3 rounded-lg border border-border p-4 text-sm"
		>
			<strong>Gửi đề xuất giá bán lần đầu cho người bán</strong>
			<label className="grid gap-1">
				<span>Mức giá đề xuất (VNĐ)</span>
				<Input
					type="number"
					min={1}
					max={500_000_000}
					required
					value={priceVnd}
					onChange={(event) => setPriceVnd(event.target.value)}
				/>
			</label>
			{splitPreview ? (
				<div className="grid gap-1.5 rounded-md border border-border bg-surface-muted p-2.5 text-xs sm:grid-cols-3">
					<div>
						<span className="text-muted-foreground">Phí ký gửi Lab ({splitPreview.labFeeRatePct}%)</span>
						<p className="font-medium text-foreground">{formatMoney(splitPreview.labFeeVnd)}</p>
					</div>
					<div>
						<span className="text-muted-foreground">Hoa hồng nền tảng ({splitPreview.commissionRatePct}%)</span>
						<p className="font-medium text-foreground">{formatMoney(splitPreview.platformCommissionVnd)}</p>
					</div>
					<div>
						<span className="text-muted-foreground">Người bán thực nhận dự kiến</span>
						<p className="font-semibold text-foreground">{formatMoney(splitPreview.sellerNetVnd)}</p>
					</div>
				</div>
			) : null}
			<label className="grid gap-1">
				<span>Lập luận định giá (tối thiểu 20 ký tự)</span>
				<textarea
					className="marketplace-select min-h-20"
					required
					minLength={20}
					maxLength={1000}
					value={justification}
					onChange={(event) => setJustification(event.target.value)}
					placeholder="Giải thích tình trạng máy, hạng kiểm định và cơ sở định giá thị trường..."
				/>
			</label>
			{mutation.error ? (
				<InlineMessage tone="error">
					{mapConsignmentErrorMessage(mutation.error)}
				</InlineMessage>
			) : null}
			<div className="flex justify-end">
				<Button type="submit" disabled={mutation.isPending}>
					{mutation.isPending ? "Đang gửi…" : "Gửi đề xuất giá"}
				</Button>
			</div>
		</form>
	);
}

function PublishListingForm({
	itemId,
	defaultTitle,
	defaultDescription,
	onSuccess,
}: {
	itemId: number;
	defaultTitle: string;
	defaultDescription: string;
	onSuccess: () => void;
}) {
	const [title, setTitle] = useState(defaultTitle);
	const [description, setDescription] = useState(defaultDescription);
	const [isPickupAtLab, setIsPickupAtLab] = useState(true);
	const [isDeliveryAvailable, setIsDeliveryAvailable] = useState(false);

	const mutation = useMutation({
		mutationFn: () =>
			publishLabListing(itemId, {
				title: title.trim(),
				description: description.trim(),
				isPickupAtLab,
				isDeliveryAvailable,
			}),
		onSuccess,
	});

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				mutation.mutate();
			}}
			className="grid gap-3 rounded-lg border border-border p-4 text-sm"
		>
			<strong>Xuất bản tin đăng bán công khai</strong>
			<label className="grid gap-1">
				<span>Tiêu đề tin đăng (10–150 ký tự)</span>
				<Input
					required
					minLength={10}
					maxLength={150}
					value={title}
					onChange={(event) => setTitle(event.target.value)}
				/>
			</label>
			<label className="grid gap-1">
				<span>Mô tả chi tiết (50–3000 ký tự)</span>
				<textarea
					className="marketplace-select min-h-24"
					required
					minLength={50}
					maxLength={3000}
					value={description}
					onChange={(event) => setDescription(event.target.value)}
				/>
			</label>
			<div className="grid gap-2">
				<div className="flex flex-wrap gap-4">
					<label className="flex items-center gap-2">
						<input
							type="checkbox"
							checked={isPickupAtLab}
							onChange={(event) => setIsPickupAtLab(event.target.checked)}
						/>
						<span>Cho phép nhận tại Lab</span>
					</label>
					<label className="flex items-center gap-2 text-muted-foreground">
						<input
							type="checkbox"
							disabled
							checked={isDeliveryAvailable}
							onChange={(event) => setIsDeliveryAvailable(event.target.checked)}
						/>
						<span>Giao hàng tận nơi (tạm khóa)</span>
					</label>
				</div>
				<p className="m-0 text-xs text-muted-foreground">
					Hiện tại sàn ký gửi chỉ mở bàn giao trực tiếp tại quầy Film Lab; tùy chọn giao hàng tận nơi sẽ được kích hoạt trong bản cập nhật tiếp theo.
				</p>
			</div>
			{mutation.error ? (
				<InlineMessage tone="error">
					{mapConsignmentErrorMessage(mutation.error)}
				</InlineMessage>
			) : null}
			{!isPickupAtLab && !isDeliveryAvailable ? (
				<InlineMessage tone="warning">
					Vui lòng chọn nhận tại Lab để mở bán thiết bị.
				</InlineMessage>
			) : null}
			<div className="flex justify-end">
				<Button type="submit" disabled={mutation.isPending || (!isPickupAtLab && !isDeliveryAvailable)}>
					{mutation.isPending ? "Đang đăng bán…" : "Đăng bán lên chợ"}
				</Button>
			</div>
		</form>
	);
}

export function LabConsignmentItemDialog({
	itemId,
	labFeeRate = 10,
	onClose,
}: {
	itemId: number | null;
	labFeeRate?: number;
	onClose: () => void;
}) {
	const queryClient = useQueryClient();
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
	const detailQuery = useQuery({
		queryKey: ["lab", "consignments", "item", itemId],
		queryFn: () => fetchLabConsignmentItem(itemId ?? 0),
		enabled: itemId !== null && itemId > 0,
	});

	function refresh() {
		void queryClient.invalidateQueries({ queryKey: ["lab", "consignments"] });
		if (itemId) {
			void queryClient.invalidateQueries({ queryKey: ["lab", "consignments", "item", itemId] });
		}
	}

	const detail = detailQuery.data;
	const needsReport = detail?.item.status === "AWAITING_INSPECTION" && !detail.conditionReport;
	const needsInitialOffer =
		detail?.item.status === "AWAITING_INSPECTION" &&
		detail.conditionReport?.conclusion === "ACCEPTED" &&
		detail.offers.length === 0;
	const canPublish = detail?.item.status === "READY_TO_LIST";
	const conditionPhotos = detail?.conditionReport?.photos ?? [];
	const lightboxItems = conditionPhotos.map((photo, index) => ({
		src: photo.downloadUrl ?? null,
		alt: `Ảnh kiểm định ${index + 1}`,
		title: detail?.item.itemName ?? "Biên bản kiểm định",
		meta: `Ảnh ${index + 1}/${conditionPhotos.length}`,
	}));

	const itemStatusLabel = detail
		? CONSIGNMENT_ITEM_STATUS_LABELS[detail.item.status] ?? detail.item.status
		: null;

	return (
		<ResizableSideSheet
			open={itemId !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			title={detail ? `${detail.item.itemName} (#${detail.item.id})` : "Chi tiết thiết bị ký gửi"}
			description={
				detail
					? `${CONSIGNMENT_ITEM_TYPE_LABELS[detail.item.itemType] ?? detail.item.itemType} · Người gửi: ${detail.sellerName ?? `#${detail.item.sellerAccountId ?? "—"}`}`
					: "Kiểm định thiết bị, thương lượng giá và xuất bản tin đăng ký gửi."
			}
			headerBadge={
				itemStatusLabel ? (
					<span className="inline-flex items-center rounded-full border border-brand/25 bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand">
						{itemStatusLabel}
					</span>
				) : undefined
			}
		>

				{detailQuery.isLoading ? (
					<StatePanel variant="loading" rows={4} label="Đang tải thông tin kiểm định…" />
				) : detailQuery.error ? (
					<InlineMessage tone="error">
						{detailQuery.error instanceof Error ? detailQuery.error.message : "Không tải được chi tiết thiết bị."}
					</InlineMessage>
				) : detail ? (
					<div className="grid gap-4 text-sm">
						<div className="grid gap-2 rounded-lg border border-border bg-surface-muted p-3 sm:grid-cols-2">
							<div>
								<span className="text-xs text-muted-foreground">Người gửi</span>
								<p className="font-medium">
									{detail.sellerName ?? `#${detail.item.sellerAccountId ?? "—"}`}
									{detail.sellerPhone ? ` · ${detail.sellerPhone}` : ""}
								</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Loại &amp; Trạng thái</span>
								<p className="font-medium">
									{CONSIGNMENT_ITEM_TYPE_LABELS[detail.item.itemType] ?? detail.item.itemType} ·{" "}
									{CONSIGNMENT_ITEM_STATUS_LABELS[detail.item.status] ?? detail.item.status}
								</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Giá mong muốn</span>
								<p className="font-medium">{formatMoney(detail.item.desiredPriceVnd)}</p>
							</div>
							<div>
								<span className="text-xs text-muted-foreground">Giá thống nhất</span>
								<p className="font-medium">
									{detail.item.agreedPriceVnd ? formatMoney(detail.item.agreedPriceVnd) : "Chưa thống nhất"}
								</p>
							</div>
						</div>

						{detail.sellerDescription ? (
							<p className="rounded-lg border border-border p-3 text-xs text-muted-foreground">
								<strong>Mô tả người gửi:</strong> {detail.sellerDescription}
							</p>
						) : null}

						{needsReport ? <ConditionReportForm detail={detail} onSuccess={refresh} /> : null}
						{needsInitialOffer ? (
							<CreateOfferForm
								itemId={detail.item.id}
								suggestedPriceVnd={detail.item.desiredPriceVnd ?? 0}
								labFeeRate={labFeeRate}
								onSuccess={refresh}
							/>
						) : null}
						{canPublish ? (
							<PublishListingForm
								itemId={detail.item.id}
								defaultTitle={`${detail.conditionReport?.correctedItemName ?? detail.item.itemName} (Kiểm định Lab)`}
								defaultDescription={
									detail.sellerDescription && detail.sellerDescription.length >= 50
										? detail.sellerDescription
										: `Thiết bị ${detail.item.itemName} đã được Film Lab kiểm định kỹ thuật thực tế và đảm bảo tình trạng hoạt động đúng mô tả.`
								}
								onSuccess={refresh}
							/>
						) : null}

						{detail.conditionReport ? (
							<div className="grid gap-2 rounded-lg border border-border p-3">
								<div className="flex items-center justify-between">
									<strong>Biên bản kiểm định · {detail.conditionReport.conclusion}</strong>
									<span className="text-xs text-muted-foreground">
										{formatDate(detail.conditionReport.inspectedAt)}
									</span>
								</div>
								{detail.conditionReport.checks.length ? (
									<ul className="grid gap-1.5 sm:grid-cols-2">
										{detail.conditionReport.checks.map((check) => (
											<li key={check.checkCode} className="flex justify-between rounded border border-border px-2 py-1 text-xs">
												<span>{CONDITION_CHECK_LABELS[check.checkCode] ?? check.checkCode}</span>
												<strong>{CONDITION_RESULT_LABELS[check.result] ?? check.result}</strong>
											</li>
										))}
									</ul>
								) : null}
								{conditionPhotos.length ? (
									<div className="grid grid-cols-4 gap-2">
										{conditionPhotos.map((photo, index) => (
											<button
												type="button"
												key={photo.id}
												onClick={() => setLightboxIndex(index)}
												className="relative aspect-square overflow-hidden rounded border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
												aria-label={`Phóng to ảnh kiểm định ${index + 1}`}
											>
												<SignedMediaImage
													src={photo.downloadUrl}
													alt={`Ảnh ${photo.displayOrder}`}
													className="absolute inset-0"
													sizes="100px"
													onRefreshUrl={() => void detailQuery.refetch()}
												/>
											</button>
										))}
									</div>
								) : null}
							</div>
						) : null}
					</div>
				) : null}
			<MediaLightboxDialog
				items={lightboxItems}
				activeIndex={lightboxIndex}
				fallbackTitle={detail?.item.itemName ?? "Biên bản kiểm định"}
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
				onRefreshUrl={() => void detailQuery.refetch()}
			/>
		</ResizableSideSheet>
	);
}

export function LabSaleHandoverDialog({
	sale,
	onClose,
}: {
	sale: LabSaleSummary | null;
	onClose: () => void;
}) {
	const queryClient = useQueryClient();
	const [saleCode, setSaleCode] = useState("");
	const [note, setNote] = useState("");
	const [photos, setPhotos] = useState<File[]>([]);
	const [validationError, setValidationError] = useState<string | null>(null);

	const mutation = useMutation({
		mutationFn: (body: FormData) => recordLabSaleHandover(sale?.id ?? 0, body),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["lab", "consignments"] });
			onClose();
		},
	});

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!sale) return;
		const normalizedCode = saleCode.trim();
		if (!normalizedCode) {
			setValidationError("Vui lòng nhập mã đối chiếu đơn bán do người mua cung cấp tại quầy.");
			return;
		}
		if (normalizedCode.toLowerCase() !== sale.saleCode.trim().toLowerCase()) {
			setValidationError("Mã đối chiếu đơn bán không khớp với đơn hàng hiện tại.");
			return;
		}
		const photoError = validateConsignmentImages(photos, 2, 10);
		if (photoError) {
			setValidationError(photoError);
			return;
		}
		setValidationError(null);
		const formData = new FormData();
		const payload = {
			saleCode: normalizedCode,
			note: note.trim() || undefined,
		};
		formData.append("data", new File([JSON.stringify(payload)], "data.json", { type: "application/json" }));
		for (const file of photos) {
			formData.append("photos", file);
		}
		mutation.mutate(formData);
	}

	return (
		<ResizableSideSheet
			open={sale !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			title={sale ? `Bàn giao đơn ${sale.saleCode}` : "Xác nhận bàn giao"}
			description={
				sale
					? `${sale.itemName ?? "Thiết bị ký gửi"} · Người mua: ${sale.buyerName ?? `#${sale.buyerAccountId}`}`
					: "Đối chiếu mã đơn bán và tải ảnh bàn giao thiết bị tại quầy."
			}
			headerBadge={
				sale ? (
					<span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
						{formatMoney(sale.totalVnd)}
					</span>
				) : undefined
			}
		>
			{sale ? (
				<form onSubmit={handleSubmit} className="grid gap-3 text-sm">
					<p className="text-xs text-muted-foreground">
						Thiết bị: <strong>{sale.itemName ?? "Thiết bị ký gửi"}</strong> · Người mua: <strong>{sale.buyerName ?? `#${sale.buyerAccountId}`}</strong> ·{" "}
						{formatMoney(sale.totalVnd)}
					</p>
						<label className="grid gap-1">
							<span>Mã đối chiếu đơn bán (người mua cung cấp tại quầy)</span>
							<Input
								required
								maxLength={20}
								value={saleCode}
								onChange={(event) => setSaleCode(event.target.value)}
								placeholder="Nhập mã đơn bán để xác nhận người nhận"
							/>
						</label>
						<label className="grid gap-1">
							<span>Ghi chú bàn giao (tuỳ chọn)</span>
							<Input
								maxLength={500}
								value={note}
								onChange={(event) => setNote(event.target.value)}
								placeholder="Người mua đã kiểm tra ngoại quan và nhận đủ phụ kiện..."
							/>
						</label>
						<label className="grid gap-1">
							<span>Ảnh bàn giao tại quầy (2–10 ảnh JPG/PNG, tối đa 50 MB tổng)</span>
							<FilePicker
								name="photos"
								multiple
								accept="image/jpeg,image/png"
								onChange={(event) => setPhotos(Array.from(event.target.files ?? []))}
							/>
						</label>
						{validationError ? <InlineMessage tone="error">{validationError}</InlineMessage> : null}
						{mutation.error ? (
							<InlineMessage tone="error">
								{mapConsignmentErrorMessage(mutation.error)}
							</InlineMessage>
						) : null}
						<div className="flex justify-end gap-2">
							<Button type="button" variant="outline" onClick={onClose}>
								Đóng
							</Button>
							<Button type="submit" disabled={mutation.isPending}>
								{mutation.isPending ? "Đang lưu…" : "Hoàn tất bàn giao"}
							</Button>
						</div>
					</form>
			) : null}
		</ResizableSideSheet>
	);
}
