"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, TriangleAlert, Wrench } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MACHINE_TYPE_MAP, machineTypeLabel } from "@/components/shared/status/labels";
import { StatusBadge } from "@/components/shared/status/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUrlParams } from "@/hooks/use-url-params";
import { formatDay } from "@/lib/format";
import {
	fetchLabSchedule,
	fetchLabScheduleOrders,
	LabOwnerApiError,
	type CatalogOption,
	type LabSchedule,
	type LabScheduleFilter,
} from "@/lib/lab-owner-api";
import {
	addDays,
	dayLoadLabel,
	dayMonth,
	describeDay,
	freeRolls,
	fullDay,
	groupDayOrders,
	overflowRolls,
	parseDay,
	pickDay,
	SCHEDULE_DAYS,
	shortWeekday,
	summarizeSchedule,
	todayInVietnam,
	type ScheduleSummary,
} from "@/lib/lab-schedule";
import pageStyles from "../lab-owner-pages.module.css";
import styles from "./schedule.module.css";

type Day = LabSchedule["items"][number];

/** Nhiều cuộn hơn mức này thì vạch từng cuộn quá mảnh, chỉ vẽ cột liền. */
const MAX_VISIBLE_UNITS = 32;

export const scheduleQueryKey = ["lab-owner", "schedule"] as const;

