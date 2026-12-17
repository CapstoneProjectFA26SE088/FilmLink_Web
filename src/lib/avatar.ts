/** Giới hạn của PUT /api/v1/accounts/me/avatar: JPG/PNG, tối đa 5 MB. */
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
/** Ảnh gốc được cắt và nén lại trước khi gửi nên có thể lớn hơn giới hạn của API. */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const AVATAR_SIZE = 512;
export const MAX_ZOOM = 4;

const ADVENTURER = "https://api.dicebear.com/10.x/adventurer";

export type PartId = "hair" | "eyes" | "eyebrows" | "mouth" | "glasses" | "earrings" | "details";
/** Giá trị cho biết nhân vật không có nét này, ví dụ không đeo kính. */
export const NO_PART = "none";

type PartChoice = { value: string; label: string };
export type Part = { id: PartId; label: string; choices: readonly PartChoice[] };

function variants(label: string, count: number, prefix = "variant"): PartChoice[] {
	return Array.from({ length: count }, (_, index) => ({
		value: `${prefix}${String(index + 1).padStart(2, "0")}`,
		label: `${label} ${index + 1}`,
	}));
}

/** Các nét của phong cách Adventurer, theo https://api.dicebear.com/10.x/adventurer/options.json. */
export const PARTS: readonly Part[] = [
	{ id: "hair", label: "Tóc", choices: [...variants("Tóc ngắn", 19, "short"), ...variants("Tóc dài", 26, "long"), { value: NO_PART, label: "Không tóc" }] },
	{ id: "eyes", label: "Mắt", choices: variants("Mắt", 26) },
	{ id: "eyebrows", label: "Lông mày", choices: variants("Lông mày", 15) },
	{ id: "mouth", label: "Miệng", choices: variants("Miệng", 30) },
	{ id: "glasses", label: "Kính", choices: [{ value: NO_PART, label: "Không kính" }, ...variants("Kính", 5)] },
	{ id: "earrings", label: "Khuyên tai", choices: [{ value: NO_PART, label: "Không khuyên tai" }, ...variants("Khuyên tai", 6)] },
	{
		id: "details",
		label: "Điểm nhấn",
		choices: [
			{ value: NO_PART, label: "Không điểm nhấn" },
			{ value: "freckles", label: "Tàn nhang" },
			{ value: "blush", label: "Má hồng" },
			{ value: "birthmark", label: "Nốt ruồi" },
			{ value: "mustache", label: "Ria mép" },
		],
	},
];

export type Swatch = { value: string; label: string };

export const BACKDROPS: readonly Swatch[] = [
	{ value: "f3a11b", label: "Vàng cam" },
	{ value: "f4b8a0", label: "Hồng đào" },
	{ value: "e9dfcc", label: "Kraft" },
	{ value: "a8d5c2", label: "Xanh bạc hà" },
	{ value: "a9cbf5", label: "Xanh trời" },
	{ value: "d9c6ec", label: "Tím nhạt" },
];

export const SKIN_TONES: readonly Swatch[] = [
	{ value: "fbe3d0", label: "Rất sáng" },
	{ value: "f2c9a1", label: "Sáng" },
	{ value: "dba274", label: "Trung bình" },
	{ value: "a96b42", label: "Nâu" },
	{ value: "6b4026", label: "Nâu đậm" },
];

export const HAIR_COLORS: readonly Swatch[] = [
	{ value: "1f1a17", label: "Đen" },
	{ value: "5a3825", label: "Nâu" },
	{ value: "b5793a", label: "Nâu hạt dẻ" },
	{ value: "e2bd6b", label: "Vàng" },
	{ value: "c4401a", label: "Đỏ cam" },
	{ value: "b9b4ab", label: "Bạc" },
];

export type CharacterColors = {
	backdrop: string;
	/** null: giữ màu riêng của nhân vật. */
	skin: string | null;
	hair: string | null;
};
/** Chỉ chứa những nét người dùng đã đổi; phần còn lại do seed quyết định. */
export type CharacterParts = Partial<Record<PartId, string>>;

