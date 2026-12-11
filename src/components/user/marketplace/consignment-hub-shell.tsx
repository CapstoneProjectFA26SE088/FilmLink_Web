"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	CalendarDays,
	CalendarPlus,
	Camera,
	ChevronDown,
	ChevronUp,
	Handshake,
	PanelLeftClose,
	PanelLeftOpen,
	ShoppingBag,
	TrendingUp,
	Wallet,
} from "lucide-react";
import { cn } from "cn";
import { consignmentApi, fetchSellerItemsByStatuses } from "@/lib/consignment-api";
import {
	CONSIGNMENT_HUB_GROUPS,
	getConsignmentHubItem,
	readHubSidebarCollapsed,
	subscribeHubSidebarCollapsed,
	writeHubSidebarCollapsed,
	type ConsignmentHubSection,
} from "@/lib/consignment-hub";

const SECTION_ICONS: Record<ConsignmentHubSection, typeof CalendarPlus> = {
	booking: CalendarPlus,
	offers: Handshake,
	balance: Wallet,
	bookings: CalendarDays,
	items: Camera,
	sales: TrendingUp,
	purchases: ShoppingBag,
	payouts: Wallet,
};

export function ConsignmentHubShell({ children }: { children: ReactNode }) {
	const segment = useSelectedLayoutSegment() ?? "bookings";
	const activeItem = getConsignmentHubItem(segment) ?? CONSIGNMENT_HUB_GROUPS[1].items[0];
	const collapsed = useSyncExternalStore(
		subscribeHubSidebarCollapsed,
		readHubSidebarCollapsed,
		() => false,
	);

	const bookingsCountQuery = useQuery({
		queryKey: ["consignments", "hub-count", "bookings"],
		queryFn: () => consignmentApi.sellerBookings({ page: 0, size: 1 }),
		staleTime: 30_000,
	});
	const offersCountQuery = useQuery({
		queryKey: ["consignments", "hub-count", "offers"],
		queryFn: () =>
			fetchSellerItemsByStatuses(["AWAITING_SELLER_CONFIRMATION", "NEGOTIATING"], 50),
		staleTime: 30_000,
	});
	const itemsCountQuery = useQuery({
		queryKey: ["consignments", "hub-count", "items"],
		queryFn: () => consignmentApi.sellerItems({ page: 0, size: 1 }),
		staleTime: 30_000,
	});
	const salesCountQuery = useQuery({
		queryKey: ["consignments", "hub-count", "sales"],
		queryFn: () => consignmentApi.sellerSales({ page: 0, size: 1 }),
		staleTime: 30_000,
	});
	const purchasesCountQuery = useQuery({
		queryKey: ["consignment-sales", "hub-count", "purchases"],
		queryFn: () => consignmentApi.buyerSales({ page: 0, size: 1 }),
		staleTime: 30_000,
	});
	const payoutsCountQuery = useQuery({
		queryKey: ["me", "payouts", "hub-count"],
		queryFn: () => consignmentApi.myPayouts({ page: 0, size: 1 }),
		staleTime: 30_000,
	});

	const countsBySection: Partial<Record<ConsignmentHubSection, number>> = {
		offers: offersCountQuery.data?.length,
		bookings: bookingsCountQuery.data?.totalElements,
		items: itemsCountQuery.data?.totalElements,
		sales: salesCountQuery.data?.totalElements,
		purchases: purchasesCountQuery.data?.totalElements,
		payouts: payoutsCountQuery.data?.totalElements,
	};

	const ActiveIcon = SECTION_ICONS[activeItem.id];

	return (
		<div
			className={cn(
				"grid grid-cols-1 gap-6 items-start transition-[grid-template-columns] duration-200",
				collapsed
					? "lg:grid-cols-[76px_minmax(0,1fr)]"
					: "lg:grid-cols-[312px_minmax(0,1fr)]",
			)}
		>
			<aside
				aria-label="Phân mục ký gửi & đơn của tôi"
				className="rounded-xl border border-border bg-surface overflow-hidden"
			>
				<div
					className={cn(
						"flex items-center gap-2 border-b border-border px-3.5 py-3",
						collapsed ? "justify-between lg:justify-center lg:px-2" : "justify-between",
					)}
				>
					<div
						className={cn(
							"flex min-w-0 items-center gap-2",
							collapsed ? "lg:hidden" : "",
						)}
					>
						<ActiveIcon className="size-4 shrink-0 text-brand lg:hidden" aria-hidden="true" />
						<span className="truncate text-[13px] font-semibold uppercase tracking-wider text-text-muted">
							<span className="lg:hidden">{activeItem.label}</span>
							<span className="hidden lg:inline">Danh mục cá nhân</span>
						</span>
					</div>

					<button
						type="button"
						aria-expanded={!collapsed}
						aria-label={collapsed ? "Mở rộng danh mục ký gửi" : "Thu gọn danh mục ký gửi"}
						title={collapsed ? "Mở rộng danh mục" : "Thu gọn danh mục"}
						onClick={() => writeHubSidebarCollapsed(!collapsed)}
						className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-2.5 text-[13px] font-medium text-text-secondary transition-colors hover:border-brand/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						<span className="hidden lg:inline-flex items-center gap-1">
							{collapsed ? (
								<PanelLeftOpen className="size-4 shrink-0" aria-hidden="true" />
							) : (
								<>
									<PanelLeftClose className="size-3.5 shrink-0" aria-hidden="true" />
									<span>Thu gọn</span>
								</>
							)}
						</span>
						<span className="inline-flex items-center gap-1 lg:hidden">
							{collapsed ? (
								<>
									<span>Mở menu</span>
									<ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
								</>
							) : (
								<>
									<span>Thu gọn</span>
									<ChevronUp className="size-3.5 shrink-0" aria-hidden="true" />
								</>
							)}
						</span>
					</button>
				</div>

				<nav
					aria-label="Điều hướng chi tiết ký gửi"
					className={cn(
						"flex flex-col",
						collapsed ? "hidden lg:flex lg:p-2" : "p-3",
					)}
				>
					{CONSIGNMENT_HUB_GROUPS.map((group, groupIndex) => (
						<div
							key={group.id}
							className={cn(
								"flex flex-col gap-1",
								groupIndex > 0 ? "mt-3 border-t border-border pt-3" : "",
							)}
						>
							{!collapsed ? (
								<p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-text-muted">
									{group.title}
								</p>
							) : null}

							{group.items.map((item) => {
								const Icon = SECTION_ICONS[item.id];
								const isActive = segment === item.id;
								const count = countsBySection[item.id];
								return (
									<Link
										key={item.id}
										href={item.href}
										title={item.label}
										aria-current={isActive ? "page" : undefined}
										className={cn(
											"relative flex items-center rounded-lg text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
											collapsed
												? "lg:h-11 lg:w-full lg:justify-center lg:px-0 gap-2.5 px-2.5 py-2.5"
												: "justify-between gap-2.5 px-3 py-2.5",
											isActive
												? "bg-brand-soft text-brand font-semibold"
												: "text-text-secondary hover:bg-surface-muted hover:text-foreground font-medium",
										)}
									>
										<span
											className={cn(
												"flex min-w-0 items-center gap-2.5",
												collapsed ? "lg:justify-center" : "",
											)}
										>
											<Icon className="size-[18px] shrink-0" aria-hidden="true" />
											<span className={cn("truncate", collapsed ? "lg:sr-only" : "")}>
												{item.label}
											</span>
										</span>

										{item.hasCount && typeof count === "number" ? (
											<span
												className={cn(
													"inline-flex min-w-5 items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
													collapsed
														? "lg:absolute lg:top-1 lg:right-1 lg:min-w-4 lg:h-4 lg:px-1 lg:text-[10px]"
														: "",
													isActive
														? "bg-brand text-brand-foreground"
														: item.id === "offers" && count > 0
															? "bg-amber-500/15 text-amber-800 dark:text-amber-200"
															: "bg-surface-muted text-text-secondary",
												)}
											>
												{count}
											</span>
										) : null}
									</Link>
								);
							})}
						</div>
					))}
				</nav>
			</aside>

			<div className="min-w-0 rounded-xl border border-border bg-surface p-5 sm:p-7">
				{children}
			</div>
		</div>
	);
}
