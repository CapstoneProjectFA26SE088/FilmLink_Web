"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, FlaskConical, Search } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import type { StatusTone } from "@/components/shared/status/labels";
import { errorMessage } from "./use-admin-query";
import styles from "../admin.module.css";

const numberFormatter = new Intl.NumberFormat("vi-VN");
export const formatCount = (value: number | null | undefined) => (value == null ? "—" : numberFormatter.format(value));

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
	return (
		<header className={styles.heading}>
			<div>
				<h1>{title}</h1>
				<p>{description}</p>
			</div>
			{actions ? <div className={styles.headingActions}>{actions}</div> : null}
		</header>
	);
}

export function Panel({ title, description, actions, className, children }: {
	title: string;
	description?: string;
	actions?: ReactNode;
	className?: string;
	children: ReactNode;
}) {
	return (
		<section className={cn(styles.panel, className)} aria-label={title}>
			<div className={styles.panelHeader}>
				<div>
					<h2>{title}</h2>
					{description ? <p>{description}</p> : null}
				</div>
				{actions}
			</div>
			{children}
		</section>
	);
}

export type Stat = { label: string; value: string; hint?: ReactNode };

export function StatStrip({ items, label }: { items: Stat[]; label: string }) {
	return (
		<dl className={styles.stats} aria-label={label}>
			{items.map((item) => (
				<div className={styles.stat} key={item.label}>
					<dt>{item.label}</dt>
					<dd>{item.value}</dd>
					{item.hint ? <dd className={styles.statHint}>{item.hint}</dd> : null}
				</div>
			))}
		</dl>
	);
}

/** So với kỳ trước. Không tính phần trăm khi kỳ trước bằng 0. */
export function Delta({ current, previous, period }: { current?: number; previous?: number; period: string }) {
	if (current === undefined || previous === undefined) return null;
	if (previous === 0) return <>{current === 0 ? "Không đổi" : "Kỳ trước chưa có"}</>;
	const change = Math.round(((current - previous) / Math.abs(previous)) * 100);
	if (change === 0) return <>Không đổi so với {period}</>;
	const Icon = change > 0 ? ArrowUp : ArrowDown;
	return (
		<>
			<span className={cn(styles.delta, change > 0 ? styles.deltaGood : styles.deltaBad)}>
				<Icon aria-hidden="true" />
				<span className="sr-only">{change > 0 ? "Tăng" : "Giảm"}</span> {formatCount(Math.abs(change))}%
			</span>{" "}
			so với {period}
		</>
	);
}

export type StatusTab = { value: string; label: string; tone?: StatusTone; count?: number };

/**
 * Bộ lọc trạng thái. Thanh phía trên vẽ tỉ lệ của các mục có `tone`;
 * mục không có `tone` (ví dụ "Tất cả") chỉ là nút lọc.
 */
export function StatusTabs({ items, value, onChange, label }: {
	items: StatusTab[];
	value: string;
	onChange: (value: string) => void;
	label: string;
}) {
	const parts = items.filter((item) => item.tone && item.count);
	const selected = items.find((item) => item.value === value);
	return (
		<div className={styles.statusTabs}>
			<div className={styles.share} aria-hidden="true">
				{parts.length ? (
					parts.map((item) => (
						<i
							key={item.value}
							title={`${item.label}: ${formatCount(item.count)}`}
							data-tone={item.tone}
							data-dim={(selected?.tone && item.value !== value) || undefined}
							style={{ flexGrow: item.count }}
						/>
					))
				) : (
					<span className={styles.shareEmpty} />
				)}
			</div>
			<div className={styles.tabList} role="group" aria-label={label}>
				{items.map((item) => (
					<button
						type="button"
						key={item.value}
						className={styles.tab}
						aria-pressed={item.value === value}
						onClick={() => onChange(item.value)}
					>
						{item.tone ? <i data-tone={item.tone} aria-hidden="true" /> : null}
						{item.label}
						{item.count === undefined ? null : <span>{formatCount(item.count)}</span>}
					</button>
				))}
			</div>
		</div>
	);
}

