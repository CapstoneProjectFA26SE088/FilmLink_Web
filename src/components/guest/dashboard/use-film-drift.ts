import { useEffect, useRef, useSyncExternalStore } from "react";

/** Vận tốc tính theo chiều cao dải phim mỗi giây, nên màn hình nào nhìn cũng như nhau (đo được: 55px/giây ở màn hình 1920px, 40px/giây trên điện thoại). */
const SPEED = 0.145;
/** Thời gian để phim tăng tốc / dừng hẳn và để trượt tới ảnh kế tiếp (ms). */
const EASE_MS = 420;
/** Sau khi người xem tự vuốt, chờ bấy lâu rồi mới chạy tiếp (ms). */
const REST_MS = 2200;

const REDUCED = "(prefers-reduced-motion: reduce)";
function watchReduced(onChange: () => void) {
	const query = window.matchMedia(REDUCED);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}
export function useReducedMotion() {
	return useSyncExternalStore(watchReduced, () => window.matchMedia(REDUCED).matches, () => false);
}

/**
 * Kéo phim chậm ra khỏi khe hộp, lặp vô tận.
 * Khung cuộn `viewRef` chứa `filmRef` gồm hai bản giống hệt nhau, nên nhảy đúng một bản thì mắt không thấy.
 * Phần nguyên của vị trí đi vào scrollLeft (vẫn vuốt, lăn chuột, dùng phím được),
 * phần lẻ đi vào transform để chuyển động chậm không bị giật từng pixel.
 */
export function useFilmDrift(playing: boolean) {
	const viewRef = useRef<HTMLDivElement>(null);
	const filmRef = useRef<HTMLDivElement>(null);
	const playingRef = useRef(playing);
	const glideRef = useRef(0);

	useEffect(() => {
		playingRef.current = playing;
	}, [playing]);

	useEffect(() => {
		const box = viewRef.current;
		const strip = filmRef.current;
		if (!box || !strip) return;

		let loop = strip.scrollWidth / 2;
		let position = loop - 24;
		let written = -1;
		let velocity = 0;
		let last = 0;
		let restUntil = 0;
		let hovered = false;
		let frame = 0;

		const write = () => {
			box.scrollLeft = position;
			written = box.scrollLeft;
			strip.style.transform = `translate3d(${written - position}px, 0, 0)`;
		};
		const wrap = () => {
			if (position < 1) position += loop;
			else if (position > box.scrollWidth - box.clientWidth - 1) position -= loop;
		};

		const tick = (now: number) => {
			frame = requestAnimationFrame(tick);
			const dt = Math.min(now - last, 64);
			last = now;

			// Vị trí khác với lần ghi trước: người xem vừa tự cuộn.
			if (Math.abs(box.scrollLeft - written) > 1) {
				position = box.scrollLeft;
				velocity = 0;
				glideRef.current = 0;
				restUntil = now + REST_MS;
				strip.style.transform = "none";
				written = box.scrollLeft;
				const before = position;
				wrap();
				if (position !== before) write();
				return;
			}

			const ease = 1 - Math.exp(-dt / EASE_MS);
			const focused = box.contains(document.activeElement) && document.activeElement?.matches(":focus-visible");
			const run = playingRef.current && !hovered && !focused && now > restUntil;
			velocity += ((run ? box.clientHeight * SPEED : 0) - velocity) * ease;
			const glide = glideRef.current * ease;
			glideRef.current = Math.abs(glideRef.current - glide) < 0.3 ? 0 : glideRef.current - glide;
			const step = glide - (velocity * dt) / 1000;
			if (Math.abs(step) < 0.002) return;
			position += step;
			wrap();
			write();
		};
		const start = () => {
			cancelAnimationFrame(frame);
			last = performance.now();
			frame = requestAnimationFrame(tick);
		};

		const enter = (event: PointerEvent) => {
			if (event.pointerType === "mouse") hovered = true;
		};
		const leave = () => {
			hovered = false;
		};
		box.addEventListener("pointerenter", enter);
		box.addEventListener("pointerleave", leave);

		// Khổ phim đổi theo bề rộng cửa sổ: giữ nguyên chỗ đang xem.
		const resize = new ResizeObserver(() => {
			const next = strip.scrollWidth / 2;
			if (!next || next === loop) return;
			position = (position / loop) * next;
			loop = next;
			wrap();
			write();
		});
		resize.observe(strip);

		// Chỉ chạy khi dải phim đang nằm trên màn hình.
		const visible = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) start();
			else cancelAnimationFrame(frame);
		});
		visible.observe(box);
		write();

		return () => {
			cancelAnimationFrame(frame);
			resize.disconnect();
			visible.disconnect();
			box.removeEventListener("pointerenter", enter);
			box.removeEventListener("pointerleave", leave);
		};
	}, []);

	/** Trượt êm một đoạn; khi người dùng tắt chuyển động thì nhảy thẳng. */
	function glide(distance: number) {
		if (window.matchMedia(REDUCED).matches) viewRef.current?.scrollBy({ left: distance, behavior: "instant" });
		else glideRef.current += distance;
	}

	return { viewRef, filmRef, glide };
}
