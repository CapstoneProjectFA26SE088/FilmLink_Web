export const NOTIFICATION_TYPE_LABELS = {
	SECURITY: "Bảo mật",
	ORDER_STATUS: "Đơn dịch vụ",
	PAYMENT: "Thanh toán",
	COMMISSION_DEBT: "Hoa hồng & Công nợ",
	MARKETPLACE: "Ký gửi",
	MODERATION: "Kiểm duyệt",
	COMMUNITY: "Cộng đồng",
	SYSTEM: "Hệ thống",
} as const;

export type NotificationType = keyof typeof NOTIFICATION_TYPE_LABELS;

const DANGEROUS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export function isSafeInternalPath(value: string | null | undefined): value is string {
	if (!value) return false;
	const trimmed = value.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
	if (trimmed.includes("\\") || trimmed.includes("\u0000")) return false;
	if (DANGEROUS_SCHEME.test(trimmed)) return false;
	return true;
}

export function resolveNotificationHref(
	item: {
		linkPath?: string | null;
		targetType?: string | null;
		targetId?: number | null;
	},
	role?: string | null,
): string | null {
	const isLabOwner = role === "FILM_LAB_OWNER";
	const isAdmin = role === "ADMIN";
	const isModerator = role === "MODERATOR";

	if (isSafeInternalPath(item.linkPath)) {
		const path = item.linkPath.trim();
		if (isLabOwner && (path === "/orders" || path.startsWith("/orders/"))) {
			return `/lab-owner${path}`;
		}
		if (isLabOwner && (path === "/consignments" || path.startsWith("/consignments/"))) {
			return "/lab-owner/consignments";
		}
		return path;
	}

	const targetType = item.targetType?.trim().toUpperCase() ?? "";
	const targetId = item.targetId;

	if (targetType === "SERVICE_ORDER" || targetType === "ORDER") {
		if (targetId) {
			if (isLabOwner) return `/lab-owner/orders/${targetId}`;
			if (isAdmin) return "/admin/orders";
			return `/orders/${targetId}`;
		}
		return isLabOwner ? "/lab-owner/orders" : isAdmin ? "/admin/orders" : "/orders";
	}

	if (targetType === "CONSIGNMENT_LISTING") {
		if (isLabOwner) return "/lab-owner/consignments";
		return targetId ? `/marketplace/${targetId}` : "/marketplace";
	}

	if (targetType.startsWith("CONSIGNMENT")) {
		return isLabOwner ? "/lab-owner/consignments" : "/marketplace";
	}

	if (targetType === "ARCHIVE_ROLL") {
		return targetId ? `/archive/${targetId}` : "/archive";
	}

	if (targetType === "MACHINE" || targetType === "MACHINE_INCIDENT") {
		return isLabOwner ? "/lab-owner/machines" : null;
	}

	if (targetType === "PAYOUT" || targetType === "COMMISSION_DEBT") {
		return isLabOwner ? "/lab-owner/settlements" : isAdmin ? "/admin/payments" : "/marketplace";
	}

	if (targetType === "PAYMENT") {
		return targetId && !isLabOwner && !isAdmin ? `/orders/${targetId}` : isAdmin ? "/admin/payments" : "/orders";
	}

	if (targetType === "REPORT" || targetType === "MODERATION") {
		return isModerator ? "/moderation/reports" : isAdmin ? "/admin/moderation" : null;
	}

	if (targetType === "KNOWLEDGE_BASE" || targetType === "ARTICLE") {
		return isModerator ? "/moderation/knowledge-base" : "/community";
	}

	if (targetType === "COMMUNITY_POST" || targetType === "WORKSHOP") {
		return "/community";
	}

	return null;
}
