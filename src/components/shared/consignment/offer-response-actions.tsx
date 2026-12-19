"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { formatMoney } from "@/lib/format";

const MAX_PRICE_VND = 500_000_000;
const REJECT_REASON_MAX = 500;

export type CounterInput = { priceVnd: number; justification: string };

/**
 * Counter-offer and reject forms shared by the seller and the lab.
 * Accepting stays with each caller because it shows its own payout preview.
 */
export function OfferResponseActions({
	currentPriceVnd,
	justificationMin,
	justificationMax,
	disabled,
	onCounter,
	onReject,
	acceptButton,
}: {
	currentPriceVnd: number;
	/** Seller counters need 1–500 characters; lab counters 20–1000. */
	justificationMin: number;
	justificationMax: number;
	disabled?: boolean;
	onCounter: (input: CounterInput) => Promise<unknown>;
	onReject: (reason: string) => Promise<unknown>;
	acceptButton?: React.ReactNode;
}) {
	const priceId = useId();
	const reasonId = useId();
	const [mode, setMode] = useState<"counter" | "reject" | null>(null);
	const [price, setPrice] = useState(String(currentPriceVnd || ""));
	const [justification, setJustification] = useState("");
	const [reason, setReason] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function run(action: () => Promise<unknown>) {
		setPending(true);
		setError(null);
		try {
			await action();
			setMode(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Không thể gửi phản hồi. Vui lòng thử lại.");
		} finally {
			setPending(false);
		}
	}

	function submitCounter() {
		const priceVnd = Number(price);
		const text = justification.trim();
		if (!Number.isInteger(priceVnd) || priceVnd < 1 || priceVnd > MAX_PRICE_VND) {
			setError(`Giá đề xuất phải từ 1 đến ${formatMoney(MAX_PRICE_VND)}.`);
			return;
		}
		if (priceVnd === currentPriceVnd) {
			setError("Giá đề xuất lại cần khác mức giá hiện tại.");
			return;
		}
		if (text.length < justificationMin || text.length > justificationMax) {
			setError(`Lý do cần từ ${justificationMin} đến ${justificationMax} ký tự.`);
			return;
		}
		void run(() => onCounter({ priceVnd, justification: text }));
	}

	const busy = disabled || pending;

	return (
		<div className="grid gap-3">
			<div className="flex flex-wrap items-center gap-2">
				{acceptButton}
				<Button
					type="button"
					variant={mode === "counter" ? "default" : "outline"}
					disabled={busy}
					aria-expanded={mode === "counter"}
					onClick={() => { setError(null); setMode(mode === "counter" ? null : "counter"); }}
				>
					Đề xuất mức giá khác
				</Button>
				<Button
					type="button"
					variant={mode === "reject" ? "destructive" : "outline"}
					disabled={busy}
					aria-expanded={mode === "reject"}
					onClick={() => { setError(null); setMode(mode === "reject" ? null : "reject"); }}
				>
					Từ chối
				</Button>
			</div>

			{mode === "counter" ? (
				<form
					className="grid gap-2 rounded-lg border border-border bg-surface p-3 text-sm"
					onSubmit={(event) => {
						event.preventDefault();
						if (!pending) submitCounter();
					}}
				>
					<label htmlFor={priceId} className="font-medium">Mức giá bạn đề xuất (VNĐ)</label>
					<Input
						id={priceId}
						type="number"
						inputMode="numeric"
						min={1}
						max={MAX_PRICE_VND}
						value={price}
						onChange={(event) => setPrice(event.target.value)}
						disabled={pending}
					/>
					<label htmlFor={`${priceId}-why`} className="font-medium">
						Lý do ({justificationMin}–{justificationMax} ký tự)
					</label>
					<Textarea
						id={`${priceId}-why`}
						value={justification}
						maxLength={justificationMax}
						onChange={(event) => setJustification(event.target.value)}
						disabled={pending}
						className="min-h-20"
						placeholder="Ví dụ: giá thị trường của thiết bị cùng hạng, tình trạng thực tế…"
					/>
					<div className="flex gap-2">
						<Button type="submit" disabled={pending}>{pending ? "Đang gửi…" : "Gửi đề xuất"}</Button>
						<Button type="button" variant="ghost" disabled={pending} onClick={() => setMode(null)}>Huỷ</Button>
					</div>
				</form>
			) : null}

			{mode === "reject" ? (
				<form
					className="grid gap-2 rounded-lg border border-destructive/30 bg-surface p-3 text-sm"
					onSubmit={(event) => {
						event.preventDefault();
						if (!pending) void run(() => onReject(reason.trim()));
					}}
				>
					<label htmlFor={reasonId} className="font-medium">Lý do từ chối (tuỳ chọn, tối đa {REJECT_REASON_MAX} ký tự)</label>
					<Textarea
						id={reasonId}
						value={reason}
						maxLength={REJECT_REASON_MAX}
						onChange={(event) => setReason(event.target.value)}
						disabled={pending}
						className="min-h-16"
					/>
					<p className="text-xs text-muted-foreground">Từ chối sẽ kết thúc thương lượng với đề xuất này.</p>
					<div className="flex gap-2">
						<Button type="submit" variant="destructive" disabled={pending}>{pending ? "Đang gửi…" : "Xác nhận từ chối"}</Button>
						<Button type="button" variant="ghost" disabled={pending} onClick={() => setMode(null)}>Huỷ</Button>
					</div>
				</form>
			) : null}

			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
		</div>
	);
}
