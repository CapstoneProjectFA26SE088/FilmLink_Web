import type { z } from "zod";
import type { SimulationFormatPresetSchema } from "./api-schemas";

export type SimulationFormatPreset = z.infer<typeof SimulationFormatPresetSchema>;

export const SIMULATION_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const SIMULATION_ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png"]);

export const SIMULATION_FORMAT_OPTIONS: ReadonlyArray<{
	value: SimulationFormatPreset;
	label: string;
	aspectLabel: string;
}> = [
	{ value: "35MM", label: "35mm", aspectLabel: "3:2" },
	{ value: "120_645", label: "120 · 6×4.5", aspectLabel: "4:3" },
	{ value: "120_66", label: "120 · 6×6", aspectLabel: "1:1" },
	{ value: "120_67", label: "120 · 6×7", aspectLabel: "7:6" },
];

export const SIMULATION_PUSH_PULL_OPTIONS: ReadonlyArray<{
	value: -1 | 0 | 1 | 2;
	label: string;
}> = [
	{ value: -1, label: "-1 stop (Pull)" },
	{ value: 0, label: "0 stop (Chuẩn ISO)" },
	{ value: 1, label: "+1 stop (Push)" },
	{ value: 2, label: "+2 stop (Push)" },
];

export function formatSimulationFormatLabel(preset: SimulationFormatPreset): string {
	const found = SIMULATION_FORMAT_OPTIONS.find((item) => item.value === preset);
	return found ? `${found.label} (${found.aspectLabel})` : preset;
}

export function formatPushPullLabel(stops: number): string {
	if (stops === 0) return "0 stop";
	return stops > 0 ? `+${stops} stop` : `${stops} stop`;
}

export function validateSimulationImageMeta(file: {
	name?: string | null;
	type?: string | null;
	size?: number | null;
}): string | null {
	const mime = file.type?.split(";")[0]?.trim().toLowerCase() ?? "";
	const lowerName = file.name?.trim().toLowerCase() ?? "";
	const hasValidMime = mime === "image/jpeg" || mime === "image/jpg" || mime === "image/png";
	const hasValidExt = lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || lowerName.endsWith(".png");
	if (!hasValidMime && !(mime === "" && hasValidExt)) {
		return "Chỉ hỗ trợ ảnh định dạng JPG hoặc PNG.";
	}
	if (mime !== "" && !hasValidMime) {
		return "Chỉ hỗ trợ ảnh định dạng JPG hoặc PNG.";
	}
	if (typeof file.size !== "number" || !Number.isFinite(file.size) || file.size <= 0) {
		return "Tệp ảnh không hợp lệ hoặc bị rỗng.";
	}
	if (file.size > SIMULATION_MAX_FILE_BYTES) {
		return "Ảnh tải lên không được vượt quá 10 MB.";
	}
	return null;
}

export function isSimulationExpired(expiresAt: string, nowMs = Date.now()): boolean {
	const parsed = Date.parse(expiresAt);
	if (Number.isNaN(parsed)) return false;
	return nowMs >= parsed;
}

export function mapSimulationErrorCode(error: {
	status?: number;
	code?: string;
	message?: string;
}): string | null {
	if (error.code === "AI_SIMULATION_EXPIRED" || error.status === 410) {
		return error.message || "Ảnh giả lập đã hết hạn sau 24 giờ. Hãy tạo lại.";
	}
	if (error.code === "AI_SIMULATION_NOT_AVAILABLE") {
		return error.message || "Dòng phim chưa hỗ trợ giả lập hoặc push/pull nằm ngoài −1 đến +2 stop.";
	}
	if (error.code === "AI_SIMULATION_NOT_FOUND") {
		return error.message || "Không tìm thấy ảnh giả lập hoặc ảnh đã bị dọn.";
	}
	if (error.code === "VALIDATION_ERROR") {
		return error.message || "Tệp ảnh hoặc thông số giả lập chưa hợp lệ (chỉ nhận JPG/PNG tối đa 10 MB).";
	}
	return null;
}
