"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import styles from "../admin.module.css";

export type ChartPoint = { label: string; fullLabel: string; value: number };

const AXIS = { fill: "var(--text-secondary)", fontSize: 12 };
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

type TooltipProps = {
	active?: boolean;
	payload?: readonly { payload?: ChartPoint }[];
	format: (value: number) => string;
};

function ChartTooltip({ active, payload, format }: TooltipProps) {
	const point = payload?.[0]?.payload;
	if (!active || !point) return null;
	return (
		<div className={styles.tooltip}>
			<strong>{format(point.value)}</strong>
			<span>{point.fullLabel}</span>
		</div>
	);
}

/** Một chuỗi theo thời gian. Chỉ một màu nên tiêu đề khối đã nói đủ, không cần chú giải. */
export function TrendChart({ points, format, label }: { points: ChartPoint[]; format: (value: number) => string; label: string }) {
	return (
		<div className={styles.chart} role="img" aria-label={label}>
			<ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 272 }}>
				<AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
					<CartesianGrid vertical={false} stroke="var(--border)" />
					<XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--border-strong)" }} minTickGap={32} />
					<YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={(value: number) => compact.format(value)} />
					<Tooltip content={<ChartTooltip format={format} />} cursor={{ stroke: "var(--border-strong)" }} />
					<Area
						type="linear"
						dataKey="value"
						stroke="var(--series-1)"
						strokeWidth={2}
						fill="var(--series-1)"
						fillOpacity={0.1}
						activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }}
						isAnimationActive={false}
					/>
				</AreaChart>
			</ResponsiveContainer>
		</div>
	);
}

/** Cột theo ngày cho các số đếm nhỏ. */
export function DayColumns({ points, format, label }: { points: ChartPoint[]; format: (value: number) => string; label: string }) {
	return (
		<div className={styles.chartShort} role="img" aria-label={label}>
			<ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 144 }}>
				<BarChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
					<CartesianGrid vertical={false} stroke="var(--border)" />
					<XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--border-strong)" }} />
					<YAxis tick={AXIS} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickCount={3} />
					<Tooltip content={<ChartTooltip format={format} />} cursor={{ fill: "var(--surface-hover)" }} />
					<Bar dataKey="value" fill="var(--series-1)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
				</BarChart>
			</ResponsiveContainer>
		</div>
	);
}
