"use client";

import { useEffect, useState } from "react";

const MAX_RETRIES = 3;

/**
 * DiceBear giới hạn số yêu cầu mỗi giây, nên ảnh lỗi được tải lại vài lần, giãn cách tăng dần.
 * Đặt key={url} ở nơi gọi để bắt đầu lại khi đổi nhân vật.
 */
export function CharacterImage({ url, alt = "", className, onFail }: {
	url: string;
	alt?: string;
	className?: string;
	onFail?: () => void;
}) {
	const [attempt, setAttempt] = useState(0);
	const [waiting, setWaiting] = useState(false);

	useEffect(() => {
		if (!waiting) return;
		const timer = window.setTimeout(() => {
			setAttempt((current) => current + 1);
			setWaiting(false);
		}, 700 * 2 ** attempt + Math.random() * 500);
		return () => window.clearTimeout(timer);
	}, [attempt, waiting]);

	if (waiting) return null;
	return (
		// eslint-disable-next-line @next/next/no-img-element -- SVG từ DiceBear, không cần tối ưu
		<img
			key={attempt}
			src={url}
			alt={alt}
			className={className}
			draggable={false}
			onError={() => (attempt < MAX_RETRIES ? setWaiting(true) : onFail?.())}
		/>
	);
}
