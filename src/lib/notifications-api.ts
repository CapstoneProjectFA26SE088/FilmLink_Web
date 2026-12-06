import { z } from "zod";
import {
	NotificationPageSchema,
	NotificationReadAllSchema,
	NotificationResponseSchema,
	NotificationUnreadCountSchema,
} from "@/lib/api-schemas";
import {
	isSafeInternalPath,
	NOTIFICATION_TYPE_LABELS,
	type NotificationType,
	resolveNotificationHref,
} from "@/lib/notification-routes";
import { PhotographerApiError, parseApiPayload } from "@/lib/photographer-api";

export { isSafeInternalPath, NOTIFICATION_TYPE_LABELS, type NotificationType, resolveNotificationHref };
export type NotificationItem = z.infer<typeof NotificationResponseSchema>;
export type NotificationPage = z.infer<typeof NotificationPageSchema>;
export type NotificationUnreadCount = z.infer<typeof NotificationUnreadCountSchema>;
export type NotificationReadAll = z.infer<typeof NotificationReadAllSchema>;

async function fetchNotificationBackend(path: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
	if (response.status !== 401) return response;
	await new Promise((resolve) => setTimeout(resolve, 150));
	return fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
}

async function requestNotification<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
	const response = await fetchNotificationBackend(path, init);
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
		throw new PhotographerApiError(
			response.status,
			body.message || "Không thể tải thông báo. Vui lòng thử lại.",
			body.errorCode,
		);
	}
	const raw: unknown = await response.json();
	return parseApiPayload(schema, raw, path);
}

export const notificationsApi = {
	unreadCount: () => requestNotification("notifications/unread-count", NotificationUnreadCountSchema),
	list: ({ unreadOnly = false, page = 0, size = 15 }: { unreadOnly?: boolean; page?: number; size?: number } = {}) => {
		const search = new URLSearchParams({ page: String(page), size: String(size) });
		if (unreadOnly) search.set("unreadOnly", "true");
		return requestNotification(`notifications?${search.toString()}`, NotificationPageSchema);
	},
	markRead: (id: number) =>
		requestNotification(`notifications/${id}/read`, NotificationResponseSchema, { method: "PATCH" }),
	markAllRead: () => requestNotification("notifications/read-all", NotificationReadAllSchema, { method: "PATCH" }),
};
