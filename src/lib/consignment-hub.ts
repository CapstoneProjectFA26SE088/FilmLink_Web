export const CONSIGNMENT_HUB_SECTIONS = [
	"booking",
	"offers",
	"balance",
	"bookings",
	"items",
	"sales",
	"purchases",
	"payouts",
] as const;

export type ConsignmentHubSection = (typeof CONSIGNMENT_HUB_SECTIONS)[number];

export type ConsignmentTrackingSection =
	| "bookings"
	| "items"
	| "sales"
	| "purchases"
	| "payouts";

export type ConsignmentHubNavItem = {
	id: ConsignmentHubSection;
	label: string;
	href: string;
	hasCount?: boolean;
};

export const CONSIGNMENT_HUB_GROUPS: readonly {
	id: "actions" | "tracking";
	title: string;
	items: readonly ConsignmentHubNavItem[];
}[] = [
	{
		id: "actions",
		title: "KÝ GỬI THIẾT BỊ",
		items: [
			{ id: "booking", label: "Đặt lịch ký gửi", href: "/marketplace/my-hub/booking" },
			{
				id: "offers",
				label: "Duyệt giá đề xuất",
				href: "/marketplace/my-hub/offers",
				hasCount: true,
			},
			{ id: "balance", label: "Tài khoản nhận tiền", href: "/marketplace/my-hub/balance" },
		],
	},
	{
		id: "tracking",
		title: "THEO DÕI & GIAO DỊCH",
		items: [
			{
				id: "bookings",
				label: "Lịch hẹn gửi máy",
				href: "/marketplace/my-hub/bookings",
				hasCount: true,
			},
			{
				id: "items",
				label: "Thiết bị đang gửi",
				href: "/marketplace/my-hub/items",
				hasCount: true,
			},
			{
				id: "sales",
				label: "Doanh số ký gửi",
				href: "/marketplace/my-hub/sales",
				hasCount: true,
			},
			{
				id: "purchases",
				label: "Đơn mua của tôi",
				href: "/marketplace/my-hub/purchases",
				hasCount: true,
			},
			{
				id: "payouts",
				label: "Đợt chi trả",
				href: "/marketplace/my-hub/payouts",
				hasCount: true,
			},
		],
	},
] as const;

const SECTION_SET = new Set<string>(CONSIGNMENT_HUB_SECTIONS);

export function isConsignmentHubSection(value: string): value is ConsignmentHubSection {
	return SECTION_SET.has(value);
}

export function getConsignmentHubItem(section: string): ConsignmentHubNavItem | undefined {
	for (const group of CONSIGNMENT_HUB_GROUPS) {
		const found = group.items.find((item) => item.id === section);
		if (found) return found;
	}
	return undefined;
}

export function resolveLegacyMarketplaceRedirect(tab: string | null | undefined): string | null {
	if (tab === "mine") return "/marketplace/my-hub/bookings";
	if (tab === "booking") return "/marketplace/my-hub/booking";
	if (tab === "offers") return "/marketplace/my-hub/offers";
	if (tab === "balance") return "/marketplace/my-hub/balance";
	return null;
}

export const CONSIGNMENT_LIFECYCLE_GROUP_IDS = [
	"ALL",
	"NEGOTIATION",
	"SELLING",
	"CLOSED",
] as const;

export type ConsignmentLifecycleGroup = (typeof CONSIGNMENT_LIFECYCLE_GROUP_IDS)[number];

export const CONSIGNMENT_LIFECYCLE_GROUPS: readonly {
	id: ConsignmentLifecycleGroup;
	sellerLabel: string;
	labLabel: string;
	statuses: readonly string[];
}[] = [
	{
		id: "ALL",
		sellerLabel: "Tất cả",
		labLabel: "Tất cả",
		statuses: [],
	},
	{
		id: "NEGOTIATION",
		sellerLabel: "Đang kiểm định & thương lượng",
		labLabel: "Đang kiểm định / Thương lượng",
		statuses: [
			"AWAITING_DROP_OFF",
			"AWAITING_INSPECTION",
			"AWAITING_SELLER_CONFIRMATION",
			"NEGOTIATING",
		],
	},
	{
		id: "SELLING",
		sellerLabel: "Đang mở bán",
		labLabel: "Đang mở bán",
		statuses: ["READY_TO_LIST", "LISTED"],
	},
	{
		id: "CLOSED",
		sellerLabel: "Đã bán & đã đóng",
		labLabel: "Đã bán / Đã đóng",
		statuses: ["SOLD", "AWAITING_COLLECTION", "COLLECTED", "CANCELLED", "LOST_OR_DAMAGED"],
	},
] as const;

