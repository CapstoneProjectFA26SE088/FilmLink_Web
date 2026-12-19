import {
	Archive,
	CalendarDays,
	ChartColumnIncreasing,
	ClipboardList,
	ContactRound,
	LayoutDashboard,
	MessageSquareText,
	SlidersHorizontal,
	UsersRound,
	WalletCards,
	type LucideIcon,
} from "lucide-react";

export type LabOwnerSection =
	| "overview"
	| "orders"
	| "services"
	| "machines"
	| "consignments"
	| "revenue"
	| "customers"
	| "reviews"
	| "settlements"
	| "profile";

export type LabOwnerOrder = {
	id: string;
	film: string;
	status: "Đang xử lý" | "Chờ tiếp nhận" | "Hoàn tất" | "Đã hủy";
};

export const labOwnerNavigation: { id: LabOwnerSection; label: string; icon: LucideIcon }[] = [
	{ id: "overview", label: "Tổng quan", icon: LayoutDashboard },
	{ id: "orders", label: "Hàng đợi đơn", icon: ClipboardList },
	{ id: "services", label: "Dịch vụ & bảng giá", icon: SlidersHorizontal },
	{ id: "machines", label: "Máy & lịch xử lý", icon: CalendarDays },
	{ id: "consignments", label: "Ký gửi", icon: Archive },
	{ id: "revenue", label: "Doanh thu", icon: ChartColumnIncreasing },
	{ id: "customers", label: "Khách hàng", icon: UsersRound },
	{ id: "reviews", label: "Đánh giá", icon: MessageSquareText },
	{ id: "settlements", label: "Công nợ", icon: WalletCards },
	{ id: "profile", label: "Hồ sơ Film Lab", icon: ContactRound },
];

// Dữ liệu minh hoạ cho đến khi backend có API đơn hàng và báo cáo Film Lab.
export const labOwnerOrders: LabOwnerOrder[] = [
	{ id: "FL-1001", film: "Kodak Gold 200", status: "Đang xử lý" },
	{ id: "FL-1002", film: "Ilford HP5+", status: "Chờ tiếp nhận" },
	{ id: "FL-1003", film: "Portra 400", status: "Hoàn tất" },
	{ id: "FL-8945088", film: "Kodak Gold 200", status: "Đã hủy" },
];

export const labOwnerServices = [
	{ name: "Tráng C41 + Scan", revenue: 320_000, share: 100 },
	{ name: "Tráng B&W + Scan", revenue: 0, share: 0 },
];

export const labOwnerSectionById = {
	...Object.fromEntries(labOwnerNavigation.map(({ id, label }) => [id, label])) as Record<LabOwnerSection, string>,
} satisfies Record<LabOwnerSection, string>;
