import { z } from "zod";
import type { Account } from "@/components/shared/model";
import { PhotographerApiError, requestBackend } from "@/lib/photographer-api";

const ProfileSchema = z.object({
	fullName: z.string(),
	phoneNumber: z.string().nullish(),
});
const CountSchema = z.object({ totalElements: z.number().int().nonnegative() });
const ExpertApplicationSchema = z.object({
	status: z.enum(["PENDING_REVIEW", "APPROVED", "REJECTED"]),
	rejectionReason: z.string().nullish(),
	createdAt: z.string(),
});

export type ExpertApplicationStatus = z.infer<typeof ExpertApplicationSchema>;
export type NotificationChannel = "inAppNotificationEnabled" | "emailNotificationEnabled" | "pushNotificationEnabled";

const putJson = (body: unknown): RequestInit => ({
	method: "PUT",
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

export const accountQueryKeys = {
	count: (path: string) => ["account", "count", path] as const,
	expertApplication: ["account", "expert-application"] as const,
};

export const accountApi = {
	/** phoneNumber rỗng nghĩa là xoá số điện thoại. */
	updateProfile: (profile: { fullName: string; phoneNumber: string }) =>
		requestBackend("accounts/me", ProfileSchema, putJson(profile), "Chưa lưu được thông tin. Vui lòng thử lại."),
	/** API cập nhật bắt buộc có fullName nên phải gửi kèm tên hiện tại. */
	setNotification: (account: Account, channel: NotificationChannel, enabled: boolean) =>
		requestBackend(
			"accounts/me",
			ProfileSchema,
			putJson({ fullName: account.fullName, [channel]: enabled }),
			"Chưa lưu được cài đặt thông báo. Vui lòng thử lại.",
		),
	removeAvatar: () =>
		requestBackend("accounts/me/avatar", z.undefined(), { method: "DELETE" }, "Chưa gỡ được ảnh. Vui lòng thử lại."),
	/** Tổng số mục của một API phân trang. */
	count: async (path: string) => (await requestBackend(`${path}?page=0&size=1`, CountSchema)).totalElements,
	/** null: chưa từng nộp hồ sơ. */
	expertApplication: async (): Promise<ExpertApplicationStatus | null> => {
		try {
			return await requestBackend("me/expert-application", ExpertApplicationSchema);
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 404) return null;
			throw cause;
		}
	},
};

const VN_PHONE = /^(0|\+84)[0-9]{9,10}$/;

/** Bỏ dấu cách, chấm, gạch mà người dùng hay gõ trong số điện thoại. */
export function normalizePhone(value: string) {
	return value.replace(/[\s.()-]/g, "");
}

export function validateProfile(fullName: string, phoneNumber: string) {
	const errors: { fullName?: string; phoneNumber?: string } = {};
	if (fullName.length < 2 || fullName.length > 100) errors.fullName = "Họ và tên cần từ 2 đến 100 ký tự.";
	if (phoneNumber && !VN_PHONE.test(phoneNumber)) {
		errors.phoneNumber = "Nhập số điện thoại Việt Nam, ví dụ 0912345678 hoặc +84912345678.";
	}
	return errors;
}

/** Che số tài khoản ngân hàng, chỉ chừa 4 số cuối. */
export function maskBankNumber(value: string) {
	return `•••• ${value.slice(-4)}`;
}

export function initialsOf(name: string | undefined) {
	const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return "FF";
	return [words[0], words.length > 1 ? words[words.length - 1] : ""].map((word) => word.charAt(0)).join("").toUpperCase();
}
