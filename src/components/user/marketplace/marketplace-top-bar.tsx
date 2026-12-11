"use client";

import Link from "next/link";
import { CalendarPlus, ClipboardList, Store } from "lucide-react";
import { cn } from "cn";

export function MarketplaceTopBar({
	activeView,
}: {
	activeView: "catalog" | "hub";
}) {
	return (
		<div className="mt-2 sm:mt-0 mb-6 flex flex-wrap items-center justify-between gap-3">
			<nav
				aria-label="Điều hướng chợ ký gửi"
				className="inline-flex w-full sm:w-auto items-center gap-1 rounded-full border border-border bg-surface-muted p-1"
			>
				<Link
					href="/marketplace"
					aria-current={activeView === "catalog" ? "page" : undefined}
					className={cn(
						"inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
						activeView === "catalog"
							? "bg-brand text-brand-foreground shadow-xs font-semibold"
							: "text-text-secondary hover:bg-surface hover:text-foreground",
					)}
				>
					<Store className="size-4 shrink-0" aria-hidden="true" />
					<span>Chợ thiết bị</span>
				</Link>
				<Link
					href="/marketplace/my-hub/bookings"
					aria-current={activeView === "hub" ? "page" : undefined}
					className={cn(
						"inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
						activeView === "hub"
							? "bg-brand text-brand-foreground shadow-xs font-semibold"
							: "text-text-secondary hover:bg-surface hover:text-foreground",
					)}
				>
					<ClipboardList className="size-4 shrink-0" aria-hidden="true" />
					<span>Ký gửi &amp; Đơn của tôi</span>
				</Link>
			</nav>

			{activeView === "catalog" ? (
				<Link
					href="/marketplace/my-hub/booking"
					className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground whitespace-nowrap transition-colors hover:border-brand hover:bg-brand-soft/60 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					<CalendarPlus className="size-4 shrink-0 text-brand" aria-hidden="true" />
					<span>Đặt lịch ký gửi</span>
				</Link>
			) : null}
		</div>
	);
}