export function getGroupStatuses(
	group: ConsignmentLifecycleGroup,
	perspective: "seller" | "lab" = "seller",
): readonly string[] {
	void perspective;
	return CONSIGNMENT_LIFECYCLE_GROUPS.find((entry) => entry.id === group)?.statuses ?? [];
}

export function mergeConsignmentItemPages<
	T extends { id: number; pendingOffer?: { id: number } | null },
>(pages: ReadonlyArray<{ content: readonly T[] }>): T[] {
	const seen = new Map<number, T>();
	for (const page of pages) {
		for (const item of page.content) {
			if (!seen.has(item.id)) {
				seen.set(item.id, item);
			}
		}
	}
	return [...seen.values()].sort((a, b) => {
		const aPending = a.pendingOffer ? 0 : 1;
		const bPending = b.pendingOffer ? 0 : 1;
		if (aPending !== bPending) return aPending - bPending;
		return b.id - a.id;
	});
}

export type OfferDeadlineState = {
	expired: boolean;
	urgent: boolean;
	remainingLabel: string;
};

export function getOfferDeadlineState(
	responseDueAt: string | null | undefined,
	nowMs = Date.now(),
): OfferDeadlineState {
	if (!responseDueAt) {
		return { expired: false, urgent: false, remainingLabel: "Không rõ thời hạn" };
	}
	const dueMs = Date.parse(responseDueAt);
	if (Number.isNaN(dueMs)) {
		return { expired: false, urgent: false, remainingLabel: "Không rõ thời hạn" };
	}
	const diffMs = dueMs - nowMs;
	if (diffMs <= 0) {
		return { expired: true, urgent: false, remainingLabel: "Đã quá hạn phản hồi" };
	}
	const totalMinutes = Math.floor(diffMs / 60_000);
	if (totalMinutes < 60) {
		return {
			expired: false,
			urgent: true,
			remainingLabel: `Còn ${Math.max(1, totalMinutes)} phút`,
		};
	}
	const totalHours = Math.floor(totalMinutes / 60);
	if (totalHours < 24) {
		const remMinutes = totalMinutes % 60;
		return {
			expired: false,
			urgent: totalHours < 6,
			remainingLabel:
				remMinutes > 0 ? `Còn ${totalHours} giờ ${remMinutes} phút` : `Còn ${totalHours} giờ`,
		};
	}
	const days = Math.floor(totalHours / 24);
	const remHours = totalHours % 24;
	return {
		expired: false,
		urgent: false,
		remainingLabel: remHours > 0 ? `Còn ${days} ngày ${remHours} giờ` : `Còn ${days} ngày`,
	};
}

export const CONSIGNMENT_HUB_SIDEBAR_STORAGE_KEY =
	"filmlink:consignment-hub-sidebar-collapsed";
export const CONSIGNMENT_HUB_SIDEBAR_EVENT =
	"filmlink:consignment-hub-sidebar-change";

export function readHubSidebarCollapsed(): boolean {
	if (typeof window === "undefined") return false;
	try {
		return window.localStorage.getItem(CONSIGNMENT_HUB_SIDEBAR_STORAGE_KEY) === "1";
	} catch {
		return false;
	}
}

export function writeHubSidebarCollapsed(collapsed: boolean): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			CONSIGNMENT_HUB_SIDEBAR_STORAGE_KEY,
			collapsed ? "1" : "0",
		);
		window.dispatchEvent(new Event(CONSIGNMENT_HUB_SIDEBAR_EVENT));
	} catch {
		// Ignore private-browsing storage write restrictions cleanly.
	}
}

export function subscribeHubSidebarCollapsed(callback: () => void): () => void {
	if (typeof window === "undefined") return () => {};
	const onStorage = (event: StorageEvent) => {
		if (event.key === null || event.key === CONSIGNMENT_HUB_SIDEBAR_STORAGE_KEY) {
			callback();
		}
	};
	window.addEventListener("storage", onStorage);
	window.addEventListener(CONSIGNMENT_HUB_SIDEBAR_EVENT, callback);
	return () => {
		window.removeEventListener("storage", onStorage);
		window.removeEventListener(CONSIGNMENT_HUB_SIDEBAR_EVENT, callback);
	};
}
