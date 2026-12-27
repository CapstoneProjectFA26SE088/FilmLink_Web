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

function hasControlChars(value: string): boolean {
	for (let index = 0; index < value.length; index += 1) {
		const code = value.charCodeAt(index);
		if (code <= 31 || code === 127) {
			return true;
		}
	}
	return false;
}

const ROLE_ALLOWED_PREFIXES: Readonly<Record<string, readonly string[]>> = {
	FILM_LAB_OWNER: ["/lab-owner", "/community", "/marketplace", "/dashboard"],
	ADMIN: ["/admin", "/community", "/dashboard"],
	MODERATOR: ["/moderation", "/community", "/dashboard"],
	PHOTOGRAPHY_EXPERT: ["/expert", "/community", "/orders", "/archive", "/marketplace", "/ai-support", "/services", "/dashboard"],
	PHOTOGRAPHER: ["/orders", "/archive", "/marketplace", "/ai-support", "/services", "/community", "/dashboard", "/expert"],
};

function matchesPrefix(path: string, prefix: string): boolean {
	return (
		path === prefix ||
		path.startsWith(`${prefix}/`) ||
		path.startsWith(`${prefix}?`) ||
		path.startsWith(`${prefix}#`)
	);
}

export function isSafeInternalPath(value: string | null | undefined): value is string {
	if (!value || hasControlChars(value)) return false;
	const trimmed = value.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
	if (trimmed.includes("\\")) return false;
	if (matchesPrefix(trimmed.toLowerCase(), "/api")) return false;
	if (DANGEROUS_SCHEME.test(trimmed)) return false;
	return true;
}

/** Backend ghi link đơn theo vai trò: `/orders/{id}`, `/lab/orders/{id}`, `/admin/orders/{id}`. */
const ORDER_LINK = /^(?:\/lab|\/admin)?\/orders\/(\d+)\/?$/;

/** Admin không có trang riêng cho từng đơn: mở bảng chi tiết trong danh sách. */
const adminOrderHref = (orderId: number | string) => `/admin/orders?open=${orderId}`;

function remapLinkPathForRole(path: string, role?: string | null): string | null {
	const normalizedRole = role?.trim().toUpperCase() || "PHOTOGRAPHER";
	const orderId = ORDER_LINK.exec(path)?.[1];
	if (orderId && normalizedRole === "FILM_LAB_OWNER") return `/lab-owner/orders/${orderId}`;
	if (orderId && normalizedRole === "ADMIN") return adminOrderHref(orderId);
	if (normalizedRole === "FILM_LAB_OWNER") {
		if (matchesPrefix(path, "/orders")) return `/lab-owner${path}`;
		if (matchesPrefix(path, "/consignments")) return "/lab-owner/consignments";
	} else if (normalizedRole === "ADMIN") {
		if (matchesPrefix(path, "/orders")) return "/admin/orders";
		if (matchesPrefix(path, "/consignments")) return "/admin/marketplace";
	} else if (matchesPrefix(path, "/consignments")) {
		return "/marketplace?tab=mine";
	}
	const allowed = ROLE_ALLOWED_PREFIXES[normalizedRole] ?? ROLE_ALLOWED_PREFIXES.PHOTOGRAPHER;
	return allowed.some((prefix) => matchesPrefix(path, prefix)) ? path : null;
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
		const mapped = remapLinkPathForRole(item.linkPath.trim(), role);
		if (mapped) {
			return mapped;
		}
	}

	const targetType = item.targetType?.trim().toUpperCase() ?? "";
	const targetId = item.targetId;

	if (targetType === "SERVICE_ORDER" || targetType === "ORDER") {
		if (targetId) {
			if (isLabOwner) return `/lab-owner/orders/${targetId}`;
			if (isAdmin) return adminOrderHref(targetId);
			return `/orders/${targetId}`;
		}
		return isLabOwner ? "/lab-owner/orders" : isAdmin ? "/admin/orders" : "/orders";
	}

	if (targetType === "CONSIGNMENT_LISTING") {
		if (isLabOwner) return "/lab-owner/consignments";
		return targetId ? `/marketplace/${targetId}` : "/marketplace";
	}

	if (targetType.startsWith("CONSIGNMENT")) {
		return isLabOwner ? "/lab-owner/consignments" : isAdmin ? "/admin/marketplace" : "/marketplace?tab=mine";
	}

	if (targetType === "ARCHIVE_ROLL") {
		return targetId ? `/archive/${targetId}` : "/archive";
	}

	if (targetType === "MACHINE" || targetType === "MACHINE_INCIDENT") {
		return isLabOwner ? "/lab-owner/machines" : null;
	}

	if (targetType === "PAYOUT" || targetType === "COMMISSION_DEBT") {
		return isLabOwner ? "/lab-owner/settlements" : isAdmin ? "/admin/payments" : "/marketplace?tab=mine";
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
