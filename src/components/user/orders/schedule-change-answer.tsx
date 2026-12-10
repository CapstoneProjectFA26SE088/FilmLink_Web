"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	errorMessage,
	formatDate,
	photographerApi,
	type ScheduleChangeChoice,
} from "@/lib/photographer-api";
import {
	answeredChoice,
	awaitingCustomerResponse,
	scheduleChangeStatusLabel,
	type ScheduleChange,
} from "@/lib/schedule-change";

const NOTE_MAX = 300;

const CHOICES: {
	value: ScheduleChangeChoice;
	label: string;
	hint?: string;
	supported: boolean;
}[] = [
	{
		value: "WAIT",
		label: "Đồng ý chờ",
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
		hint: "Backend chưa hỗ trợ lựa chọn này.",
		supported: false,
	},
];

function responseLabel(change: ScheduleChange, locallyAnswered: boolean) {
	if (locallyAnswered && !answeredChoice(change)) return "Đã gửi phản hồi";
	return scheduleChangeStatusLabel(change, "customer");
}

export function ScheduleChangeAnswer({
	orderId,
	changes = [],
	onAnswered,
}: {
	orderId: number;
	changes?: readonly ScheduleChange[];
	onAnswered?: () => void;
}) {
	const [choice, setChoice] = useState<ScheduleChangeChoice>("WAIT");
	const [note, setNote] = useState("");
	const [pendingId, setPendingId] = useState<number | null>(null);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");
	const [answered, setAnswered] = useState<Record<number, boolean>>({});

	async function answer(changeId: number) {
		if (!Number.isInteger(changeId) || changeId <= 0 || pendingId !== null) return;
		setPendingId(changeId);
		setError("");
		setSuccess("");
		try {
			const trimmed = note.trim();
			await photographerApi.answerScheduleChange(orderId, changeId, {
				choice,
				...(trimmed ? { note: trimmed } : {}),
			});
			setAnswered((current) => ({ ...current, [changeId]: true }));
			setSuccess(`Đã gửi phản hồi cho phiếu đổi lịch #${changeId}.`);
			setNote("");
			onAnswered?.();
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setPendingId(null);
		}
	}

	const hasPending = changes.some((change) => !answered[change.id] && awaitingCustomerResponse(change));

	return (
		<details className="order-tracking-card group" open={changes.length > 0 || undefined}>
			<summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
				<span>Phiếu đổi lịch do sự cố máy</span>
				<ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
			</summary>
			<div className="mt-3 grid gap-3">
				{changes.length ? (
					<>
						{hasPending ? (<>
						<fieldset className="grid gap-2 border-0 p-0">
							<legend className="mb-1 text-sm">Lựa chọn phản hồi</legend>
							{CHOICES.map((item) => (
								<label key={item.value} className="flex items-start gap-2 text-sm">
									<input
										type="radio"
										name={`schedule-choice-${orderId}`}
										value={item.value}
										checked={choice === item.value}
										disabled={!item.supported || pendingId !== null}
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
								disabled={pendingId !== null}
								onChange={(event) => setNote(event.target.value)}
							/>
						</label>
						</>) : null}
						<div className="grid gap-2">
							{changes.map((change) => {
								const hasAnswered = Boolean(answered[change.id] || answeredChoice(change));
								const canRespond = !hasAnswered && awaitingCustomerResponse(change);
								return (
									<article key={change.id} className="grid gap-2 rounded-lg border border-border bg-surface p-3">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<strong className="text-sm">Phiếu đổi lịch #{change.id}</strong>
											<span className="text-xs text-muted-foreground">{responseLabel(change, Boolean(answered[change.id]))}</span>
										</div>
										<p className="m-0 text-sm">
											Hẹn trả: {formatDate(change.oldPromisedAt)} → {formatDate(change.newPromisedAt)}
										</p>
										<p className="m-0 text-xs text-muted-foreground">
											{change.requiresResponse
												? `Phản hồi trước ${formatDate(change.responseDueAt)}`
												: "Phiếu này không yêu cầu phản hồi."}
										</p>
										{change.respondedAt ? (
											<p className="m-0 text-xs text-muted-foreground">
												Phản hồi lúc {formatDate(change.respondedAt)}
												{change.customerNote ? ` · Ghi chú: ${change.customerNote}` : ""}
											</p>
										) : null}
										{canRespond ? (
											<Button
												type="button"
												size="sm"
												className="justify-self-start"
												disabled={pendingId !== null}
												onClick={() => void answer(change.id)}
											>
												{pendingId === change.id ? "Đang gửi…" : choice === "CANCEL" ? "Gửi yêu cầu hủy đơn" : "Đồng ý chờ"}
											</Button>
										) : null}
									</article>
								);
							})}
						</div>
					</>
				) : (
					<InlineMessage tone="info">Chưa có phiếu đổi lịch cần phản hồi.</InlineMessage>
				)}
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				{success ? <InlineMessage tone="success">{success}</InlineMessage> : null}
			</div>
		</details>
	);
}
