"use client";

import { useId, useState } from "react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDay } from "@/lib/format";
import { errorMessage, PhotographerApiError, photographerApi, type ScheduleChangeChoice } from "@/lib/photographer-api";
import { acceptedByTimeout, lateCancelChange, pendingQuestion, scheduleChangeStatusLabel, type ScheduleChange } from "@/lib/schedule-change";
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

/**
 * Phiếu dời lịch do sự cố máy: các phiếu còn chờ gộp thành một câu hỏi, phiếu cũ chỉ hiện kết quả.
 * Phiếu tự chấp nhận vì khách im lặng thì vẫn hủy được cho tới khi lab bắt đầu tráng (UH-53).
 */
export function ScheduleChangeAnswer({
	orderId,
	changes,
	stages,
	answerable,
	onAnswered,
}: {
	orderId: number;
	changes: readonly ScheduleChange[];
	stages: readonly { stage: string }[];
	answerable: boolean;
	onAnswered: () => void;
}) {
	const cancellable = answerable ? lateCancelChange(changes, stages) : null;
	const question = answerable ? pendingQuestion(changes) : null;
	return (
		<>
			{question ? (
				<PendingChange key={question.change.id} orderId={orderId} change={question.change} ids={question.ids} onAnswered={onAnswered} />
			) : null}
			{changes.filter((change) => !question?.ids.includes(change.id)).map((change) => (
				<section key={change.id} className={styles.change} aria-label="Lịch hẹn đã đổi">
					<h2>Lab đã dời ngày trả phim</h2>
					<p>{changeText(change)}</p>
					{acceptedByTimeout(change) ? (
						<p className={styles.quiet}>
							Bạn chưa trả lời trước {formatDate(change.responseDueAt)} nên lịch mới được tự chấp nhận.
							{change === cancellable ? " Bạn vẫn hủy được và nhận hoàn 100% cho tới khi lab bắt đầu tráng phim." : ""}
						</p>
					) : (
						<p className={styles.quiet}>
							{scheduleChangeStatusLabel(change, "customer")}
							{change.respondedAt ? ` lúc ${formatDate(change.respondedAt)}` : ""}.
							{change.customerNote ? ` Ghi chú của bạn: ${change.customerNote}` : ""}
						</p>
					)}
					{change === cancellable ? <LateCancel orderId={orderId} change={change} onAnswered={onAnswered} /> : null}
				</section>
			))}
		</>
	);
}

/** Hủy sau khi lịch mới đã tự chấp nhận. Lab vừa bắt đầu tráng thì backend từ chối kèm hướng xử lý. */
function LateCancel({ orderId, change, onAnswered }: { orderId: number; change: ScheduleChange; onAnswered: () => void }) {
	const [open, setOpen] = useState(false);
	const [note, setNote] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [closed, setClosed] = useState(false);

	async function cancel() {
		if (pending) return;
		setPending(true);
		setError("");
		try {
			const trimmed = note.trim();
			await photographerApi.answerScheduleChange(orderId, change.id, { choice: "CANCEL", ...(trimmed ? { note: trimmed } : {}) });
			setOpen(false);
			onAnswered();
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.code === "SCHEDULE_CHANGE_RESPONSE_CLOSED") setClosed(true);
			else setError(errorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	function changeOpen(next: boolean) {
		if (pending) return;
		setOpen(next);
		setError("");
		// Đơn đã đổi công đoạn: đóng hộp thoại rồi mới tải lại để khách kịp đọc lý do.
		if (!next && closed) onAnswered();
	}

	return (
		<>
			<Button variant="outline" onClick={() => changeOpen(true)}>Hủy đơn và hoàn tiền</Button>
			<AlertDialog open={open} onOpenChange={changeOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{closed ? "Lab vừa bắt đầu tráng phim" : "Hủy đơn này?"}</AlertDialogTitle>
						<AlertDialogDescription>
							{closed
								? "Đơn không hủy theo lần dời lịch này được nữa. Nếu ngày hẹn mới không phù hợp, hãy liên hệ lab để tìm cách xử lý."
								: "Bạn được hoàn 100% số tiền đã trả, không mất phí hủy. Đơn đã hủy không mở lại được."}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{closed ? null : (
						<label className="grid gap-1.5 text-sm font-medium">
							Nhắn cho lab (không bắt buộc)
							<Textarea rows={2} maxLength={NOTE_MAX} value={note} disabled={pending} onChange={(event) => setNote(event.target.value)} />
						</label>
					)}
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{closed ? "Đóng" : "Giữ lại đơn"}</AlertDialogCancel>
						{closed ? null : (
							<Button variant="destructive" disabled={pending} onClick={() => void cancel()}>
								{pending ? "Đang hủy đơn…" : "Hủy đơn và hoàn tiền"}
							</Button>
						)}
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

function PendingChange({
	orderId,
	change,
	ids,
	onAnswered,
}: {
	orderId: number;
	change: ScheduleChange;
	ids: readonly number[];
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
			// Hủy một phiếu là hủy cả đơn. Đồng ý chờ thì các phiếu cũ hơn cũng khép lại; phiếu nào lỗi sẽ hiện lại sau khi tải.
			if (choice === "WAIT") {
				for (const id of ids) {
					if (id !== change.id) await photographerApi.answerScheduleChange(orderId, id, { choice }).catch(() => undefined);
				}
			}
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
