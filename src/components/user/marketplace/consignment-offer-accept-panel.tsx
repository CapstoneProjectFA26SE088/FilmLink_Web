"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Handshake } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { CONSIGNMENT_BOOKING_STATUS_LABELS, consignmentApi, mapConsignmentErrorMessage, type PriceOffer } from "@/lib/consignment-api";
import { formatDate, formatMoney } from "@/lib/format";

export function ConsignmentOfferAcceptPanel() {
	const queryClient = useQueryClient();
	const [offerIdInput, setOfferIdInput] = useState("");
	const [acceptingOffer, setAcceptingOffer] = useState(false);
	const [acceptedOffer, setAcceptedOffer] = useState<PriceOffer | null>(null);
	const [offerError, setOfferError] = useState<string | null>(null);

	const recentBookingsQuery = useQuery({
		queryKey: ["consignments", "seller-bookings", "recent-offers"],
		queryFn: () => consignmentApi.sellerBookings({ page: 0, size: 5 }),
		staleTime: 30_000,
	});

	async function handleAcceptOffer(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (acceptingOffer) return;
		const offerId = Number(offerIdInput.trim());
		if (!Number.isInteger(offerId) || offerId <= 0) {
			setOfferError("Vui lòng nhập Mã đề nghị giá (số nguyên dương).");
			return;
		}
		setAcceptingOffer(true);
		setOfferError(null);
		setAcceptedOffer(null);
		try {
			const result = await consignmentApi.acceptOffer(offerId);
			setAcceptedOffer(result);
			setOfferIdInput("");
			void queryClient.invalidateQueries({ queryKey: ["consignments"] });
		} catch (cause) {
			setOfferError(mapConsignmentErrorMessage(cause));
		} finally {
			setAcceptingOffer(false);
		}
	}

	const recentBookings = recentBookingsQuery.data?.content ?? [];

	return (
		<section className="flex flex-col gap-5">
			<div className="flex items-start gap-3 border-b border-border pb-4">
				<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
					<Handshake className="size-5" aria-hidden="true" />
				</span>
				<div>
					<h2 className="text-lg font-semibold text-foreground">
						Chấp nhận đề nghị giá ký gửi
					</h2>
					<p className="mt-0.5 text-sm text-text-secondary">
						Xác nhận mức giá Film Lab đề xuất để mở bán thiết bị của bạn lên chợ.
					</p>
				</div>
			</div>

			<InlineMessage tone="info">
				Hãy đảm bảo bạn đã cấu hình Tài khoản nhận tiền trước khi chấp nhận đề nghị giá ký gửi.
			</InlineMessage>

			<form onSubmit={(event) => void handleAcceptOffer(event)} className="grid gap-4">
				<label className="grid gap-1.5 text-sm font-medium text-foreground">
					<span>Mã đề nghị giá (Offer ID)</span>
					<Input
						type="number"
						min={1}
						step={1}
						inputMode="numeric"
						required
						value={offerIdInput}
						onChange={(event) => setOfferIdInput(event.target.value)}
						placeholder="Ví dụ: 105"
						className="h-11 tabular-nums"
					/>
				</label>

				{offerError ? <InlineMessage tone="error">{offerError}</InlineMessage> : null}

				{acceptedOffer ? (
					<InlineMessage tone="success">
						<span className="inline-flex items-center gap-1.5">
							<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
							Đã chấp nhận đề nghị #{acceptedOffer.id} với mức giá{" "}
							<span className="tabular-nums">{formatMoney(acceptedOffer.priceVnd)}</span> (Trạng thái:{" "}
							{acceptedOffer.itemStatus || acceptedOffer.status}).
						</span>
					</InlineMessage>
				) : null}

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
					<Link
						href="/marketplace/my-hub/balance"
						className={buttonVariants({ variant: "outline" })}
					>
						Kiểm tra tài khoản ngân hàng
					</Link>
					<Button type="submit" disabled={acceptingOffer}>
						{acceptingOffer ? "Đang xác nhận…" : "Chấp nhận đề nghị giá"}
					</Button>
				</div>
			</form>

			{recentBookings.length ? (
				<div className="border-t border-border pt-4">
					<h3 className="mb-2.5 text-sm font-semibold text-foreground">
						Lịch hẹn ký gửi gần đây
					</h3>
					<ul className="grid gap-2">
						{recentBookings.map((booking) => (
							<li
								key={booking.id}
								className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm"
							>
								<div>
									<strong className="tabular-nums">{booking.bookingCode}</strong> ·{" "}
									{booking.labName ?? `Lab #${booking.filmLabId}`}
									<p className="text-xs text-muted-foreground tabular-nums">
										Khung giờ: {formatDate(booking.slotStartAt)}
									</p>
								</div>
								<span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium">
									{CONSIGNMENT_BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
								</span>
							</li>
						))}
					</ul>
				</div>
			) : null}
		</section>
	);
}
