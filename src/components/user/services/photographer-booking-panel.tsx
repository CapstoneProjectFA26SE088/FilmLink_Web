"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { AddressFields } from "@/components/shared/address/address-fields";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { handoverMethodLabel, paymentMethodLabel } from "@/components/shared/status/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isFilmStockCompatibleWithProcess } from "@/lib/film-stock-compatibility";
import { formatDate, formatMoney } from "@/lib/format";
import {
	PhotographerApiError,
	errorMessage,
	photographerApi,
	type ConfirmedProfileInput,
	type FilmLab,
	type FilmStock,
	type OrderPayload,
	type OrderPaymentMethod,
	type OrderQuote,
	type PrintLineDraftInput,
	type RollDraft,
	type ServicePackage,
} from "@/lib/photographer-api";
import { MAX_EXPOSURES, defaultExposures, estimateRoll, filmStockName, formatStops } from "@/lib/roll-booking";
import { resolveTierUnitPrice } from "@/lib/scan-print-profile";
import { BookingPrintLines } from "./booking-print-lines";
import { BookingProfileAssistant } from "./booking-profile-assistant";
import { BookingRollCard, type RollEntry } from "./booking-roll-card";
import styles from "./booking.module.css";

const MAX_ROLLS = 20;
const MACHINE_UNAVAILABLE_HINT = "Hãy chọn gói/khổ phim khác hoặc Film Lab khác.";
const NO_STOCKS: FilmStock[] = [];

/** Lỗi gắn với đúng bản khai báo lúc gửi: sửa bất kỳ chỗ nào là lỗi tự ẩn. */
type DraftError = { key: string; message: string; fieldId: string | null };

const emptyRoll = (pkg: ServicePackage): RollDraft => ({
	filmStockId: null,
	filmStockNameText: "",
	filmFormatId: pkg.filmFormat.id,
	exposureCount: defaultExposures(pkg.filmFormat.code),
	shootingIso: null,
	servicePackageId: pkg.id,
	servicePackageScanOptionId: null,
	pushPullStops: 0,
});

function isMachineUnavailable(cause: unknown) {
	return cause instanceof PhotographerApiError && cause.code === "ORDER_MACHINE_UNAVAILABLE";
}

function RadioCard({
	name,
	title,
	checked,
	onSelect,
	children,
}: {
	name: string;
	title: string;
	checked: boolean;
	onSelect: () => void;
	children: ReactNode;
}) {
	return (
		<label className={styles.radioCard}>
			<input type="radio" name={name} checked={checked} onChange={onSelect} />
			<span>
				<b>{title}</b>
				<small>{children}</small>
			</span>
		</label>
	);
}

