"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	handoverMethodLabel,
	paymentMethodLabel,
	serviceTierLabel,
} from "@/components/shared/status/labels";
import { formatDate, formatMoney } from "@/lib/format";
import { isFilmStockCompatibleWithProcess } from "@/lib/film-stock-compatibility";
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
import { BookingPrintLines } from "./booking-print-lines";
import { BookingProfileAssistant } from "./booking-profile-assistant";

function FilmStockPicker({
	rollNumber,
	processId,
	processName,
	selectedStock,
	disabled,
	onSelect,
}: {
	rollNumber: number;
	processId: number;
	processName: string;
	selectedStock: FilmStock | null;
	disabled: boolean;
	onSelect: (stock: FilmStock | null) => void;
}) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<FilmStock[]>([]);
	const [loadError, setLoadError] = useState(false);

	useEffect(() => {
		const trimmedQuery = query.trim();
		if (!trimmedQuery) return;

		let active = true;
		const timer = setTimeout(() => {
			void photographerApi
				.filmStocks(trimmedQuery)
				.then((stocks) => {
					if (!active) return;
					setResults(stocks);
					setLoadError(false);
				})
				.catch(() => {
					if (active) setLoadError(true);
				});
		}, 250);

		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [query]);

	const availableStocks = new Map(results.map((stock) => [stock.id, stock]));
	if (selectedStock) availableStocks.set(selectedStock.id, selectedStock);
	const incompatibleSelection = selectedStock
		? !isFilmStockCompatibleWithProcess(selectedStock, processId)
		: false;

	return (
		<>
			<label className="service-order-field">
				<span>Tìm dòng phim</span>
				<Input
					value={query}
					onChange={(event) => {
						setResults([]);
						setLoadError(false);
						setQuery(event.target.value);
					}}
					placeholder="Kodak, Portra..."
				/>
			</label>
			<div className="service-order-field">
				<span>Dòng phim trong danh mục</span>
				<StitchDropdown
					ariaLabel={`Dòng phim trong danh mục cuộn ${rollNumber}`}
					disabled={disabled}
					value={selectedStock ? String(selectedStock.id) : ""}
					onValueChange={(value) => {
						const stock = value ? availableStocks.get(Number(value)) : null;
						if (!stock || isFilmStockCompatibleWithProcess(stock, processId)) {
							onSelect(stock ?? null);
						}
					}}
					options={[
						{ value: "", label: "Không tìm thấy — nhập tự do" },
						...Array.from(availableStocks.values()).map((stock) => {
							const compatible = isFilmStockCompatibleWithProcess(stock, processId);
							return {
								value: String(stock.id),
								label: `${stock.manufacturer} ${stock.stockName}${compatible ? "" : ` — không khớp ${stock.defaultFilmProcessName || "quy trình"}`}`,
								disabled: !compatible,
							};
						}),
					]}
				/>
			</div>
			{incompatibleSelection ? (
				<InlineMessage tone="error" className="photographer-message">
					Cuộn {rollNumber}: dòng phim này dùng quy trình{" "}
					{selectedStock?.defaultFilmProcessName || "khác"} nhưng gói dịch vụ dùng {processName}. Hãy chọn phim
					tương thích để lấy báo giá.
				</InlineMessage>
			) : null}
			{loadError ? (
				<InlineMessage tone="warning" className="photographer-message">
					Không tải được danh sách dòng phim. Bạn vẫn có thể nhập tên dòng phim thủ công.
				</InlineMessage>
			) : null}
		</>
	);
}

const emptyRoll = (pkg: ServicePackage): RollDraft => ({
	filmStockId: null,
	filmStockNameText: "",
	filmFormatId: pkg.filmFormat.id,
	exposureCount: 36,
	shootingIso: null,
	servicePackageId: pkg.id,
	servicePackageScanOptionId: null,
	pushPullStops: 0,
});

const lowerFirst = (value: string) => value.charAt(0).toLowerCase() + value.slice(1);

function BookingField({
	label,
	value,
	onChange,
	type = "text",
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: string;
}) {
	return (
		<label className="service-order-field">
			<span>{label}</span>
			<Input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
		</label>
	);
}