/** UC73, SCR-72: công suất 14 ngày của lab và các đơn được xếp vào ngày đang chọn. */
export function SchedulePanel({
	processes,
	formats,
	onManageMachines,
}: {
	processes: CatalogOption[];
	formats: CatalogOption[];
	onManageMachines: () => void;
}) {
	const [params, update] = useUrlParams();
	const today = todayInVietnam();
	const from = parseDay(params.get("from")) ?? today;
	const machineType = params.get("machine") ?? "";
	const filter: LabScheduleFilter = {
		machineType: machineType in MACHINE_TYPE_MAP ? machineType : undefined,
		filmProcessId: numericParam(params.get("process")),
		filmFormatId: numericParam(params.get("format")),
	};
	const filtered = Boolean(filter.machineType || filter.filmProcessId || filter.filmFormatId);

	const schedule = useQuery({
		queryKey: [...scheduleQueryKey, from, filter],
		queryFn: ({ signal }) => fetchLabSchedule(from, SCHEDULE_DAYS, filter, signal),
		placeholderData: keepPreviousData,
		retry: (count, error) => !(error instanceof LabOwnerApiError && error.status < 500) && count < 1,
	});

	const days = schedule.data?.items ?? [];
	const selected = pickDay(days, params.get("date"));
	const summary = summarizeSchedule(days, today);
	const goTo = (start: string) => update({ from: start === today ? null : start, date: null });

	return (
		<section className={pageStyles.panel} aria-labelledby="schedule-title" aria-busy={schedule.isFetching}>
			<div className={styles.head}>
				<h2 id="schedule-title">
					{dayMonth(from)} đến {dayMonth(addDays(from, SCHEDULE_DAYS - 1))}
				</h2>
				<div className={styles.nav}>
					<Button variant="outline" size="icon" aria-label="14 ngày trước" onClick={() => goTo(addDays(from, -SCHEDULE_DAYS))}>
						<ChevronLeft aria-hidden="true" />
					</Button>
					<Button variant="outline" disabled={from === today} onClick={() => goTo(today)}>
						Từ hôm nay
					</Button>
					<Button variant="outline" size="icon" aria-label="14 ngày sau" onClick={() => goTo(addDays(from, SCHEDULE_DAYS))}>
						<ChevronRight aria-hidden="true" />
					</Button>
				</div>
				<div className={styles.filters} role="group" aria-label="Lọc công suất">
					<select aria-label="Loại máy" value={filter.machineType ?? ""} onChange={(event) => update({ machine: event.target.value })}>
						<option value="">Cả tráng và scan</option>
						{Object.keys(MACHINE_TYPE_MAP).map((value) => (
							<option key={value} value={value}>{machineTypeLabel(value)}</option>
						))}
					</select>
					<select aria-label="Quy trình tráng" value={filter.filmProcessId ?? ""} onChange={(event) => update({ process: event.target.value })}>
						<option value="">Mọi quy trình</option>
						{processes.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
					</select>
					<select aria-label="Khổ phim" value={filter.filmFormatId ?? ""} onChange={(event) => update({ format: event.target.value })}>
						<option value="">Mọi khổ phim</option>
						{formats.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
					</select>
					{filtered ? (
						<Button variant="ghost" onClick={() => update({ machine: null, process: null, format: null })}>Bỏ lọc</Button>
					) : null}
				</div>
			</div>

			{schedule.isError ? (
				<div className={styles.body}>
					<ScheduleError error={schedule.error} onManageMachines={onManageMachines} onRetry={() => void schedule.refetch()} />
				</div>
			) : !schedule.data ? (
				<div className={styles.body}><StatePanel variant="loading" rows={4} label="Đang tải lịch công suất…" /></div>
			) : summary.idle === "no-machine" && !summary.overbooked.length ? (
				<div className={styles.body} data-stale={schedule.isPlaceholderData || undefined}>
					<StatePanel
						variant="empty"
						icon={Wrench}
						title={filtered ? "Lab chưa có máy chạy được loại phim này" : "Không có máy nào chạy trong các ngày này"}
						description={filtered ? "Đổi bộ lọc, hoặc thêm máy hỗ trợ loại phim này." : "Kiểm tra giờ chạy của máy tráng và máy scan."}
						action={<Button onClick={onManageMachines}>Mở danh sách thiết bị</Button>}
					/>
				</div>
			) : (
				<>
					<div className={styles.body} data-stale={schedule.isPlaceholderData || undefined}>
						<ScheduleHeadline summary={summary} last={days.at(-1)} today={today} onSelect={(date) => update({ date })} />
						<CapacityChart days={days} today={today} selected={selected?.date} onSelect={(date) => update({ date })} />
					</div>
					{selected ? (
						<DayDetail day={selected} filter={filter} expressCapPercent={schedule.data.expressDailyCapPercent} />
					) : null}
				</>
			)}
		</section>
	);
}

function numericParam(value: string | null) {
	return value && /^\d+$/.test(value) ? value : undefined;
}

function ScheduleError({ error, onManageMachines, onRetry }: { error: Error; onManageMachines: () => void; onRetry: () => void }) {
	const code = error instanceof LabOwnerApiError ? error.details?.errorCode : undefined;
	if (code === "LAB_MACHINES_NOT_READY") {
		return (
			<StatePanel
				variant="empty"
				icon={Wrench}
				title="Chưa có máy nào đang hoạt động"
				description="Lịch được tính từ giờ chạy của máy tráng và máy scan. Thêm máy hoặc đưa máy trở lại hoạt động để xem lịch."
				action={<Button onClick={onManageMachines}>Mở danh sách thiết bị</Button>}
			/>
		);
	}
	if (code === "LAB_NOT_FOUND") {
		return (
			<StatePanel variant="empty" title="Tài khoản chưa có Film Lab" description="Lịch công suất hiện ra sau khi hồ sơ Film Lab của bạn được duyệt." />
		);
	}
	return <StatePanel variant="error" title="Không tải được lịch công suất" description={error.message} onRetry={onRetry} />;
}

/** Trả lời ngay hai câu lab hay hỏi: còn nhận thêm được bao nhiêu, và có ngày nào đang quá tải không. */
function ScheduleHeadline({ summary, last, today, onSelect }: { summary: ScheduleSummary; last?: Day; today: string; onSelect: (date: string) => void }) {
	const { free, nextFree, overbooked, past, idle } = summary;
	if (!last) return null;
	const [worst] = overbooked;

	return (
		<div className={styles.headline}>
			{past ? (
				<p><strong>Các ngày này đã qua.</strong> Bấm vào một ngày để xem lại những đơn đã xếp.</p>
			) : nextFree ? (
				<p>
					<strong>Còn trống {free.toLocaleString("vi-VN")} cuộn đến hết {fullDay(last.date)}.</strong>{" "}
					{nextFree.date === today
						? `Riêng hôm nay còn ${freeRolls(nextFree)} cuộn.`
						: `Ngày trống gần nhất là ${fullDay(nextFree.date)}.`}
				</p>
			) : idle ? (
				<p><strong>Máy dừng đến hết {fullDay(last.date)}.</strong> Mở tab Thiết bị để xem sự cố và giờ chạy của máy.</p>
			) : (
				<p><strong>Đã kín lịch đến hết {fullDay(last.date)}.</strong> Xem 14 ngày sau để tìm ngày trống.</p>
			)}
			{worst ? (
				<InlineMessage tone="warning">
					{fullDay(worst.date)} đang xếp quá {overflowRolls(worst)} cuộn
					{worst.reducedByIncident ? " vì máy gặp sự cố" : ""}
					{overbooked.length > 1 ? `, và còn ${overbooked.length - 1} ngày khác cũng quá tải` : ""}.{" "}
					<button type="button" className={styles.textButton} onClick={() => onSelect(worst.date)}>Xem đơn của ngày này</button>
				</InlineMessage>
			) : null}
		</div>
	);
}

/** Mỗi cột là một ngày, mỗi vạch là một cuộn phim. Phần tô kẻ chéo phía trên vạch công suất là số cuộn bị xếp quá. */
function CapacityChart({ days, today, selected, onSelect }: { days: Day[]; today: string; selected?: string; onSelect: (date: string) => void }) {
	const scale = Math.max(1, ...days.map((day) => Math.max(day.capacityRolls, day.allocatedRolls)));
	const share = (rolls: number) => `${(rolls / scale) * 100}%`;

	return (
		<div className={styles.chart} data-units={scale <= MAX_VISIBLE_UNITS || undefined} style={{ "--unit": `${100 / scale}%` } as CSSProperties}>
			<ol className={styles.days} aria-label="Công suất từng ngày">
				{days.map((day) => {
					const over = overflowRolls(day);
					return (
						<li key={day.date}>
							<button
								type="button"
								className={styles.day}
								aria-pressed={day.date === selected}
								aria-label={describeDay(day, today)}
								title={describeDay(day, today)}
								data-closed={!day.workingDay || (!day.capacityRolls && !day.reducedByIncident) || undefined}
								data-past={day.date < today || undefined}
								onClick={() => onSelect(day.date)}
							>
								<span className={styles.date}>
									<b>{day.date === today ? "Hôm nay" : shortWeekday(day.date)}</b>
									{dayMonth(day.date)}
								</span>
								<span
									className={styles.bar}
									style={{
										"--capacity": share(day.capacityRolls),
										"--express": share(day.expressAllocatedRolls),
										"--allocated": share(day.allocatedRolls),
									} as CSSProperties}
								>
									<span className={styles.stack}>
										<span className={styles.track} />
										{day.standardAllocatedRolls ? <span className={styles.standard} /> : null}
										{day.expressAllocatedRolls ? <span className={styles.express} /> : null}
										{over ? <span className={styles.over} /> : null}
									</span>
									{over && day.capacityRolls ? <span className={styles.limit} /> : null}
								</span>
								<span className={styles.load} data-over={over > 0 || undefined}>{dayLoadLabel(day, today)}</span>
								<span className={styles.flags}>
									{day.reducedByIncident ? <Wrench aria-hidden="true" /> : null}
									{day.atRiskOrderCount ? <span><TriangleAlert aria-hidden="true" />{day.atRiskOrderCount}</span> : null}
								</span>
							</button>
						</li>
					);
				})}
			</ol>
			<ul className={styles.legend} aria-label="Chú thích">
				<li><i className={styles.keyStandard} />Tiêu chuẩn</li>
				<li><i className={styles.keyExpress} />Express</li>
				<li><i className={styles.keyTrack} />Còn trống</li>
				<li><i className={styles.keyOver} />Quá công suất</li>
				<li><Wrench aria-hidden="true" />Máy gặp sự cố</li>
				<li><TriangleAlert aria-hidden="true" />Số đơn có nguy cơ trễ</li>
			</ul>
		</div>
	);
}

function DayDetail({ day, filter, expressCapPercent }: { day: Day; filter: LabScheduleFilter; expressCapPercent: number | null }) {
	const rows = useQuery({
		queryKey: [...scheduleQueryKey, "orders", day.date, filter],
		queryFn: ({ signal }) => fetchLabScheduleOrders(day.date, filter, signal),
	});
	const orders = groupDayOrders(rows.data ?? []);

	return (
		<div className={styles.detail}>
			<div className={styles.detailHead}>
				<h3>{fullDay(day.date)}</h3>
				<p>
					{!day.workingDay
						? "Lab nghỉ ngày này."
						: day.capacityRolls
							? `Đã xếp ${day.allocatedRolls} trên ${day.capacityRolls} cuộn. Express ${day.expressAllocatedRolls}${expressCapPercent === null ? " cuộn" : ` trên tối đa ${day.expressCapacityRolls} cuộn`}.${day.reducedByIncident ? " Công suất đã trừ thời gian máy gặp sự cố." : ""}`
							: `Không xử lý được phim trong ngày này vì ${day.reducedByIncident ? "máy gặp sự cố" : "không có máy nào chạy"}.${day.allocatedRolls ? ` Vẫn còn ${day.allocatedRolls} cuộn đang xếp vào đây.` : ""}`}
				</p>
			</div>

			<div className={styles.columns}>
				<section aria-label={`Đơn xếp vào ${fullDay(day.date)}`} aria-busy={rows.isFetching}>
					{rows.isError ? (
						<StatePanel variant="error" title="Không tải được đơn của ngày này" description={rows.error.message} onRetry={() => void rows.refetch()} />
					) : !rows.data ? (
						<StatePanel variant="loading" rows={3} label="Đang tải đơn trong ngày…" />
					) : orders.length === 0 ? (
						<p className={styles.quiet}>Không có đơn nào xếp vào ngày này.</p>
					) : (
						<ol className={styles.orders}>
							{orders.map((order) => (
								<li key={order.orderId}>
									<div>
										<b>{order.orderCode}</b>
										<span className={styles.badges}>
											{order.serviceTier === "EXPRESS" ? <span className={styles.tier}><i />Express</span> : null}
											{order.atRisk ? <StatusBadge label="Nguy cơ trễ" tone="warning" /> : null}
										</span>
									</div>
									<p>
										{order.lines.map((line) => `${line.rollCount} cuộn ${line.process} ${line.format}`).join(", ")}
										<small>{order.promisedReturnAt ? `Hẹn trả ${formatDay(order.promisedReturnAt)}` : "Chưa chốt ngày hẹn trả"}</small>
									</p>
									<Link
										className={buttonVariants({ variant: "outline", size: "sm" })}
										href={`/lab-owner/orders/${order.orderId}`}
										aria-label={`Mở đơn ${order.orderCode}`}
									>
										Mở đơn
									</Link>
								</li>
							))}
						</ol>
					)}
				</section>

				{day.workingDay && (day.capacityRolls || day.allocatedRolls) && day.byProcessFormat.length ? (
					<table className={styles.mix}>
						<caption>Theo loại phim</caption>
						<thead><tr><th scope="col">Phim</th><th scope="col">Đã xếp</th><th scope="col">Tối đa</th></tr></thead>
						<tbody>
							{day.byProcessFormat.map((item) => (
								<tr key={`${item.filmProcessId}-${item.filmFormatId}`}>
									<th scope="row">{item.filmProcessName} {item.filmFormatName}</th>
									<td>{item.allocatedRolls}</td>
									<td>{item.capacityRolls}</td>
								</tr>
							))}
						</tbody>
						<tfoot><tr><td colSpan={3}>Các loại phim dùng chung máy, nên cộng cột “Tối đa” sẽ lớn hơn công suất cả ngày.</td></tr></tfoot>
					</table>
				) : null}
			</div>
		</div>
	);
}
