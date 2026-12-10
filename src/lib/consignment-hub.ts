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
			{ id: "offers", label: "Chấp nhận đề nghị giá", href: "/marketplace/my-hub/offers" },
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
