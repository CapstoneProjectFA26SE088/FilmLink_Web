import { useSyncExternalStore } from "react";

const STORAGE_KEY = "filmlink:sidebar-collapsed";
const listeners = new Set<() => void>();
let collapsed: boolean | null = null;

function read() {
	if (collapsed === null) {
		try {
			collapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
		} catch {
			collapsed = false;
		}
	}
	return collapsed;
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function toggle() {
	collapsed = !read();
	try {
		window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
	} catch {
		// Storage bị chặn: vẫn thu gọn được trong phiên hiện tại.
	}
	listeners.forEach((listener) => listener());
}

/** Trạng thái thu gọn sidebar, nhớ lại giữa các trang và lần truy cập sau. */
export function useSidebarCollapsed() {
	return [useSyncExternalStore(subscribe, read, () => false), toggle] as const;
}
