"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type WorkspaceNotification = {
	id: string;
	title: string;
	description: string;
	time: string;
	read?: boolean;
	href?: string;
	linkLabel?: string;
};

export function WorkspaceNotifications({
	items = [],
	prototype = false,
	error,
}: {
	items?: readonly WorkspaceNotification[];
	prototype?: boolean;
	error?: string | null;
}) {
	const unreadCount = items.filter((item) => !item.read).length;
	const countLabel = unreadCount > 99 ? "99+" : unreadCount;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className="workspace-notifications-trigger"
				aria-label={unreadCount ? `Thông báo, ${unreadCount} thông báo chưa đọc` : "Thông báo"}
			>
				<Bell aria-hidden="true" />
				{unreadCount > 0 && <span className="workspace-notifications-count">{countLabel}</span>}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side="bottom" className="workspace-notifications-menu">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Thông báo</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				{error ? <InlineMessage tone="error" className="mx-2">{error}</InlineMessage> : null}
				{items.length > 0 ? (
					<div className="workspace-notifications-list">
						{items.map((item) => (
							<article className="workspace-notification" key={item.id}>
								<span className={`workspace-notification__dot${item.read ? " is-read" : ""}`} aria-hidden="true" />
								<div>
									<strong>{item.title}</strong>
									<p>{item.description}</p>
									<small>{item.time}</small>
									{item.href?.startsWith("/") && !item.href.startsWith("//") ? (
										<Link className="workspace-notification__link" href={item.href}>
											{item.linkLabel ?? "Xem chi tiết"}
										</Link>
									) : null}
								</div>
							</article>
						))}
					</div>
				) : (
					<p className="workspace-notifications-empty">Bạn chưa có thông báo mới.</p>
				)}
				{prototype && <p className="workspace-notifications-note">Thông báo minh họa · chưa kết nối API</p>}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
