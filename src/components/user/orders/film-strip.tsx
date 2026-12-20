import { Check } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { JourneyStep } from "@/lib/order-journey";
import { filmLabelColors } from "../services/film-canister";
import styles from "./film-strip.module.css";

const STATE_TEXT = { done: "đã xong", current: "đang diễn ra", upcoming: "chưa tới" } as const;

/** Tiến độ đơn là dải phim kéo ra khỏi hộp: khung nào xong thì hiện hình, khung chưa tới còn tối. */
export function FilmStrip({
	steps,
	halted,
	manufacturer,
	processCode = "",
}: {
	steps: JourneyStep[];
	halted: boolean;
	manufacturer?: string;
	processCode?: string;
}) {
	const label = filmLabelColors(manufacturer, processCode);
	return (
		<div className={styles.wrap} data-halted={halted || undefined}>
			<svg viewBox="0 0 64 120" className={styles.canister} aria-hidden="true" focusable="false">
				<rect x="22" y="0" width="20" height="12" rx="2" className={styles.metal} />
				<rect x="3" y="14" width="58" height="92" fill={label.paper} />
				<rect x="3" y="84" width="58" height="10" fill={label.band} />
				<rect x="3" y="14" width="13" height="92" fill="#fff" opacity="0.16" />
				<rect x="45" y="14" width="16" height="92" fill="#000" opacity="0.14" />
				<rect x="0" y="9" width="64" height="9" rx="2.5" className={styles.metal} />
				<rect x="0" y="102" width="64" height="9" rx="2.5" className={styles.metal} />
			</svg>
			<ol className={styles.strip}>
				{steps.map((step) => (
					<li key={step.key} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>
						<b>
							{step.state === "done" ? <Check aria-hidden="true" /> : null}
							{step.label}
						</b>
						<span className="sr-only">{STATE_TEXT[step.state]}</span>
						{step.at && step.state !== "upcoming" ? <time dateTime={step.at}>{formatDate(step.at)}</time> : null}
					</li>
				))}
			</ol>
		</div>
	);
}

/** Bản thu nhỏ cho danh sách đơn; trạng thái bằng chữ nằm ngay bên cạnh. */
export function MiniFilmStrip({ steps }: { steps: JourneyStep[] }) {
	return (
		<span className={styles.mini} aria-hidden="true">
			{steps.map((step) => (
				<i key={step.key} data-state={step.state} />
			))}
		</span>
	);
}
