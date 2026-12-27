"use client";

import { usePathname, useSearchParams } from "next/navigation";

/**
 * Bộ lọc nằm trên URL để tải lại, chia sẻ hoặc bấm Quay lại vẫn còn.
 * Dùng history trực tiếp để giao diện phản hồi ngay, không chờ server dựng lại trang.
 */
export function useUrlParams() {
	const pathname = usePathname();
	const params = useSearchParams();

	function update(changes: Record<string, string | number | null>) {
		const next = new URLSearchParams(window.location.search);
		for (const [key, value] of Object.entries(changes)) {
			if (value === null || value === "") next.delete(key);
			else next.set(key, String(value));
		}
		const qs = next.toString();
		window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
	}

	return [params, update] as const;
}
