"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cropSquare, moveCrop, type Crop, type Size } from "@/lib/avatar";
import styles from "./avatar-picker.module.css";

const ARROWS: Record<string, [number, number]> = {
	ArrowLeft: [-0.03, 0],
	ArrowRight: [0.03, 0],
	ArrowUp: [0, -0.03],
	ArrowDown: [0, 0.03],
};

export function PhotoCropper({ url, size, crop, onChange }: {
	url: string;
	size: Size;
	crop: Crop;
	onChange: (update: (current: Crop) => Crop) => void;
}) {
	const last = useRef<{ id: number; x: number; y: number } | null>(null);
	const { x, y, side } = cropSquare(size, crop);

	function drag(event: PointerEvent<HTMLDivElement>) {
		const from = last.current;
		if (!from || from.id !== event.pointerId) return;
		const frame = event.currentTarget.offsetWidth;
		const dx = (event.clientX - from.x) / frame;
		const dy = (event.clientY - from.y) / frame;
		last.current = { id: from.id, x: event.clientX, y: event.clientY };
		onChange((current) => moveCrop(size, current, dx, dy));
	}

	function nudge(event: KeyboardEvent<HTMLDivElement>) {
		const step = ARROWS[event.key];
		if (!step) return;
		event.preventDefault();
		onChange((current) => moveCrop(size, current, step[0], step[1]));
	}

	function release() {
		last.current = null;
	}

	return (
		<div
			className={styles.cropper}
			role="group"
			tabIndex={0}
			aria-label="Vùng căn ảnh. Kéo, hoặc dùng các phím mũi tên để di chuyển ảnh."
			onPointerDown={(event) => {
				if (last.current || event.button !== 0) return;
				event.currentTarget.setPointerCapture(event.pointerId);
				last.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
			}}
			onPointerMove={drag}
			onPointerUp={release}
			onPointerCancel={release}
			onKeyDown={nudge}
		>
			{/* eslint-disable-next-line @next/next/no-img-element -- ảnh blob cục bộ */}
			<img
				src={url}
				alt="Ảnh bạn vừa chọn"
				draggable={false}
				style={{
					width: `${(size.width / side) * 100}%`,
					height: `${(size.height / side) * 100}%`,
					left: `${(-x / side) * 100}%`,
					top: `${(-y / side) * 100}%`,
				}}
			/>
		</div>
	);
}
