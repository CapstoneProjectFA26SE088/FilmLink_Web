import {
	Building2,
	CircleDollarSign,
	Database,
	Flag,
	GraduationCap,
	History,
	LayoutDashboard,
	Layers3,
	Library,
	PackageSearch,
	ShieldAlert,
	SlidersHorizontal,
	UsersRound,
	type LucideIcon,
} from "lucide-react";

export type PendingKey = "labs" | "experts" | "reports";
export type AdminNavItem = { href: string; label: string; icon: LucideIcon; pending?: PendingKey };
export type AdminNavGroup = { title?: string; items: AdminNavItem[] };

export const ADMIN_NAVIGATION: AdminNavGroup[] = [
	{ items: [{ href: "/admin", label: "Tổng quan", icon: LayoutDashboard }] },
	{
		title: "Xét duyệt",
		items: [
			{ href: "/admin/labs", label: "Hồ sơ Film Lab", icon: Building2, pending: "labs" },
			{ href: "/admin/experts", label: "Hồ sơ chuyên gia", icon: GraduationCap, pending: "experts" },
			{ href: "/admin/moderation", label: "Kiểm duyệt nội dung", icon: ShieldAlert, pending: "reports" },
			{ href: "/admin/knowledge-base", label: "Knowledge Base", icon: Library },
		],
	},
	{
		title: "Vận hành",
		items: [
			{ href: "/admin/orders", label: "Đơn dịch vụ", icon: PackageSearch },
			{ href: "/admin/complaints", label: "Khiếu nại", icon: Flag },
		],
	},
	{
		title: "Tài chính",
		items: [
			{ href: "/admin/payments", label: "Thanh toán & công nợ", icon: CircleDollarSign },
			{ href: "/admin/subscriptions", label: "Gói đăng ký", icon: Layers3 },
		],
	},
	{
		title: "Hệ thống",
		items: [
			{ href: "/admin/users", label: "Người dùng", icon: UsersRound },
			{ href: "/admin/catalog", label: "Danh mục kỹ thuật", icon: Database },
			{ href: "/admin/settings", label: "Cấu hình", icon: SlidersHorizontal },
			{ href: "/admin/audit-logs", label: "Nhật ký hoạt động", icon: History },
		],
	},
];
