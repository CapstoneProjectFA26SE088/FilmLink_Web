"use client";

import { useState } from "react";

/** Phủ lên chữ viết tắt; thiếu ảnh hoặc link hết hạn thì chữ viết tắt bên dưới hiện lại. */
export function AccountPhoto({ url }: { url?: string | null }) {
	const [failedUrl, setFailedUrl] = useState<string | null>(null);
	if (!url || url === failedUrl) return null;
	return (
		// eslint-disable-next-line @next/next/no-img-element -- link có chữ ký, không đi qua image optimizer
		<img src={url} alt="" className="account-photo" onError={() => setFailedUrl(url)} />
	);
}
