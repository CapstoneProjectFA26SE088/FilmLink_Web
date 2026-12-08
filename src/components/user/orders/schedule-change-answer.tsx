"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	errorMessage,
	formatDate,
	photographerApi,
} from "@/lib/photographer-api";
import type { ScheduleChange } from "@/lib/schedule-change";

const NOTE_MAX = 300;

/** Collapsible form that lets a photographer answer a schedule change caused by a machine incident. */
export function ScheduleChangeAnswer({ orderId, changes = [] }: { orderId: number; changes?: readonly ScheduleChange[] }) {
	// ?scheduleChange=<id> lets a link from the lab prefill the change code.
	const fromLink = useSearchParams().get("scheduleChange") ?? "";
	const [changeId, setChangeId] = useState(/^\d+$/.test(fromLink) ? fromLink : "");
	const [note, setNote] = useState("");
	const [pendingId, setPendingId] = useState<number | null>(null);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");
	const [answered, setAnswered] = useState<Record<number, boolean>>({});

	const id = Number(changeId);
	const valid = Number.isInteger(id) && id > 0 && note.length <= NOTE_MAX;

	async function answer(idToAnswer: number, responseNote = "") {
		if (!Number.isInteger(idToAnswer) || idToAnswer <= 0 || pendingId !== null) return;
		setPendingId(idToAnswer);
		setError("");
		setSuccess("");
		try {
			const trimmed = responseNote.trim();
			await photographerApi.answerScheduleChange(orderId, idToAnswer, { choice: "WAIT", ...(trimmed ? { note: trimmed } : {}) });
			setAnswered((current) => ({ ...current, [idToAnswer]: true }));
			setSuccess(`Đã gửi phản hồi “Đồng ý chờ” cho phiếu đổi lịch #${idToAnswer}.`);
			setNote("");
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setPendingId(null);
		}
	}

	return (
		<details className="order-tracking-card group" open={Boolean(changeId) || changes.length > 0 || undefined}>
			<summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
				<span>Phiếu đổi lịch do sự cố máy</span>
				<ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
			</summary>
			<div className="mt-3 grid gap-3">
				{changes.length > 0 ? changes.map((change) => {
					const response = answered[change.id]
						? "Đã đồng ý chờ"
						: change.customerResponseStatus === "WAIT"
							? "Đã đồng ý chờ"
							: change.customerResponseStatus === "CANCEL"
								? "Đã yêu cầu hủy đơn"
								: change.customerResponseStatus === "TRANSFER"
									? "Đã yêu cầu chuyển lab"
									: change.requiresResponse
										? "Đang chờ phản hồi"
										: "Không cần phản hồi";
					return (
						<article key={change.id} className="rounded-lg border p-3">
							<strong>Phiếu đổi lịch #{change.id}</strong>
							<p className="order-card-description">Hẹn trả: {formatDate(change.oldPromisedAt)} → {formatDate(change.newPromisedAt)}</p>
							<p className="order-card-description">{change.requiresResponse ? `Phản hồi trước ${formatDate(change.responseDueAt)}` : "Không yêu cầu phản hồi"} · {response}</p>
							{change.requiresResponse && !change.customerResponseStatus && !answered[change.id] ? (
								<Button className="mt-3" disabled={pendingId !== null} onClick={() => void answer(change.id)}>
									{pendingId === change.id ? "Đang gửi…" : "Đồng ý chờ"}
								</Button>
							) : null}
						</article>
					);
				}) : (
					<form className="grid gap-3" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (valid) void answer(id, note); }}>
						<InlineMessage tone="info">
							Chưa có danh sách phiếu cho đơn này. Mã được điền sẵn khi bạn mở đơn từ liên kết có phiếu; nếu trống, hãy dùng mã lab đã cung cấp.
						</InlineMessage>
						<label className="grid gap-1 text-sm">
							Mã thay đổi lịch
							<Input type="number" min={1} step={1} inputMode="numeric" required value={changeId} disabled={pendingId !== null} onChange={(event) => setChangeId(event.target.value)} />
						</label>
						<label className="grid gap-1 text-sm">
							Ghi chú (tùy chọn, tối đa {NOTE_MAX} ký tự)
							<Textarea maxLength={NOTE_MAX} value={note} disabled={pendingId !== null} onChange={(event) => setNote(event.target.value)} />
						</label>
						<div className="flex justify-end">
							<Button type="submit" disabled={!valid || pendingId !== null}>{pendingId === id ? "Đang gửi…" : "Đồng ý chờ"}</Button>
						</div>
					</form>
				)}
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				{success ? <InlineMessage tone="success">{success}</InlineMessage> : null}
			</div>
		</details>
	);
}
