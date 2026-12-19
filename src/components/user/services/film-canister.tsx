import { cn } from "cn";
import styles from "./film-canister.module.css";

type Label = { paper: string; ink: string; band: string };

/** Màu nhãn gợi đúng vỏ cuộn ngoài đời để người đặt nhận ra phim của mình; không dùng logo hãng. */
const BRAND_LABELS: Record<string, Label> = {
	kodak: { paper: "#f6b221", ink: "#2a1a08", band: "#c8281e" },
	fujifilm: { paper: "#1f7a48", ink: "#ffffff", band: "#e4efdf" },
	ilford: { paper: "#f7f4ee", ink: "#1c1a18", band: "#1c1a18" },
	cinestill: { paper: "#b9352a", ink: "#ffffff", band: "#f0c36b" },
	foma: { paper: "#245f9e", ink: "#ffffff", band: "#d8e3ef" },
	kentmere: { paper: "#5a5650", ink: "#ffffff", band: "#cfc6b6" },
	harman: { paper: "#c9481d", ink: "#ffffff", band: "#2b2724" },
	lomography: { paper: "#226f6b", ink: "#ffffff", band: "#f3c13a" },
};

/** Nhãn giấy kraft khi chưa chọn phim; vạch màu theo quy trình tráng. */
const PROCESS_BANDS: Record<string, string> = { C41: "#d93d14", BW: "#2f2c28", E6: "#2c6cae", ECN2: "#2f8f8a" };

export function filmLabelColors(manufacturer: string | undefined, processCode: string): Label {
	return (
		(manufacturer && BRAND_LABELS[manufacturer.trim().toLowerCase()]) || {
			paper: "#ead9b8",
			ink: "#4a3622",
			band: PROCESS_BANDS[processCode] ?? "#8a7458",
		}
	);
}

function wrapLabel(text: string, maxChars: number, maxLines: number) {
	const lines: string[] = [];
	for (const word of text.trim().split(/\s+/)) {
		const last = lines.at(-1);
		if (last !== undefined && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word.length > maxChars + 2 ? `${word.slice(0, maxChars + 1)}…` : word);
	}
	if (lines.length <= maxLines) return lines;
	return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1].slice(0, maxChars - 1)}…`];
}

const HOLES = [74, 84, 94, 104, 114, 124];

/**
 * Vỏ cuộn phim vẽ theo khổ: hộp 35mm kéo đầu phim, hoặc lõi 120 quấn giấy.
 * Chỉ để nhìn cho dễ nhận, mọi thông tin trên nhãn đều có ở ô nhập bên cạnh.
 */
export function FilmCanister({
	formatCode,
	processCode,
	text,
	manufacturer,
	handwritten = false,
	className,
}: {
	formatCode: string;
	processCode: string;
	text: string;
	manufacturer?: string;
	/** Phim khách tự ghi tên: chữ viết tay trên nhãn giấy. */
	handwritten?: boolean;
	className?: string;
}) {
	const label = filmLabelColors(manufacturer, processCode);
	const medium = formatCode === "120";
	const lines = wrapLabel(text, medium ? 14 : 7, medium ? 2 : 3);
	const size = medium ? 12.5 : 10.5;
	const centerX = medium ? 70 : 37;
	const centerY = medium ? 46 : 45;

	return (
		<svg viewBox="0 0 140 100" className={cn(styles.canister, className)} aria-hidden="true" focusable="false">
			{medium ? (
				<>
					<rect x="20" y="22" width="100" height="56" rx="3" fill={label.paper} />
					<rect x="20" y="64" width="100" height="7" fill={label.band} />
					<rect x="20" y="22" width="100" height="14" rx="3" className={styles.light} />
					<rect x="20" y="58" width="100" height="20" rx="3" className={styles.shade} />
					<rect x="12" y="14" width="9" height="72" rx="3.5" className={styles.metal} />
					<rect x="119" y="14" width="9" height="72" rx="3.5" className={styles.metal} />
					<rect x="6" y="42" width="7" height="16" rx="2" className={styles.metal} />
					<rect x="127" y="42" width="7" height="16" rx="2" className={styles.metal} />
				</>
			) : (
				<>
					<path d="M64 20h66a5 5 0 0 1 5 5v24a6 6 0 0 1-6 6h-14q-9 0-13 8l-5 10q-3 7-11 7H64z" className={styles.film} />
					{HOLES.map((x) => (
						<rect key={x} x={x} y="24" width="5.5" height="7" rx="1.4" className={styles.hole} />
					))}
					{HOLES.slice(0, 2).map((x) => (
						<rect key={x} x={x} y="69" width="5.5" height="7" rx="1.4" className={styles.hole} />
					))}
					<rect x="28" y="3" width="18" height="10" rx="2" className={styles.metal} />
					<rect x="8" y="14" width="58" height="74" fill={label.paper} />
					<rect x="8" y="73" width="58" height="8" fill={label.band} />
					<rect x="8" y="14" width="13" height="74" className={styles.light} />
					<rect x="49" y="14" width="17" height="74" className={styles.shade} />
					<rect x="5" y="10" width="64" height="8" rx="2.5" className={styles.metal} />
					<rect x="5" y="86" width="64" height="8" rx="2.5" className={styles.metal} />
				</>
			)}
			<text
				x={centerX}
				y={centerY - ((lines.length - 1) * (size + 2)) / 2 + size * 0.35}
				fill={label.ink}
				fontSize={size}
				textAnchor="middle"
				className={handwritten ? styles.handwritten : styles.printed}
			>
				{lines.map((line, index) => (
					<tspan key={index} x={centerX} dy={index === 0 ? 0 : size + 2}>
						{line}
					</tspan>
				))}
			</text>
		</svg>
	);
}