export function PhotographerBookingPanel({
	lab,
	initialPackage,
	phone,
	onBack,
}: {
	lab: FilmLab;
	initialPackage: ServicePackage;
	phone?: string;
	onBack: () => void;
}) {
	const router = useRouter();
	const pageRef = useRef<HTMLElement>(null);
	const [rolls, setRolls] = useState<RollEntry[]>([{ key: "roll-0", draft: emptyRoll(initialPackage), stock: null }]);
	const [handover, setHandover] = useState<"SELF_DROP_OFF" | "PICKUP">("SELF_DROP_OFF");
	const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>("PAY_AT_LAB");
	const [pickup, setPickup] = useState({
		address: "",
		district: "",
		province: "",
		phone: phone || "",
		start: "",
		end: "",
	});
	const [specialRequest, setSpecialRequest] = useState("");
	const [printLines, setPrintLines] = useState<PrintLineDraftInput[]>([]);
	const [confirmedProfile, setConfirmedProfile] = useState<ConfirmedProfileInput | null>(null);
	const [quoteEntry, setQuoteEntry] = useState<{ key: string; data: OrderQuote; payload: OrderPayload } | null>(null);
	const [quotingKey, setQuotingKey] = useState<string | null>(null);
	const [creating, setCreating] = useState(false);
	const [createAttempted, setCreateAttempted] = useState(false);
	const [error, setError] = useState<DraftError | null>(null);
	// Bản khai báo bị backend từ chối với ORDER_MACHINE_UNAVAILABLE; sửa đơn thì khoá đổi và mở lại nút.
	const [machineBlockedKey, setMachineBlockedKey] = useState<string | null>(null);
	const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
	const nextRollKey = useRef(1);
	const latestQuoteKey = useRef<string | null>(null);
	const createInFlight = useRef(false);

	const stocksQuery = useQuery({
		queryKey: ["film-stocks", "all"],
		queryFn: () => photographerApi.filmStocks(""),
		staleTime: 10 * 60 * 1000,
	});

	const packageOf = (roll: RollDraft) =>
		lab.packages.find((item) => item.id === roll.servicePackageId) ?? initialPackage;

	const payload = useMemo<OrderPayload>(() => {
		const isPickup = handover === "PICKUP";
		return {
			idempotencyKey: null,
			filmLabId: lab.id,
			serviceTier: "STANDARD",
			filmHandoverMethod: handover,
			paymentMethod,
			specialRequest: specialRequest.trim() || null,
			customerAddressLine: isPickup ? pickup.address.trim() || null : null,
			customerDistrict: isPickup ? pickup.district.trim() || null : null,
			customerProvince: isPickup ? pickup.province.trim() || null : null,
			customerPhone: isPickup ? pickup.phone.trim() || null : null,
			pickupWindowStartAt: isPickup && pickup.start ? new Date(pickup.start).toISOString() : null,
			pickupWindowEndAt: isPickup && pickup.end ? new Date(pickup.end).toISOString() : null,
			rolls: rolls.map(({ draft }) => ({
				...draft,
				filmStockNameText: draft.filmStockId ? null : draft.filmStockNameText?.trim() || null,
			})),
			printLines: printLines.length ? printLines : null,
		};
	}, [handover, lab.id, paymentMethod, pickup, printLines, rolls, specialRequest]);

	const materialKey = useMemo(() => JSON.stringify(payload), [payload]);
	const currentQuote = quoteEntry?.key === materialKey ? quoteEntry : null;
	const quote = currentQuote?.data ?? null;
	const quoting = quotingKey === materialKey;
	const machineBlocked = machineBlockedKey === materialKey;
	const visibleError = error?.key === materialKey ? error : null;
	const fieldError = (fieldId: string) => (visibleError?.fieldId === fieldId ? visibleError.message : undefined);

	// Vùng cuộn là .user-main, không phải cửa sổ, nên Next không tự đưa về đầu trang.
	useEffect(() => {
		pageRef.current?.scrollIntoView({ block: "start" });
	}, []);

	function changeRoll(key: string, patch: Partial<RollDraft>, stock?: FilmStock | null) {
		setRolls((current) =>
			current.map((entry) =>
				entry.key === key
					? { ...entry, draft: { ...entry.draft, ...patch }, stock: stock === undefined ? entry.stock : stock }
					: entry,
			),
		);
	}

	function appendRoll(draft: RollDraft, stock: FilmStock | null) {
		const key = `roll-${nextRollKey.current++}`;
		setRolls((current) => [...current, { key, draft, stock }]);
		requestAnimationFrame(() => document.getElementById(`${key}-title`)?.focus());
	}

	function removeRoll(index: number) {
		const removed = index + 1;
		setRolls((current) => current.filter((_, itemIndex) => itemIndex !== index));
		setPrintLines((current) =>
			current.map((line) => {
				if (line.rollSequence == null || line.rollSequence < removed) return line;
				return { ...line, rollSequence: line.rollSequence === removed ? null : line.rollSequence - 1 };
			}),
		);
	}

	function validateDraft(): { fieldId: string; message: string } | null {
		for (const { key, draft, stock } of rolls) {
			const pkg = packageOf(draft);
			if (!draft.filmStockId && !draft.filmStockNameText?.trim()) {
				return { fieldId: `${key}-film`, message: "Cho lab biết đây là phim gì. Gõ tên in trên vỏ cuộn." };
			}
			if (stock && !isFilmStockCompatibleWithProcess(stock, pkg.filmProcess.id)) {
				return {
					fieldId: `${key}-film`,
					message: `Phim này không tráng được bằng quy trình ${pkg.filmProcess.displayName}. Đổi gói hoặc đổi phim.`,
				};
			}
			if (!Number.isInteger(draft.exposureCount) || draft.exposureCount < 1 || draft.exposureCount > MAX_EXPOSURES) {
				return { fieldId: `${key}-exposures`, message: `Nhập số nguyên từ 1 đến ${MAX_EXPOSURES}.` };
			}
			const iso = draft.shootingIso;
			if (iso != null && (!Number.isInteger(iso) || iso < 1 || iso > 12800)) {
				return { fieldId: `${key}-iso`, message: "Nhập số nguyên từ 1 đến 12.800, hoặc để trống." };
			}
		}
		if (handover === "PICKUP") {
			if (!pickup.province.trim()) {
				return { fieldId: "pickup-address-province", message: "Chọn tỉnh/thành để lab đến lấy phim." };
			}
			if (!pickup.district.trim()) {
				return { fieldId: "pickup-address-ward", message: "Chọn phường/xã để lab đến lấy phim." };
			}
			if (!pickup.address.trim()) {
				return { fieldId: "pickup-address-line", message: "Nhập số nhà, tên đường để lab đến lấy phim." };
			}
			const phoneLength = pickup.phone.trim().length;
			if (phoneLength < 9 || phoneLength > 15) {
				return { fieldId: "pickup-phone", message: "Số điện thoại phải dài từ 9 đến 15 ký tự." };
			}
			if (!pickup.start) return { fieldId: "pickup-start", message: "Chọn giờ sớm nhất lab có thể đến." };
			if (!pickup.end || new Date(pickup.end) <= new Date(pickup.start)) {
				return { fieldId: "pickup-end", message: "Chọn giờ kết thúc sau giờ bắt đầu." };
			}
		}
		return null;
	}

	async function getQuote() {
		if (createAttempted) return;
		const requestPayload = structuredClone(payload);
		const requestKey = materialKey;
		const invalid = validateDraft();
		if (invalid) {
			setError({ key: requestKey, ...invalid });
			document.getElementById(invalid.fieldId)?.focus();
			return;
		}
		latestQuoteKey.current = requestKey;
		setQuotingKey(requestKey);
		setError(null);
		setMachineBlockedKey(null);
		try {
			const result = await photographerApi.quote(requestPayload);
			if (latestQuoteKey.current === requestKey) {
				setQuoteEntry({ key: requestKey, data: result, payload: requestPayload });
			}
		} catch (cause) {
			if (latestQuoteKey.current === requestKey) {
				const blocked = isMachineUnavailable(cause);
				if (blocked) setMachineBlockedKey(requestKey);
				setError({
					key: requestKey,
					fieldId: null,
					message: blocked ? `${errorMessage(cause)} ${MACHINE_UNAVAILABLE_HINT}` : errorMessage(cause),
				});
			}
		} finally {
			setQuotingKey((current) => (current === requestKey ? null : current));
		}
	}

	async function submit() {
		if (!currentQuote || createInFlight.current) return;
		createInFlight.current = true;
		setCreateAttempted(true);
		setCreating(true);
		setError(null);
		const fail = (message: string) => setError({ key: currentQuote.key, fieldId: null, message });
		try {
			const order = await photographerApi.createOrder({
				...currentQuote.payload,
				profile: confirmedProfile,
				idempotencyKey,
			});
			router.replace(`/orders/${order.id}?created=1`);
		} catch (cause) {
			createInFlight.current = false;
			setCreating(false);
			if (cause instanceof PhotographerApiError && [400, 422].includes(cause.status)) {
				setCreateAttempted(false);
				setQuoteEntry(null);
				setIdempotencyKey(crypto.randomUUID());
				if (isMachineUnavailable(cause)) {
					setMachineBlockedKey(currentQuote.key);
					fail(`${errorMessage(cause)} ${MACHINE_UNAVAILABLE_HINT}`);
				} else {
					fail(`${errorMessage(cause)} Kiểm tra thông tin và lấy lại báo giá.`);
				}
			} else {
				fail(`${errorMessage(cause)} Hãy thử lại cùng đơn để tránh tạo trùng.`);
			}
		}
	}

	// Trước khi có báo giá thì tính theo bảng giá của lab; có rồi thì chỉ hiện số backend trả về.
	const rollPrices = rolls.map(
		({ draft }, index) => quote?.rolls[index]?.rollPriceVnd ?? estimateRoll(packageOf(draft), draft).total,
	);
	const printPrices = printLines.map((line, index) => {
		const size = lab.printPrices.find((item) => item.printSizeId === line.printSizeId);
		const unitPrice = size ? resolveTierUnitPrice(size.tiers, line.quantity) : null;
		return {
			name: size?.displayName ?? "Ảnh in",
			amount: quote?.printLines[index]?.amountVnd ?? (unitPrice ?? 0) * line.quantity,
		};
	});
	const total =
		quote?.estimatedTotalVnd ??
		rollPrices.reduce((sum, price) => sum + price, 0) + printPrices.reduce((sum, line) => sum + line.amount, 0);
	const labAddress = [lab.addressLine, lab.district, lab.province].filter(Boolean).join(", ");
	const addressError = visibleError?.fieldId?.startsWith("pickup-address") ? visibleError.message : null;

	const pickupField = (name: "phone" | "start" | "end", label: string, type: string) => {
		const id = `pickup-${name}`;
		const message = fieldError(id);
		return (
			<div className={styles.field}>
				<label htmlFor={id}>{label}</label>
				<Input
					id={id}
					type={type}
					value={pickup[name]}
					aria-invalid={message ? true : undefined}
					aria-describedby={message ? `${id}-error` : undefined}
					onChange={(event) => setPickup((current) => ({ ...current, [name]: event.target.value }))}
				/>
				{message ? (
					<p id={`${id}-error`} role="alert" className={styles.error}>
						{message}
					</p>
				) : null}
			</div>
		);
	};

	return (
		<section ref={pageRef} className={styles.page}>
			<Button variant="ghost" className={styles.back} disabled={creating} onClick={onBack}>
				<ArrowLeft data-icon="inline-start" aria-hidden="true" /> {lab.labName}
			</Button>
			<header className={styles.heading}>
				<h1>Khai báo cuộn phim</h1>
				<p>Ghi theo vỏ cuộn. Lab dựa vào đây để tráng đúng quy trình.</p>
			</header>

			<div className={styles.layout}>
				<fieldset className={styles.form} disabled={createAttempted}>
					<legend className="sr-only">Thông tin đơn tráng phim</legend>

					<section aria-label="Các cuộn phim" className={styles.rolls}>
						{rolls.map((entry, index) => (
							<BookingRollCard
								key={entry.key}
								entry={entry}
								number={index + 1}
								pkg={packageOf(entry.draft)}
								packages={lab.packages}
								stocks={stocksQuery.data ?? NO_STOCKS}
								stocksFailed={stocksQuery.isError}
								disabled={createAttempted}
								canDuplicate={rolls.length < MAX_ROLLS}
								fieldError={fieldError}
								onChange={(patch, stock) => changeRoll(entry.key, patch, stock)}
								onDuplicate={() => appendRoll({ ...entry.draft }, entry.stock)}
								onRemove={rolls.length > 1 ? () => removeRoll(index) : undefined}
							/>
						))}
						<button
							type="button"
							className={styles.addRoll}
							disabled={rolls.length >= MAX_ROLLS}
							onClick={() => appendRoll(emptyRoll(packageOf(rolls[rolls.length - 1].draft)), null)}
						>
							<Plus aria-hidden="true" />
							{rolls.length >= MAX_ROLLS ? `Đã đủ ${MAX_ROLLS} cuộn cho một đơn` : "Thêm cuộn"}
						</button>
					</section>

					<BookingPrintLines
						lab={lab}
						rollCount={rolls.length}
						lines={printLines}
						disabled={createAttempted}
						onChange={setPrintLines}
					/>

					<BookingProfileAssistant
						labId={lab.id}
						value={confirmedProfile}
						disabled={createAttempted}
						onChange={setConfirmedProfile}
					/>

					<section className={styles.section}>
						<h2 id="handover-heading">Đưa phim đến lab</h2>
						<div role="radiogroup" aria-labelledby="handover-heading" className={styles.radioCards}>
							<RadioCard
								name="film-handover"
								title={handoverMethodLabel("SELF_DROP_OFF")}
								checked={handover === "SELF_DROP_OFF"}
								onSelect={() => setHandover("SELF_DROP_OFF")}
							>
								{labAddress || "Lab chưa cập nhật địa chỉ."}
							</RadioCard>
							<RadioCard
								name="film-handover"
								title="Nhờ lab đến lấy"
								checked={handover === "PICKUP"}
								onSelect={() => setHandover("PICKUP")}
							>
								Lab nhận yêu cầu và tự hẹn với bạn. FPT-Film chưa điều phối tài xế.
							</RadioCard>
						</div>
						{handover === "PICKUP" ? (
							<div className={styles.grid}>
								<AddressFields
									idPrefix="pickup-address"
									required={false}
									disabled={createAttempted}
									labelClassName={styles.addressField}
									wideClassName={styles.wide}
									value={{ addressLine: pickup.address, district: pickup.district, province: pickup.province }}
									onChange={(next) =>
										setPickup((current) => ({
											...current,
											address: next.addressLine,
											district: next.district,
											province: next.province,
										}))
									}
								/>
								{addressError ? (
									<p role="alert" className={`${styles.error} ${styles.wide}`}>
										{addressError}
									</p>
								) : null}
								<div className={styles.pickupRow}>
									{pickupField("phone", "Số điện thoại", "tel")}
									{pickupField("start", "Lấy từ", "datetime-local")}
									{pickupField("end", "Đến", "datetime-local")}
								</div>
							</div>
						) : null}
					</section>

					<section className={styles.section}>
						<h2 id="payment-heading">Thanh toán</h2>
						<div role="radiogroup" aria-labelledby="payment-heading" className={styles.radioCards}>
							<RadioCard
								name="payment-method"
								title={paymentMethodLabel("PAY_AT_LAB")}
								checked={paymentMethod === "PAY_AT_LAB"}
								onSelect={() => setPaymentMethod("PAY_AT_LAB")}
							>
								Trả trực tiếp cho lab.
							</RadioCard>
							<RadioCard
								name="payment-method"
								title="VNPay"
								checked={paymentMethod === "ONLINE"}
								onSelect={() => setPaymentMethod("ONLINE")}
							>
								Trả trực tuyến trong trang đơn hàng, sau khi tạo đơn.
							</RadioCard>
						</div>
					</section>

					<section className={styles.section}>
						<h2>
							<label htmlFor="booking-special-request">Lời nhắn cho lab</label>
						</h2>
						<textarea
							id="booking-special-request"
							rows={3}
							maxLength={500}
							value={specialRequest}
							aria-describedby="booking-special-request-count"
							placeholder="Ví dụ: cuộn 2 bị kẹt, nhờ lab mở trong buồng tối"
							onChange={(event) => setSpecialRequest(event.target.value)}
						/>
						<p id="booking-special-request-count" className={styles.count}>
							{specialRequest.length}/500 ký tự
						</p>
					</section>
				</fieldset>

				<aside className={styles.summary} aria-labelledby="booking-summary-title">
					<h2 id="booking-summary-title">Đơn của bạn</h2>
					<ul>
						{rolls.map(({ key, draft, stock }, index) => {
							const pkg = packageOf(draft);
							const scan = pkg.scanOptions.find((option) => option.id === draft.servicePackageScanOptionId);
							const film = stock ? filmStockName(stock) : draft.filmStockNameText?.trim();
							return (
								<li key={key}>
									<span>
										<b>{film || `Cuộn ${index + 1}`}</b>
										<small>{pkg.packageName}</small>
										{scan ? <small>Scan {scan.resolutionLabel}</small> : null}
										{draft.pushPullStops ? (
											<small>
												{draft.pushPullStops > 0 ? "Push" : "Pull"} {formatStops(draft.pushPullStops)} stop
											</small>
										) : null}
									</span>
									<span>{formatMoney(rollPrices[index])}</span>
								</li>
							);
						})}
						{printLines.map((line, index) => (
							<li key={`print-${index}`}>
								<span>
									<b>In {printPrices[index].name}</b>
									<small>
										{line.quantity} tấm{line.rollSequence ? `, cuộn ${line.rollSequence}` : ""}
									</small>
								</span>
								<span>{formatMoney(printPrices[index].amount)}</span>
							</li>
						))}
						{quote?.deliveryFeeVnd ? (
							<li>
								<b>Phí giao nhận</b>
								<span>{formatMoney(quote.deliveryFeeVnd)}</span>
							</li>
						) : null}
					</ul>
					<div className={styles.total} aria-live="polite">
						<span>{quote ? "Tổng báo giá" : "Tạm tính"}</span>
						<strong>{formatMoney(total)}</strong>
						<p>
							{quote
								? `Dự kiến trả ${formatDate(quote.expectedReturnAt)}.`
								: "Lấy báo giá để chốt giá và biết ngày trả."}
						</p>
					</div>
					{visibleError && !visibleError.fieldId ? (
						<InlineMessage tone="error">{visibleError.message}</InlineMessage>
					) : null}
					{quote ? (
						<Button className={styles.submit} disabled={creating || machineBlocked} onClick={() => void submit()}>
							{creating ? "Đang tạo đơn…" : createAttempted ? "Thử lại cùng đơn" : "Tạo đơn"}
						</Button>
					) : (
						<Button
							className={styles.submit}
							disabled={quoting || createAttempted || machineBlocked}
							onClick={() => void getQuote()}
						>
							{quoting ? "Đang lấy báo giá…" : "Lấy báo giá"}
						</Button>
					)}
					<p className={styles.note}>Chưa hỗ trợ thu hộ (COD), làm nhanh và gửi phim qua bưu cục.</p>
				</aside>
			</div>
		</section>
	);
}