const MACHINE_UNAVAILABLE_HINT = "Hãy chọn gói/khổ phim khác hoặc Film Lab khác.";

function isMachineUnavailable(cause: unknown) {
	return cause instanceof PhotographerApiError && cause.code === "ORDER_MACHINE_UNAVAILABLE";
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
	const [rolls, setRolls] = useState<RollDraft[]>([emptyRoll(initialPackage)]);
	const [rollKeys, setRollKeys] = useState(["roll-0"]);
	const [selectedStocks, setSelectedStocks] = useState<Record<string, FilmStock>>({});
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
	const [quoteEntry, setQuoteEntry] = useState<{
		key: string;
		data: OrderQuote;
		payload: OrderPayload;
	} | null>(null);
	const [pending, setPending] = useState(false);
	const [createAttempted, setCreateAttempted] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Key of the payload the backend rejected with ORDER_MACHINE_UNAVAILABLE; any edit changes the key and unblocks.
	const [machineBlockedKey, setMachineBlockedKey] = useState<string | null>(null);
	const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
	const nextRollKey = useRef(1);
	const quoteRequestSequence = useRef(0);
	const createInFlight = useRef(false);

	const packages = lab.packages;
	const payload = useMemo<OrderPayload>(
		() => ({
			idempotencyKey: null,
			filmLabId: lab.id,
			serviceTier: "STANDARD",
			filmHandoverMethod: handover,
			paymentMethod,
			specialRequest: specialRequest.trim() || null,
			customerAddressLine: handover === "PICKUP" ? pickup.address.trim() || null : null,
			customerDistrict: handover === "PICKUP" ? pickup.district.trim() || null : null,
			customerProvince: handover === "PICKUP" ? pickup.province.trim() || null : null,
			customerPhone: handover === "PICKUP" ? pickup.phone.trim() || null : null,
			pickupWindowStartAt:
				handover === "PICKUP" && pickup.start ? new Date(pickup.start).toISOString() : null,
			pickupWindowEndAt: handover === "PICKUP" && pickup.end ? new Date(pickup.end).toISOString() : null,
			rolls: rolls.map((roll) => ({
				...roll,
				filmStockNameText: roll.filmStockId ? null : roll.filmStockNameText?.trim() || null,
			})),
			printLines: printLines.length ? printLines : null,
		}),
		[handover, lab.id, paymentMethod, pickup, printLines, rolls, specialRequest],
	);

	const materialKey = useMemo(() => JSON.stringify(payload), [payload]);
	const quote = quoteEntry?.key === materialKey ? quoteEntry.data : null;
	const quotedPayload = quoteEntry?.key === materialKey ? quoteEntry.payload : null;
	const machineBlocked = machineBlockedKey === materialKey;

	useEffect(() => {
		quoteRequestSequence.current += 1;
	}, [materialKey]);

	function changeRoll(index: number, patch: Partial<RollDraft>) {
		setRolls((current) =>
			current.map((roll, rollIndex) => (rollIndex === index ? { ...roll, ...patch } : roll)),
		);
	}

	function selectPackage(index: number, id: number) {
		const pkg = packages.find((item) => item.id === id) || initialPackage;
		changeRoll(index, {
			servicePackageId: id,
			filmFormatId: pkg.filmFormat.id,
			servicePackageScanOptionId: null,
			pushPullStops: 0,
		});
	}

	function validateDraft() {
		if (rolls.length < 1 || rolls.length > 20) return "Đơn phải có từ 1 đến 20 cuộn.";
		for (const [index, roll] of payload.rolls.entries()) {
			const stock = selectedStocks[rollKeys[index]];
			const pkg = packages.find((item) => item.id === roll.servicePackageId);
			if ((!roll.filmStockId && !roll.filmStockNameText) || (roll.filmStockId && roll.filmStockNameText)) {
				return `Cuộn ${index + 1}: chọn một dòng phim hoặc nhập tên tự do.`;
			}
			if (roll.filmStockId) {
				if (stock?.id !== roll.filmStockId) {
					return `Cuộn ${index + 1}: hãy chọn lại dòng phim trong danh mục để kiểm tra quy trình.`;
				}
				if (pkg && !isFilmStockCompatibleWithProcess(stock, pkg.filmProcess.id)) {
					return `Cuộn ${index + 1}: dòng phim không tương thích với quy trình ${pkg.filmProcess.displayName}.`;
				}
			}
			if (!Number.isInteger(roll.exposureCount) || roll.exposureCount < 1 || roll.exposureCount > 40) {
				return `Cuộn ${index + 1}: số kiểu phải từ 1 đến 40.`;
			}
			if (
				roll.shootingIso != null &&
				(!Number.isInteger(roll.shootingIso) || roll.shootingIso < 1 || roll.shootingIso > 12800)
			) {
				return `Cuộn ${index + 1}: ISO phải từ 1 đến 12.800.`;
			}
		}
		if (handover === "PICKUP") {
			if (!pickup.address.trim() || !pickup.district.trim() || !pickup.province.trim()) {
				return "Yêu cầu lấy phim tận nơi cần đủ địa chỉ, quận/huyện và tỉnh/thành.";
			}
			if (pickup.phone.trim().length < 9 || pickup.phone.trim().length > 15) {
				return "Số điện thoại nhận phim phải dài từ 9 đến 15 ký tự.";
			}
			if (!pickup.start || !pickup.end || new Date(pickup.end) <= new Date(pickup.start)) {
				return "Khung giờ lấy phim phải có giờ kết thúc sau giờ bắt đầu.";
			}
		}
		if (printLines.length > 20) {
			return "Tối đa 20 dòng in trong một đơn.";
		}
		for (const [index, line] of printLines.entries()) {
			if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 500) {
				return `Dòng in ${index + 1}: số tấm phải từ 1 đến 500.`;
			}
			if (line.rollSequence != null && (line.rollSequence < 1 || line.rollSequence > rolls.length)) {
				return `Dòng in ${index + 1}: số thứ tự cuộn phải từ 1 đến ${rolls.length}.`;
			}
		}
		return null;
	}

	async function getQuote() {
		if (createAttempted) return;
		const invalid = validateDraft();
		if (invalid) {
			setError(invalid);
			return;
		}
		const requestPayload = structuredClone(payload);
		const requestKey = JSON.stringify(requestPayload);
		const requestNumber = ++quoteRequestSequence.current;
		setPending(true);
		setError(null);
		setMachineBlockedKey(null);
		try {
			const result = await photographerApi.quote(requestPayload);
			if (requestNumber !== quoteRequestSequence.current) return;
			setQuoteEntry({ key: requestKey, data: result, payload: requestPayload });
		} catch (cause) {
			if (requestNumber === quoteRequestSequence.current) {
				if (isMachineUnavailable(cause)) {
					setMachineBlockedKey(requestKey);
					setError(`${errorMessage(cause)} ${MACHINE_UNAVAILABLE_HINT}`);
				} else setError(errorMessage(cause));
			}
		} finally {
			if (requestNumber === quoteRequestSequence.current) setPending(false);
		}
	}

	async function submit() {
		if (!quotedPayload || !quote || createInFlight.current) return;
		createInFlight.current = true;
		setCreateAttempted(true);
		setPending(true);
		setError(null);
		try {
			const order = await photographerApi.createOrder({
				...quotedPayload,
				profile: confirmedProfile,
				idempotencyKey,
			});
			router.replace(`/orders/${order.id}?created=1`);
		} catch (cause) {
			createInFlight.current = false;
			setPending(false);
			if (cause instanceof PhotographerApiError && [400, 422].includes(cause.status)) {
				setCreateAttempted(false);
				setQuoteEntry(null);
				setIdempotencyKey(crypto.randomUUID());
				if (isMachineUnavailable(cause)) {
					setMachineBlockedKey(materialKey);
					setError(`${errorMessage(cause)} ${MACHINE_UNAVAILABLE_HINT}`);
				} else {
					setError(`${errorMessage(cause)} Kiểm tra thông tin và lấy lại báo giá.`);
				}
			} else {
				setError(`${errorMessage(cause)} Hãy thử lại cùng đơn để tránh tạo trùng.`);
			}
		}
	}

	const unavailableNote = [
		lowerFirst(paymentMethodLabel("COD")),
		`hạng ${lowerFirst(serviceTierLabel("EXPRESS"))}`,
		lowerFirst(handoverMethodLabel("PARCEL_SHIPPING")),
	].join(", ");
	const hasFilmProcessMismatch = rolls.some((roll, index) => {
		const stock = selectedStocks[rollKeys[index]];
		const pkg = packages.find((item) => item.id === roll.servicePackageId);
		if (!roll.filmStockId) return false;
		return stock?.id !== roll.filmStockId ||
			Boolean(pkg && !isFilmStockCompatibleWithProcess(stock, pkg.filmProcess.id));
	});

	return (
		<section className="service-booking-page">
			<Button variant="ghost" disabled={pending && createAttempted} onClick={onBack}>
				<ArrowLeft data-icon="inline-start" /> Quay lại gói dịch vụ
			</Button>
			<div className="service-booking-page-heading">
				<p className="eyebrow photographer-eyebrow">{lab.labName}</p>
				<h1>Khai báo cuộn phim</h1>
				<p>Mỗi cuộn có thể chọn gói, khổ phim, scan và push/pull riêng.</p>
			</div>

			<div className="service-booking-layout">
				<div className="service-booking-main">
					<div className="service-step-panel">
						{rolls.map((roll, index) => {
							const rollKey = rollKeys[index];
							const pkg = packages.find((item) => item.id === roll.servicePackageId) || initialPackage;
							return (
								<fieldset className="photographer-roll" disabled={createAttempted} key={rollKey}>
									<legend>Cuộn {index + 1}</legend>
									<div className="service-order-form-grid">
										<div className="service-order-field">
											<span>Gói dịch vụ</span>
											<StitchDropdown
												ariaLabel="Gói dịch vụ"
												disabled={createAttempted}
												value={String(roll.servicePackageId)}
												onValueChange={(value) => {
													if (value) selectPackage(index, Number(value));
												}}
												options={packages.map((item) => ({
													value: String(item.id),
													label: item.packageName,
												}))}
											/>
										</div>
										<FilmStockPicker
											rollNumber={index + 1}
											processId={pkg.filmProcess.id}
											processName={pkg.filmProcess.displayName}
											selectedStock={selectedStocks[rollKey] ?? null}
											disabled={createAttempted}
											onSelect={(stock) => {
												setSelectedStocks((current) => {
													const next = { ...current };
													if (stock) next[rollKey] = stock;
													else delete next[rollKey];
													return next;
												});
												changeRoll(index, {
													filmStockId: stock?.id ?? null,
													filmStockNameText: stock ? null : "",
													shootingIso: stock ? stock.iso : roll.shootingIso,
												});
											}}
										/>
										{!roll.filmStockId ? (
											<label className="service-order-field">
												<span>Tên dòng phim</span>
												<Input
													maxLength={100}
													value={roll.filmStockNameText || ""}
													onChange={(event) => changeRoll(index, { filmStockNameText: event.target.value })}
												/>
											</label>
										) : null}
										<label className="service-order-field">
											<span>Số kiểu (1–40)</span>
											<Input
												type="number"
												min={1}
												max={40}
												value={roll.exposureCount}
												onChange={(event) => changeRoll(index, { exposureCount: Number(event.target.value) })}
											/>
										</label>
										<label className="service-order-field">
											<span>ISO chụp</span>
											<Input
												type="number"
												min={1}
												max={12800}
												value={roll.shootingIso || ""}
												onChange={(event) => changeRoll(index, { shootingIso: Number(event.target.value) || null })}
											/>
										</label>
										<div className="service-order-field">
											<span>Tuỳ chọn scan</span>
											<StitchDropdown
												ariaLabel="Tuỳ chọn scan"
												disabled={createAttempted}
												value={
													roll.servicePackageScanOptionId
														? String(roll.servicePackageScanOptionId)
														: ""
												}
												onValueChange={(value) =>
													changeRoll(index, {
														servicePackageScanOptionId: !value ? null : Number(value),
													})
												}
												options={[
													{ value: "", label: "Không chọn" },
													...pkg.scanOptions.map((option) => ({
														value: String(option.id),
														label: `${option.resolutionLabel} (+${formatMoney(option.priceVnd)})`,
													})),
												]}
											/>
										</div>
										<div className="service-order-field">
											<span>Push/Pull</span>
											<StitchDropdown
												ariaLabel="Push/Pull"
												disabled={createAttempted || !pkg.pushPullAvailable}
												value={String(roll.pushPullStops)}
												onValueChange={(value) =>
													changeRoll(index, { pushPullStops: Number(value) })
												}
												options={[-3, -2, -1, 0, 1, 2, 3].map((stop) => ({
													value: String(stop),
													label:
														stop === 0
															? "Không"
															: `${stop > 0 ? "+" : ""}${stop} stop`,
												}))}
											/>
										</div>
									</div>
									{rolls.length > 1 ? (
										<Button
											variant="ghost"
											aria-label={`Xoá cuộn ${index + 1}`}
											onClick={() => {
												const deletedSeq = index + 1;
												const deletedKey = rollKeys[index];
												setRolls((current) => current.filter((_, itemIndex) => itemIndex !== index));
												setRollKeys((current) => current.filter((_, itemIndex) => itemIndex !== index));
												setSelectedStocks((current) => {
													const next = { ...current };
													delete next[deletedKey];
													return next;
												});
												setPrintLines((current) =>
													current.map((line) => {
														if (line.rollSequence == null) return line;
														if (line.rollSequence === deletedSeq) {
															return { ...line, rollSequence: null };
														}
														if (line.rollSequence > deletedSeq) {
															return { ...line, rollSequence: line.rollSequence - 1 };
														}
														return line;
													}),
												);
											}}
										>
											Xoá cuộn
										</Button>
									) : null}
								</fieldset>
							);
						})}

						<Button
							variant="outline"
							disabled={rolls.length >= 20 || createAttempted}
							onClick={() => {
								const rollKey = `roll-${nextRollKey.current++}`;
								setRollKeys((current) => [...current, rollKey]);
								setRolls((current) => [...current, emptyRoll(initialPackage)]);
							}}
						>
							Thêm cuộn ({rolls.length}/20)
						</Button>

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

						<hr />
						<h2 id="handover-heading">Bàn giao phim</h2>
						<div role="radiogroup" aria-labelledby="handover-heading">
							<label className="photographer-choice">
								<input
									type="radio"
									name="film-handover"
									disabled={createAttempted}
									checked={handover === "SELF_DROP_OFF"}
									onChange={() => setHandover("SELF_DROP_OFF")}
								/>{" "}
								{handoverMethodLabel("SELF_DROP_OFF")}
							</label>
							<label className="photographer-choice">
								<input
									type="radio"
									name="film-handover"
									disabled={createAttempted}
									checked={handover === "PICKUP"}
									onChange={() => setHandover("PICKUP")}
								/>{" "}
								Lab ghi nhận yêu cầu lấy tận nơi (FilmLink chưa điều phối tài xế)
							</label>
						</div>
						{handover === "PICKUP" ? (
							<fieldset disabled={createAttempted} className="service-order-form-grid photographer-fieldset">
								<BookingField
									label="Địa chỉ"
									value={pickup.address}
									onChange={(value) => setPickup((current) => ({ ...current, address: value }))}
								/>
								<BookingField
									label="Quận/huyện"
									value={pickup.district}
									onChange={(value) => setPickup((current) => ({ ...current, district: value }))}
								/>
								<BookingField
									label="Tỉnh/thành"
									value={pickup.province}
									onChange={(value) => setPickup((current) => ({ ...current, province: value }))}
								/>
								<BookingField
									label="Số điện thoại"
									value={pickup.phone}
									onChange={(value) => setPickup((current) => ({ ...current, phone: value }))}
								/>
								<BookingField
									label="Bắt đầu khung giờ"
									type="datetime-local"
									value={pickup.start}
									onChange={(value) => setPickup((current) => ({ ...current, start: value }))}
								/>
								<BookingField
									label="Kết thúc khung giờ"
									type="datetime-local"
									value={pickup.end}
									onChange={(value) => setPickup((current) => ({ ...current, end: value }))}
								/>
							</fieldset>
						) : null}

						<h2 id="payment-heading">Thanh toán</h2>
						<div role="radiogroup" aria-labelledby="payment-heading">
							<label className="photographer-choice">
								<input
									type="radio"
									name="payment-method"
									disabled={createAttempted}
									checked={paymentMethod === "PAY_AT_LAB"}
									onChange={() => setPaymentMethod("PAY_AT_LAB")}
								/>{" "}
								{paymentMethodLabel("PAY_AT_LAB")}
							</label>
							<label className="photographer-choice">
								<input
									type="radio"
									name="payment-method"
									disabled={createAttempted}
									checked={paymentMethod === "ONLINE"}
									onChange={() => setPaymentMethod("ONLINE")}
								/>{" "}
								Thanh toán trực tuyến qua VNPay
							</label>
						</div>
						{paymentMethod === "ONLINE" ? (
							<InlineMessage tone="warning" title="Thanh toán VNPay đang thử nghiệm" className="my-3">
								Đơn sẽ được tạo ở trạng thái chờ thanh toán. Hiện backend chưa gắn VNPay vào đơn (FA26-157), nên
								trang đơn sẽ hiện thông tin kiểm tra thay vì link thanh toán.
							</InlineMessage>
						) : null}

						<label className="service-order-field">
							<span>Yêu cầu đặc biệt (tối đa 500 ký tự)</span>
							<textarea
								disabled={createAttempted}
								maxLength={500}
								value={specialRequest}
								onChange={(event) => setSpecialRequest(event.target.value)}
							/>
						</label>

						<p className="marketplace-demo-note">
							Hạng {serviceTierLabel("STANDARD")} ·{" "}
							{paymentMethod === "ONLINE" ? "thanh toán trực tuyến qua VNPay" : lowerFirst(paymentMethodLabel("PAY_AT_LAB"))}. Hiện chưa
							khả dụng: {unavailableNote}.
						</p>

						{error ? (
							<InlineMessage tone="error" className="photographer-message">
								{error}
							</InlineMessage>
						) : null}

						<div className="service-step-footer">
							<Button
								disabled={pending || createAttempted || hasFilmProcessMismatch || machineBlocked}
								onClick={() => void getQuote()}
							>
								{pending && !createAttempted ? "Đang báo giá..." : "Lấy báo giá"}
							</Button>
							{quote ? (
								<Button disabled={pending || !quotedPayload || machineBlocked} onClick={() => void submit()}>
									{pending ? "Đang tạo đơn..." : createAttempted ? "Thử lại cùng đơn" : "Xác nhận tạo đơn"}
								</Button>
							) : null}
						</div>
					</div>
				</div>

				<aside className="service-estimate-card" aria-label="Báo giá">
					<p className="eyebrow photographer-eyebrow">Báo giá từ FilmLink</p>
					<h2>
						<Clock3 aria-hidden="true" /> Chi phí
					</h2>
					{quote ? (
						<>
							<dl>
								{quote.rolls.map((roll) => (
									<div key={roll.rollSequence}>
										<dt>
											Cuộn {roll.rollSequence} · {roll.packageName}
										</dt>
										<dd>{formatMoney(roll.rollPriceVnd)}</dd>
									</div>
								))}
								{quote.printLines.map((line, index) => (
									<div key={`${line.printSizeId}-${line.rollSequence ?? "all"}-${index}`}>
										<dt>
											In {line.code} × {line.quantity}
											{line.rollSequence ? ` (Cuộn ${line.rollSequence})` : ""}
										</dt>
										<dd>{formatMoney(line.amountVnd)}</dd>
									</div>
								))}
								{quote.printSubtotalVnd > 0 ? (
									<div>
										<dt>Tổng tiền in ảnh</dt>
										<dd>{formatMoney(quote.printSubtotalVnd)}</dd>
									</div>
								) : null}
							</dl>
							<div className="service-estimate-total">
								<span>Tổng tạm tính</span>
								<strong>{formatMoney(quote.estimatedTotalVnd)}</strong>
							</div>
							<small>Dự kiến trả: {formatDate(quote.expectedReturnAt)}</small>
						</>
					) : (
						<p>Chọn “Lấy báo giá” để nhận giá và ngày dự kiến từ hệ thống.</p>
					)}
				</aside>
			</div>
		</section>
	);
}