export function Segmented<T extends string>({ options, value, onChange, label }: {
	options: { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
	label: string;
}) {
	return (
		<div className={styles.segmented} role="group" aria-label={label}>
			{options.map((option) => (
				<button
					type="button"
					key={option.value}
					className={styles.segment}
					aria-pressed={option.value === value}
					onClick={() => onChange(option.value)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

export function SearchField({ value, onChange, placeholder, ...rest }: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
	maxLength?: number;
}) {
	return (
		<div className={styles.search}>
			<Search aria-hidden="true" />
			<input
				type="search"
				className={styles.control}
				value={value}
				placeholder={placeholder}
				aria-label={placeholder}
				onChange={(event) => onChange(event.target.value)}
				{...rest}
			/>
		</div>
	);
}

export type Column<T> = {
	header: string;
	cell: (row: T) => ReactNode;
	align?: "end";
	className?: string;
};

/** Bảng dùng chung: tự lo trạng thái đang tải, lỗi và trống. Bấm cả dòng để mở chi tiết. */
export function DataTable<T>({
	label, columns, rows, rowKey, onOpen, selectedKey, loading, stale, error, onRetry, empty,
}: {
	label: string;
	columns: Column<T>[];
	rows: T[] | undefined;
	rowKey: (row: T) => string | number;
	onOpen?: (row: T) => void;
	selectedKey?: string | number | null;
	loading?: boolean;
	stale?: boolean;
	error?: unknown;
	onRetry?: () => void;
	empty: { title: string; description?: string; action?: ReactNode };
}) {
	if (error && !rows) {
		return (
			<StatePanel variant="error" title="Không tải được danh sách" description={errorMessage(error)} onRetry={onRetry} className="border-0 py-12" />
		);
	}
	if (loading || !rows) return <StatePanel variant="loading" rows={6} className="p-5" />;
	if (rows.length === 0) return <StatePanel variant="empty" {...empty} className="border-0 py-12" />;

	return (
		<div className={styles.tableWrap} data-stale={stale || undefined} aria-busy={stale || undefined}>
			<table className={styles.table} aria-label={label}>
				<thead>
					<tr>
						{columns.map((column) => (
							<th key={column.header} scope="col" className={cn(column.align === "end" && styles.end, column.className)}>
								{column.header}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => {
						const key = rowKey(row);
						return (
							<tr
								key={key}
								data-clickable={onOpen ? true : undefined}
								data-selected={(selectedKey != null && key === selectedKey) || undefined}
								onClick={onOpen ? (event) => {
									if (!(event.target as HTMLElement).closest("button, a, input, select")) onOpen(row);
								} : undefined}
							>
								{columns.map((column, index) => (
									<td key={column.header} className={cn(column.align === "end" && styles.end, column.className)}>
										{index === 0 && onOpen ? (
											<button type="button" className={styles.rowOpen} onClick={() => onOpen(row)}>{column.cell(row)}</button>
										) : column.cell(row)}
									</td>
								))}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

export function Pager({ result, onChange, noun }: {
	result: { page: number; size: number; totalElements: number; totalPages: number; hasNext: boolean } | undefined;
	onChange: (page: number) => void;
	noun: string;
}) {
	if (!result || result.totalElements === 0) return null;
	const first = result.page * result.size + 1;
	const last = Math.min(result.totalElements, first + result.size - 1);
	return (
		<nav className={styles.pager} aria-label="Phân trang">
			<span>{formatCount(first)}–{formatCount(last)} trong {formatCount(result.totalElements)} {noun}</span>
			{result.totalPages > 1 ? (
				<div>
					<Button size="sm" variant="outline" disabled={result.page <= 0} onClick={() => onChange(result.page - 1)}>Trang trước</Button>
					<span>Trang {result.page + 1}/{result.totalPages}</span>
					<Button size="sm" variant="outline" disabled={!result.hasNext} onClick={() => onChange(result.page + 1)}>Trang sau</Button>
				</div>
			) : null}
		</nav>
	);
}

/** Ngăn chi tiết bên phải: danh sách vẫn ở nguyên chỗ phía sau. */
export function DetailSheet({ open, onClose, title, meta, children, footer, locked }: {
	open: boolean;
	onClose: () => void;
	title: string;
	meta?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	/** Đang gửi yêu cầu: không cho đóng giữa chừng. */
	locked?: boolean;
}) {
	return (
		<Sheet open={open} onOpenChange={(next) => { if (!next && !locked) onClose(); }}>
			<SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[38rem]">
				<div className={styles.sheetHead}>
					<SheetTitle className="text-lg leading-snug font-semibold">{title}</SheetTitle>
					{meta ? <SheetDescription render={<div />} className={styles.sheetMeta}>{meta}</SheetDescription> : null}
				</div>
				<div className={styles.sheetBody}>{children}</div>
				{footer ? <div className={styles.sheetFoot}>{footer}</div> : null}
			</SheetContent>
		</Sheet>
	);
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className={styles.section}>
			<h3>{title}</h3>
			{children}
		</section>
	);
}

export function Facts({ items }: { items: (readonly [label: string, value: ReactNode] | null | false | undefined)[] }) {
	return (
		<dl className={styles.facts}>
			{items.map((item) => item ? (
				<div key={item[0]}>
					<dt>{item[0]}</dt>
					<dd>{item[1] === null || item[1] === undefined || item[1] === "" ? "—" : item[1]}</dd>
				</div>
			) : null)}
		</dl>
	);
}

export function FormField({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
	return (
		<label className={styles.field}>
			{label}
			{children}
			{error ? <small role="alert">{error}</small> : hint ? <small>{hint}</small> : null}
		</label>
	);
}

/** Đánh dấu rõ trang đang chạy bằng dữ liệu mẫu vì backend chưa có API. */
export function SampleNotice({ children }: { children: ReactNode }) {
	return (
		<div className={styles.sample} role="note">
			<FlaskConical aria-hidden="true" />
			<p><strong>Đang dùng dữ liệu mẫu.</strong> {children}</p>
		</div>
	);
}

/** Thanh một chiều để so độ lớn, chiều dài theo giá trị lớn nhất trong nhóm. */
export function BarList({ items, format = formatCount }: {
	items: { label: string; value: number }[];
	format?: (value: number) => string;
}) {
	const max = Math.max(1, ...items.map((item) => item.value));
	return (
		<ul className={styles.bars}>
			{items.map((item) => (
				<li key={item.label}>
					<div><span>{item.label}</span><strong>{format(item.value)}</strong></div>
					<span className={styles.track} aria-hidden="true"><i style={{ width: `${(Math.max(0, item.value) / max) * 100}%` }} /></span>
				</li>
			))}
		</ul>
	);
}

/** Một tổng chia thành tối đa ba phần. */
export function PartsBar({ items, format = formatCount }: {
	items: { label: string; value: number }[];
	format?: (value: number) => string;
}) {
	const total = items.reduce((sum, item) => sum + item.value, 0);
	const color = (index: number) => `var(--series-${index + 1})`;
	return (
		<>
			{total > 0 ? (
				<div className={styles.parts} aria-hidden="true">
					{items.map((item, index) => item.value > 0 ? (
						<i key={item.label} title={`${item.label}: ${format(item.value)}`} style={{ flexGrow: item.value, background: color(index) }} />
					) : null)}
				</div>
			) : null}
			<ul className={styles.legend}>
				{items.map((item, index) => (
					<li key={item.label}>
						<i style={{ background: color(index) }} aria-hidden="true" />
						{item.label}
						<b>{format(item.value)}</b>
					</li>
				))}
			</ul>
		</>
	);
}