/** Seed chỉ là chuỗi ngẫu nhiên: không gửi tên hay email người dùng cho DiceBear. */
export function characterUrl(seed: string, colors: CharacterColors, parts: CharacterParts = {}) {
	const params = new URLSearchParams({
		seed,
		size: String(AVATAR_SIZE),
		backgroundColor: colors.backdrop,
	});
	if (colors.skin) params.set("skinColor", colors.skin);
	if (colors.hair) params.set("hairColor", colors.hair);
	for (const { id } of PARTS) {
		const value = parts[id];
		if (!value) continue;
		if (value !== NO_PART) params.set(`${id}Variant`, value);
		params.set(`${id}Probability`, value === NO_PART ? "0" : "100");
	}
	return `${ADVENTURER}/svg?${params}`;
}

/** Hỏi DiceBear xem seed này đang dùng kiểu tóc, mắt, miệng… nào. */
export async function loadSeedParts(seed: string, signal: AbortSignal): Promise<CharacterParts> {
	const response = await fetch(`${ADVENTURER}/json?${new URLSearchParams({ seed })}`, { signal });
	if (!response.ok) throw new Error(`DiceBear responded ${response.status}.`);
	const { options } = (await response.json()) as { options?: Record<string, unknown> };
	if (!options) return {};
	return Object.fromEntries(PARTS.map(({ id }) => {
		const value = options[`${id}Variant`];
		return [id, typeof value === "string" ? value : NO_PART];
	}));
}

export type Size = { width: number; height: number };
/** Tâm vùng cắt theo tỉ lệ 0–1 của ảnh gốc, nên không phụ thuộc kích thước hiển thị. */
export type Crop = { cx: number; cy: number; zoom: number };

export const INITIAL_CROP: Crop = { cx: 0.5, cy: 0.5, zoom: 1 };

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Ô vuông cần cắt, tính bằng pixel ảnh gốc và luôn nằm trọn trong ảnh. */
export function cropSquare(size: Size, crop: Crop) {
	const side = Math.min(size.width, size.height) / clamp(crop.zoom, 1, MAX_ZOOM);
	return {
		side,
		x: clamp(crop.cx * size.width - side / 2, 0, size.width - side),
		y: clamp(crop.cy * size.height - side / 2, 0, size.height - side),
	};
}

function normalizeCrop(size: Size, crop: Crop): Crop {
	const { side, x, y } = cropSquare(size, crop);
	return {
		cx: (x + side / 2) / size.width,
		cy: (y + side / 2) / size.height,
		zoom: clamp(crop.zoom, 1, MAX_ZOOM),
	};
}

/** dx, dy: quãng kéo ảnh tính theo cạnh khung xem trước (1 = trọn khung). */
export function moveCrop(size: Size, crop: Crop, dx: number, dy: number): Crop {
	const { side } = cropSquare(size, crop);
	return normalizeCrop(size, {
		...crop,
		cx: crop.cx - (dx * side) / size.width,
		cy: crop.cy - (dy * side) / size.height,
	});
}

export function zoomCrop(size: Size, crop: Crop, zoom: number): Crop {
	return normalizeCrop(size, { ...crop, zoom });
}

const skippedKey = (accountId: string | number) => `filmlink-avatar-skipped:${accountId}`;

type AvatarAccount = { id?: string | number; hasAvatar?: boolean };

/**
 * Chỉ mời chọn ảnh khi chắc chắn tài khoản chưa có ảnh và chưa từng bấm bỏ qua.
 * hasAvatar không có mặt nghĩa là backend chưa hỗ trợ ảnh đại diện.
 */
export function shouldOfferAvatar(account: AvatarAccount) {
	if (account.hasAvatar !== false || account.id === undefined) return false;
	try {
		return window.localStorage.getItem(skippedKey(account.id)) === null;
	} catch {
		return false;
	}
}

export function rememberAvatarSkipped(accountId: string | number | undefined) {
	if (accountId === undefined) return;
	try {
		window.localStorage.setItem(skippedKey(accountId), "1");
	} catch {
		// Trình duyệt chặn lưu trữ: bỏ qua, shouldOfferAvatar cũng sẽ không mời lại.
	}
}
