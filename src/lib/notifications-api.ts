import { z } from "zod";
import {
	NotificationPageSchema,
	NotificationReadAllSchema,
	NotificationResponseSchema,
	NotificationUnreadCountSchema,
} from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import {
	isSafeInternalPath,
	NOTIFICATION_TYPE_LABELS,
	type NotificationType,
	resolveNotificationHref,
} from "@/lib/notification-routes";
import { requestBackend } from "@/lib/photographer-api";

export { isSafeInternalPath, NOTIFICATION_TYPE_LABELS, type NotificationType, resolveNotificationHref };
export type NotificationItem = z.infer<typeof NotificationResponseSchema>;
export type NotificationPage = z.infer<typeof NotificationPageSchema>;
export type NotificationUnreadCount = z.infer<typeof NotificationUnreadCountSchema>;
export type NotificationReadAll = z.infer<typeof NotificationReadAllSchema>;

function requestNotification<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
	return requestBackend(path, schema, init, "Không thể tải thông báo. Vui lòng thử lại.");
}

export const notificationsApi = {
	unreadCount: () => requestNotification("notifications/unread-count", NotificationUnreadCountSchema),
	list: ({ unreadOnly = false, page = 0, size = 15 }: { unreadOnly?: boolean; page?: number; size?: number } = {}) =>
		requestNotification(
			`notifications${buildQuery({ page, size, unreadOnly: unreadOnly ? "true" : undefined })}`,
			NotificationPageSchema,
		),
	markRead: (id: number) =>
		requestNotification(`notifications/${id}/read`, NotificationResponseSchema, { method: "PATCH" }),
	markAllRead: () => requestNotification("notifications/read-all", NotificationReadAllSchema, { method: "PATCH" }),
};
