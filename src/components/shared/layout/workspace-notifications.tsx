"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	useMarkAllNotificationsRead,
	useMarkNotificationRead,
	useNotificationsList,
	useUnreadNotificationCount,
} from "@/hooks/use-notifications";
import { feedQueryKeys } from "@/lib/feed-api";
import { formatDate } from "@/lib/format";
import { NOTIFICATION_TYPE_LABELS, type NotificationItem, resolveNotificationHref } from "@/lib/notifications-api";
import { InlineMessage } from "@/components/shared/feedback/inline-message";

export function WorkspaceNotifications({
	enabled = true,
	accountRole = null,
}: {
	enabled?: boolean;
	accountRole?: string | null;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [unreadOnly, setUnreadOnly] = useState(false);
	const [page, setPage] = useState(0);

	const unreadQuery = useUnreadNotificationCount(enabled);
	const listQuery = useNotificationsList({
		enabled: enabled && open,
		unreadOnly,
		page,
		size: 15,
	});
	const markReadMutation = useMarkNotificationRead();
	const markAllMutation = useMarkAllNotificationsRead();

	const unreadCount = unreadQuery.data?.count ?? 0;
	const countLabel = unreadCount > 99 ? "99+" : unreadCount;
	const items = listQuery.data?.content ?? [];
	const totalPages = listQuery.data?.totalPages ?? 0;
	const effectivePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
	if (listQuery.data && effectivePage !== page) {
		setPage(effectivePage);
	}

	async function handleSelect(item: NotificationItem) {
		if (!item.read && !markReadMutation.isPending) {
			try {
				await markReadMutation.mutateAsync(item.id);
			} catch {
				// Keep navigation responsive even if mark-read fails transiently.
			}
		}
		const href = resolveNotificationHref(item, accountRole);
		if (href) {
			// The new comment is not in a list loaded before the notification arrived.
			if (item.type === "COMMUNITY") void queryClient.invalidateQueries({ queryKey: feedQueryKeys.allComments });
			setOpen(false);
			router.push(href);
		}
	}

	function handleFilterChange(nextUnreadOnly: boolean) {
		setUnreadOnly(nextUnreadOnly);
		setPage(0);
	}

	return (
		<DropdownMenu open={open} onOpenChange={setOpen}>
			<DropdownMenuTrigger
				className="workspace-notifications-trigger"
				aria-label={unreadCount ? `Thông báo, ${unreadCount} thông báo chưa đọc` : "Thông báo"}
			>
				<Bell aria-hidden="true" />
				{unreadCount > 0 && <span className="workspace-notifications-count">{countLabel}</span>}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side="bottom" className="workspace-notifications-menu">
				<DropdownMenuGroup>
					<div className="workspace-notifications-header">
						<DropdownMenuLabel>Thông báo</DropdownMenuLabel>
						<button
							type="button"
							className="workspace-notifications-markall"
							disabled={unreadCount === 0 || markAllMutation.isPending}
							onClick={() => markAllMutation.mutate()}
						>
							<CheckCheck aria-hidden="true" />
							{markAllMutation.isPending ? "Đang xử lý…" : "Đọc tất cả"}
						</button>
					</div>
					{markAllMutation.isError ? (
						<InlineMessage tone="error" className="mx-2 mb-1">
							{markAllMutation.error instanceof Error
								? markAllMutation.error.message
								: "Không thể đánh dấu tất cả là đã đọc."}
						</InlineMessage>
					) : null}
					<div className="workspace-notifications-filters" role="tablist" aria-label="Lọc thông báo">
						<button
							type="button"
							role="tab"
							aria-selected={!unreadOnly}
							className={`workspace-notifications-filter${!unreadOnly ? " is-active" : ""}`}
							onClick={() => handleFilterChange(false)}
						>
							Tất cả
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={unreadOnly}
							className={`workspace-notifications-filter${unreadOnly ? " is-active" : ""}`}
							onClick={() => handleFilterChange(true)}
						>
							Chưa đọc{unreadCount > 0 ? ` (${countLabel})` : ""}
						</button>
					</div>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				{listQuery.isLoading ? (
					<p className="workspace-notifications-empty">Đang tải thông báo…</p>
				) : listQuery.isError ? (
					<div className="workspace-notifications-error">
						<InlineMessage tone="error">
							{listQuery.error instanceof Error ? listQuery.error.message : "Không thể tải thông báo."}
						</InlineMessage>
						<button type="button" onClick={() => void listQuery.refetch()}>
							Thử lại
						</button>
					</div>
				) : items.length > 0 ? (
					<div className="workspace-notifications-list">
						{items.map((item) => {
							const href = resolveNotificationHref(item, accountRole);
							return (
								<button
									type="button"
									className={`workspace-notification${item.read ? "" : " is-unread"}`}
									key={item.id}
									onClick={() => void handleSelect(item)}
								>
									<span
										className={`workspace-notification__dot${item.read ? " is-read" : ""}`}
										aria-hidden="true"
									/>
									<div className="workspace-notification__body">
										<div className="workspace-notification__meta">
											<span>{NOTIFICATION_TYPE_LABELS[item.type]}</span>
											<small>{formatDate(item.createdAt)}</small>
										</div>
										<strong>{item.title}</strong>
										<p>{item.content}</p>
										{href ? <span className="workspace-notification__link">Mở chi tiết →</span> : null}
									</div>
								</button>
							);
						})}
					</div>
				) : (
					<p className="workspace-notifications-empty">
						{unreadOnly ? "Bạn đã đọc hết thông báo." : "Bạn chưa có thông báo mới."}
					</p>
				)}
				{totalPages > 1 ? (
					<div className="workspace-notifications-pagination">
						<button
							type="button"
							disabled={effectivePage <= 0 || listQuery.isFetching}
							onClick={() => setPage(Math.max(0, effectivePage - 1))}
						>
							Trước
						</button>
						<span>
							Trang {effectivePage + 1}/{totalPages}
						</span>
						<button
							type="button"
							disabled={!listQuery.data?.hasNext || listQuery.isFetching}
							onClick={() => setPage(effectivePage + 1)}
						>
							Sau
						</button>
					</div>
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
