"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribeOnlineStatus(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

export function OfflineBanner() {
  const isOnline = useSyncExternalStore(subscribeOnlineStatus, getOnlineSnapshot, () => true);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="offline-banner"
      className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning sm:mx-6"
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      <span>Đang mất kết nối mạng — dữ liệu hiển thị có thể chưa cập nhật.</span>
    </div>
  );
}
