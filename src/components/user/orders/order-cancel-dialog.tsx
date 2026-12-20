"use client";

import { useState } from "react";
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
import { formatCancellationQuoteSummary, isPostReceiptCancelStatus, validateCancelReason } from "@/lib/order-cancel";
import {
	errorMessage,
	PhotographerApiError,
	photographerApi,
	type CancellationQuote,
	type OrderDetail,
} from "@/lib/photographer-api";

/** Hủy đơn hai bước: ghi lý do, xem số tiền hoàn rồi mới xác nhận. */
export function OrderCancelDialog({
	order,
	onCancelled,
	onConflict,
}: {
	order: OrderDetail;
	onCancelled: (order: OrderDetail) => void;
	onConflict: () => void;
}) {
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [quote, setQuote] = useState<CancellationQuote | null>(null);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function changeOpen(next: boolean) {
		if (pending) return;
		setOpen(next);
		setQuote(null);
		setError(null);
	}

	async function run(action: () => Promise<void>) {
		if (pending) return;
		setPending(true);
		setError(null);
		try {
			await action();
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 409) onConflict();
			setError(errorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	function requestQuote() {
		const invalid = validateCancelReason(reason);
		if (invalid) return setError(invalid);
		void run(async () => setQuote(await photographerApi.cancelQuote(order.id)));
	}

	const summary = quote ? formatCancellationQuoteSummary(quote) : null;
	const labName = order.lab?.labName ?? "Film Lab";

	return (
		<>
			<Button type="button" variant="ghost" className="w-full text-destructive" onClick={() => changeOpen(true)}>
				Hủy đơn
			</Button>
			<AlertDialog open={open} onOpenChange={changeOpen}>
				<AlertDialogContent className="data-[size=default]:sm:max-w-md">
					<AlertDialogHeader>
						<AlertDialogTitle>Hủy đơn {order.orderCode}?</AlertDialogTitle>
						<AlertDialogDescription>
							{quote
								? quote.cancellable
									? "Kiểm tra số tiền hoàn trước khi hủy. Đơn đã hủy không mở lại được."
									: (quote.reasonIfNot ?? "Đơn này hiện không hủy được.")
								: isPostReceiptCancelStatus(order.status)
									? "Lab đã nhận phim nên hủy lúc này có thể mất phí. Bạn sẽ thấy số tiền hoàn trước khi xác nhận."
									: "Lab chưa nhận phim nên bạn hủy không mất phí."}
						</AlertDialogDescription>
					</AlertDialogHeader>

					{summary && quote?.cancellable ? (
						<dl className="m-0 grid gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:tabular-nums [&_div]:flex [&_div]:justify-between [&_div]:gap-4">
							<div>
								<dt>Đã thanh toán</dt>
								<dd>{summary.netPaidLabel}</dd>
							</div>
							<div>
								<dt>Phí hủy</dt>
								<dd>{summary.feeLabel}</dd>
							</div>
							<div className="border-t border-border pt-2">
								<dt>Hoàn lại</dt>
								<dd>{summary.refundLabel}</dd>
							</div>
						</dl>
					) : null}
					{quote?.cancellable && quote.filmReturnRequired ? (
						<InlineMessage tone="warning">Bạn cần đến {labName} nhận lại phim đã gửi.</InlineMessage>
					) : null}

					{quote ? null : (
						<label className="grid gap-1.5 text-sm font-medium">
							Vì sao bạn hủy?
							<Textarea
								rows={3}
								maxLength={500}
								value={reason}
								disabled={pending}
								placeholder="Ví dụ: tôi chọn nhầm gói tráng"
								onChange={(event) => setReason(event.target.value)}
							/>
							<span className="text-xs font-normal text-muted-foreground">Từ 10 đến 500 ký tự. Lab sẽ đọc lý do này.</span>
						</label>
					)}
					{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>Giữ lại đơn</AlertDialogCancel>
						{quote ? (
							<Button
								variant="destructive"
								disabled={pending || !quote.cancellable}
								onClick={() =>
									void run(async () => {
										const updated = await photographerApi.cancelOrder(order.id, reason.trim());
										setOpen(false);
										onCancelled(updated);
									})
								}
							>
								{pending ? "Đang hủy đơn…" : "Hủy đơn"}
							</Button>
						) : (
							<Button disabled={pending} onClick={requestQuote}>
								{pending ? "Đang tính…" : "Xem số tiền hoàn"}
							</Button>
						)}
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
