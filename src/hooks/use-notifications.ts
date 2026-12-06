"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsApi } from "@/lib/notifications-api";

export const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

export const notificationKeys = {
	all: ["notifications"] as const,
	unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
	list: (unreadOnly: boolean, page: number, size: number) =>
		[...notificationKeys.all, "list", { unreadOnly, page, size }] as const,
};

export function useUnreadNotificationCount(enabled: boolean) {
	return useQuery({
		queryKey: notificationKeys.unreadCount(),
		queryFn: () => notificationsApi.unreadCount(),
		enabled,
		staleTime: 25_000,
		refetchInterval: enabled ? NOTIFICATION_POLL_INTERVAL_MS : false,
		refetchIntervalInBackground: false,
	});
}

export function useNotificationsList({
	enabled,
	unreadOnly,
	page,
	size = 15,
}: {
	enabled: boolean;
	unreadOnly: boolean;
	page: number;
	size?: number;
}) {
	return useQuery({
		queryKey: notificationKeys.list(unreadOnly, page, size),
		queryFn: () => notificationsApi.list({ unreadOnly, page, size }),
		enabled,
		staleTime: 15_000,
	});
}

export function useMarkNotificationRead() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: number) => notificationsApi.markRead(id),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
		},
	});
}

export function useMarkAllNotificationsRead() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => notificationsApi.markAllRead(),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
		},
	});
}
