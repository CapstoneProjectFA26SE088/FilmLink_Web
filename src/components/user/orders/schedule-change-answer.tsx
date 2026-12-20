"use client";

import { useId, useState } from "react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDay } from "@/lib/format";
import { errorMessage, photographerApi, type ScheduleChangeChoice } from "@/lib/photographer-api";
import { awaitingCustomerResponse, scheduleChangeStatusLabel, type ScheduleChange } from "@/lib/schedule-change";
import styles from "./orders.module.css";

const NOTE_MAX = 300;

const CHOICES: { value: ScheduleChangeChoice; label: string; hint: string; submit: string }[] = [
	{ value: "WAIT", label: "Đồng ý chờ", hint: "Giữ đơn và nhận phim theo ngày hẹn mới.", submit: "Đồng ý chờ" },
	{ value: "CANCEL", label: "Hủy đơn", hint: "Được hoàn 100%, không mất phí hủy.", submit: "Hủy đơn và hoàn tiền" },
];

function changeText(change: ScheduleChange) {
	return change.oldPromisedAt
		? `Ngày hẹn trả dời từ ${formatDay(change.oldPromisedAt)} sang ${formatDay(change.newPromisedAt)}.`
		: `Ngày hẹn trả mới là ${formatDay(change.newPromisedAt)}.`;
}

/** Phiếu dời lịch do sự cố máy: phiếu còn chờ thì trả lời tại chỗ, phiếu cũ chỉ hiện kết quả. */
export function ScheduleChangeAnswer({
	orderId,
	changes,
	answerable,
	onAnswered,
}: {
	orderId: number;
	changes: readonly ScheduleChange[];
	answerable: boolean;
	onAnswered: () => void;
}) {
	return changes.map((change) =>
		answerable && awaitingCustomerResponse(change) ? (
			<PendingChange key={change.id} orderId={orderId} change={change} onAnswered={onAnswered} />
		) : (
			<section key={change.id} className={styles.change} aria-label="Lịch hẹn đã đổi">
				<h2>Lab đã dời ngày trả phim</h2>
				<p>{changeText(change)}</p>
				<p className={styles.quiet}>
					{scheduleChangeStatusLabel(change, "customer")}
					{change.respondedAt ? ` lúc ${formatDate(change.respondedAt)}` : ""}.
					{change.customerNote ? ` Ghi chú của bạn: ${change.customerNote}` : ""}
				</p>
			</section>
		),
	);
}

function PendingChange({
	orderId,
	change,
	onAnswered,
}: {
	orderId: number;
	change: ScheduleChange;
	onAnswered: () => void;
}) {
	const headingId = useId();
	const [choice, setChoice] = useState<ScheduleChangeChoice>("WAIT");
	const [note, setNote] = useState("");
	const [pending, setPending] = useState(false);
	const [answered, setAnswered] = useState(false);
	const [error, setError] = useState("");

	async function submit() {
		if (pending || answered) return;
		setPending(true);
		setError("");
		try {
			const trimmed = note.trim();
			await photographerApi.answerScheduleChange(orderId, change.id, { choice, ...(trimmed ? { note: trimmed } : {}) });
			setAnswered(true);
			onAnswered();
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className={styles.change} data-pending aria-labelledby={headingId}>
			<h2 id={headingId}>Lab xin dời ngày trả phim</h2>
			<p>
				Máy của lab gặp sự cố. {changeText(change)}
				{change.responseDueAt ? ` Hãy trả lời trước ${formatDate(change.responseDueAt)}.` : ""}
			</p>
			{answered ? (
				<InlineMessage tone="success">Đã gửi câu trả lời cho lab.</InlineMessage>
			) : (
				<>
					<fieldset disabled={pending}>
						<legend className="sr-only">Câu trả lời của bạn</legend>
						{CHOICES.map((item) => (
							<label key={item.value}>
								<input
									type="radio"
									name={`schedule-choice-${change.id}`}
									value={item.value}
									checked={choice === item.value}
									onChange={() => setChoice(item.value)}
								/>
								<span>
									<b>{item.label}</b>
									<small>{item.hint}</small>
								</span>
							</label>
						))}
					</fieldset>
					<label className={styles.note}>
						Nhắn cho lab (không bắt buộc)
						<Textarea rows={2} maxLength={NOTE_MAX} value={note} disabled={pending} onChange={(event) => setNote(event.target.value)} />
					</label>
					<Button variant={choice === "CANCEL" ? "destructive" : "default"} disabled={pending} onClick={() => void submit()}>
						{pending ? "Đang gửi…" : CHOICES.find((item) => item.value === choice)?.submit}
					</Button>
				</>
			)}
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
		</section>
	);
}
