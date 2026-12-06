"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	errorMessage,
	photographerApi,
	PhotographerApiError,
	type ScheduleChangeChoice,
} from "@/lib/photographer-api";

const NOTE_MAX = 300;

const CHOICES: {
	value: ScheduleChangeChoice;
	label: string;
	hint?: string;
	supported: boolean;
}[] = [
	{
		value: "WAIT",
		label: "Chờ lab xử lý",
		hint: "Tiếp tục giữ đơn theo lịch hẹn mới từ lab.",
		supported: true,
	},
	{
		value: "CANCEL",
		label: "Hủy đơn (hoàn 100%)",
		hint: "Hủy đơn không mất phí phạt khi máy gặp sự cố.",
		supported: true,
	},
	{
		value: "TRANSFER",
		label: "Chuyển sang lab khác",
		hint: "Backend chưa hỗ trợ (trả về 422).",
		supported: false,
	},
];

/** Collapsible form that lets a photographer answer a schedule change caused by a machine incident. */
export function ScheduleChangeAnswer({
	orderId,
	onAnswered,
}: {
	orderId: number;
	onAnswered?: () => void;
}) {
	const [changeId, setChangeId] = useState("");
	const [choice, setChoice] = useState<ScheduleChangeChoice>("WAIT");
	const [note, setNote] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");

	const id = Number(changeId);
	const valid = Number.isInteger(id) && id > 0 && note.length <= NOTE_MAX;

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!valid || pending) return;
		setPending(true);
		setError("");
		setSuccess("");
		try {
			const trimmed = note.trim();
			await photographerApi.answerScheduleChange(orderId, id, {
				choice,
				...(trimmed ? { note: trimmed } : {}),
			});
			const actionText = choice === "CANCEL" ? "Hủy đơn" : "Chờ lab xử lý";
			setSuccess(`Đã gửi phản hồi “${actionText}” cho thay đổi lịch #${id}.`);
			setNote("");
			onAnswered?.();
		} catch (cause) {
			setError(
				cause instanceof PhotographerApiError && cause.status === 422
					? `${cause.message} (Backend chưa hỗ trợ lựa chọn này.)`
					: errorMessage(cause),
			);
		} finally {
			setPending(false);
		}
	}

	return (
		<details className="order-tracking-card group">
			<summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
				<span>Trả lời thay đổi lịch do sự cố máy</span>
				<ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
			</summary>
			<form className="mt-3 grid gap-3" onSubmit={(event) => void submit(event)}>
				<InlineMessage tone="info">
					Nhập Mã thay đổi lịch (#…) nhận được từ thông báo sự cố máy của lab để chọn Chờ xử lý hoặc Hủy đơn.
				</InlineMessage>
				<label className="grid gap-1 text-sm">
					Mã thay đổi lịch
					<Input
						type="number"
						min={1}
						step={1}
						inputMode="numeric"
						required
						value={changeId}
						disabled={pending}
						onChange={(event) => setChangeId(event.target.value)}
					/>
				</label>
				<fieldset className="grid gap-2 border-0 p-0">
					<legend className="mb-1 text-sm">Lựa chọn của bạn</legend>
					{CHOICES.map((item) => (
						<label key={item.value} className="flex items-start gap-2 text-sm">
							<input
								type="radio"
								name={`schedule-choice-${orderId}`}
								value={item.value}
								checked={choice === item.value}
								disabled={!item.supported || pending}
								onChange={() => setChoice(item.value)}
								className="mt-1"
							/>
							<span className="flex flex-col">
								<span>{item.label}</span>
								{item.hint ? <span className="text-xs text-muted-foreground">{item.hint}</span> : null}
							</span>
						</label>
					))}
				</fieldset>
				<label className="grid gap-1 text-sm">
					Ghi chú (tùy chọn, tối đa {NOTE_MAX} ký tự)
					<Textarea
						maxLength={NOTE_MAX}
						value={note}
						disabled={pending}
						onChange={(event) => setNote(event.target.value)}
					/>
				</label>
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				{success ? <InlineMessage tone="success">{success}</InlineMessage> : null}
				<div className="flex justify-end">
					<Button type="submit" disabled={!valid || pending}>
						{pending ? "Đang gửi…" : "Gửi phản hồi"}
					</Button>
				</div>
			</form>
		</details>
	);
}
