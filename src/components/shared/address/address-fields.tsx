"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { LoaderCircle, LocateFixed, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { matchProvince, matchWard, parseFormattedAddress, type AddressValue, type ProvinceUnit } from "@/lib/address";
import { errorMessage, photographerApi, PhotographerApiError, type Geocode } from "@/lib/photographer-api";

const SELECT_CLASS =
	"h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal disabled:cursor-not-allowed disabled:opacity-60";

async function loadUnits(): Promise<ProvinceUnit[]> {
	return (await import("@/data/vn-admin-units.json")).default;
}

function geocodeError(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.status === 401) return "Vui lòng đăng nhập để tìm địa chỉ trên Google.";
		if (error.status === 404) return "Không tìm thấy địa chỉ, vui lòng nhập tay.";
		if (error.status >= 500) return "Dịch vụ bản đồ đang lỗi, vui lòng chọn tay.";
	}
	return errorMessage(error);
}

/**
 * Tỉnh/Thành → Phường/Xã → street line, with optional Google lookup.
 * Renders a fragment so the three fields follow the parent form's grid.
 */
export function AddressFields({
	value,
	onChange,
	onCoordinates,
	geocoding = true,
	disabled = false,
	required = true,
	idPrefix,
	labelClassName = "flex flex-col gap-1.5 text-sm font-medium",
	wideClassName = "",
	inputClassName,
}: {
	value: AddressValue;
	onChange: (next: AddressValue) => void;
	onCoordinates?: (latitude: number, longitude: number) => void;
	/** Google lookup needs a signed-in user. */
	geocoding?: boolean;
	disabled?: boolean;
	required?: boolean;
	idPrefix: string;
	labelClassName?: string;
	wideClassName?: string;
	inputClassName?: string;
}) {
	const [units, setUnits] = useState<ProvinceUnit[]>([]);
	const [loadFailed, setLoadFailed] = useState(false);
	const [busy, setBusy] = useState<"search" | "locate" | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	useEffect(() => {
		loadUnits().then(setUnits).catch(() => setLoadFailed(true));
	}, []);

	const province = matchProvince(units, value.province);
	const ward = province ? matchWard(province, value.district) : null;
	// Addresses saved before the 2025 reform stay selectable so nothing is lost on save.
	const legacyProvince = value.province && !province ? value.province : null;
	const legacyWard = value.district && !ward ? value.district : null;

	function apply(result: Geocode, latitude: number, longitude: number) {
		const parsed = parseFormattedAddress(units, result.formattedAddress);
		onChange({ ...parsed, addressLine: parsed.addressLine || value.addressLine });
		onCoordinates?.(latitude, longitude);
		setMessage(parsed.province && parsed.district ? null : "Vui lòng chọn lại Tỉnh/Thành phố và Phường/Xã cho đúng.");
	}

	async function search() {
		const query = [value.addressLine, value.district, value.province].filter(Boolean).join(", ").trim();
		if (!query) {
			setMessage("Hãy chọn địa phương hoặc nhập số nhà, tên đường trước.");
			return;
		}
		setBusy("search");
		setMessage(null);
		try {
			const result = await photographerApi.geocodeForward(query);
			apply(result, result.latitude, result.longitude);
		} catch (cause) {
			setMessage(geocodeError(cause));
		} finally {
			setBusy(null);
		}
	}

	function locate() {
		if (!navigator.geolocation) {
			setMessage("Trình duyệt không hỗ trợ định vị.");
			return;
		}
		setBusy("locate");
		setMessage(null);
		navigator.geolocation.getCurrentPosition(
			async ({ coords }) => {
				try {
					const result = await photographerApi.geocodeReverse(coords.latitude, coords.longitude);
					apply(result, coords.latitude, coords.longitude);
				} catch (cause) {
					setMessage(geocodeError(cause));
				} finally {
					setBusy(null);
				}
			},
			() => {
				setMessage("Không lấy được vị trí. Hãy cho phép trình duyệt truy cập vị trí rồi thử lại.");
				setBusy(null);
			},
			{ timeout: 10_000 },
		);
	}

	return (
		<>
			<label className={labelClassName} style={{ gridColumnStart: 1 }} htmlFor={`${idPrefix}-province`}>
				Tỉnh/Thành phố
				<select
					id={`${idPrefix}-province`}
					className={inputClassName ?? SELECT_CLASS}
					required={required}
					disabled={disabled || !units.length}
					value={province?.name ?? legacyProvince ?? ""}
					onChange={(event) => onChange({ ...value, province: event.target.value, district: "" })}
				>
					<option value="">{units.length ? "Chọn Tỉnh/Thành phố" : "Đang tải danh sách…"}</option>
					{legacyProvince ? <option value={legacyProvince}>{legacyProvince} (địa chỉ cũ)</option> : null}
					{units.map((unit) => <option key={unit.name} value={unit.name}>{unit.name}</option>)}
				</select>
			</label>
			<label className={labelClassName} htmlFor={`${idPrefix}-ward`}>
				Phường/Xã
				<select
					id={`${idPrefix}-ward`}
					className={inputClassName ?? SELECT_CLASS}
					required={required}
					disabled={disabled || (!province && !legacyWard)}
					value={ward ?? legacyWard ?? ""}
					onChange={(event) => onChange({ ...value, district: event.target.value })}
				>
					<option value="">{province ? "Chọn Phường/Xã" : "Chọn Tỉnh/Thành phố trước"}</option>
					{legacyWard ? <option value={legacyWard}>{legacyWard} (địa chỉ cũ)</option> : null}
					{province?.wards.map((name) => <option key={name} value={name}>{name}</option>)}
				</select>
			</label>
			<label className={`${labelClassName} ${wideClassName}`} htmlFor={`${idPrefix}-line`}>
				Số nhà, tên đường
				{(() => {
					const props = {
						id: `${idPrefix}-line`,
						className: inputClassName,
						autoComplete: "street-address",
						maxLength: 255,
						required,
						disabled,
						value: value.addressLine,
						onChange: (event: ChangeEvent<HTMLInputElement>) => onChange({ ...value, addressLine: event.target.value }),
					};
					// A form that styles its own fields gets a plain input so all of them match.
					return inputClassName ? <input {...props} /> : <Input {...props} />;
				})()}
			</label>
			{geocoding ? (
				<div className={`flex flex-wrap items-center gap-2 ${wideClassName}`} style={{ gridColumn: "1 / -1" }}>
					<Button type="button" variant="outline" size="sm" disabled={disabled || busy !== null || !units.length} onClick={() => void search()}>
						{busy === "search" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
						Tìm trên Google
					</Button>
					<Button type="button" variant="outline" size="sm" disabled={disabled || busy !== null || !units.length} onClick={locate}>
						{busy === "locate" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-4" aria-hidden="true" />}
						Dùng vị trí hiện tại
					</Button>
				</div>
			) : null}
			{message || loadFailed ? (
				<p role="alert" className={`m-0 text-sm text-destructive ${wideClassName}`} style={{ gridColumn: "1 / -1" }}>
					{loadFailed ? "Không tải được danh sách địa giới, vui lòng tải lại trang." : message}
				</p>
			) : null}
		</>
	);
}
