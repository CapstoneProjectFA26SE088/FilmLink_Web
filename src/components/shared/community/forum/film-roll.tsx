import styles from "./forum.module.css";

/** Cuộn phim màu theo chủ đề; `open` kéo đầu phim ra khỏi hộp. Chỉ trang trí, tên chủ đề luôn viết bên cạnh. */
export function FilmRoll({ topic, open = false }: { topic?: string; open?: boolean }) {
	return (
		<svg
			viewBox="0 0 52 37"
			className={styles.roll}
			data-topic={topic ?? "ALL"}
			data-open={open || undefined}
			aria-hidden="true"
			focusable="false"
		>
			<g className={styles.leader}>
				<path d="M24 9h22a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6q-4 0-5.5 4l-1.5 4q-1 2-3 2h-6z" />
				{[29, 35, 41].map((x) => (
					<rect key={x} x={x} y="11.5" width="3" height="3.5" rx="0.7" />
				))}
			</g>
			<rect x="10" y="1" width="9" height="5" rx="1.2" className={styles.metal} />
			<rect x="4" y="6" width="21" height="28" className={styles.paper} />
			<rect x="4" y="25" width="21" height="4" className={styles.band} />
			<rect x="17" y="6" width="8" height="28" className={styles.shade} />
			<rect x="2" y="4" width="25" height="4" rx="1.5" className={styles.metal} />
			<rect x="2" y="33" width="25" height="4" rx="1.5" className={styles.metal} />
		</svg>
	);
}

/** Vòng bút sáp đỏ, cách người chụp đánh dấu tấm ưng ý trên tờ contact. Dành riêng cho câu trả lời hay nhất. */
export function GreaseRing({ draw = false }: { draw?: boolean }) {
	return (
		<svg
			viewBox="0 0 100 100"
			preserveAspectRatio="none"
			className={styles.ring}
			data-draw={draw || undefined}
			aria-hidden="true"
			focusable="false"
		>
			<path pathLength="1" d="M66 7C42 1 13 12 6 38c-7 29 13 52 42 55 27 2 47-16 47-43C95 23 76 6 47 6 36 6 27 9 19 15" />
		</svg>
	);
}
