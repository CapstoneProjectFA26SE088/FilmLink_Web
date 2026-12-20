"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, ExternalLink, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { formatMoney } from "@/lib/format";
import {
	errorMessage,
	isSafeHttpUrl,
	PhotographerApiError,
	photographerApi,
	type OrderDetail,
} from "@/lib/photographer-api";
import styles from "./orders.module.css";

const VNPAY_MIN_AMOUNT_VND = 10_000;
const PAYMENT_LINK_REUSE_MAX_AGE_MS = 14 * 60_000;

function safeHttpUrl(value: string | null | undefined): string | null {
	const candidate = value ?? null;
	return isSafeHttpUrl(candidate) ? candidate : null;
}

function orderPaymentUrl(order: OrderDetail): string | null {
	const payment = order.payment;
	if (!payment || typeof payment !== "object") return null;
	const record = payment as Record<string, unknown>;
	const candidate = record.paymentUrl ?? record.url;
	return typeof candidate === "string" ? safeHttpUrl(candidate) : null;
}

/** Link đi kèm đơn có hạn; quá hạn thì phải xin link mới. */
function isPaymentLinkExpired(order: OrderDetail): boolean {
	const expiresAt = order.payment?.expiresAt;
	return Boolean(expiresAt) && Date.parse(expiresAt as string) <= Date.now();
}

export function OrderPaymentPanel({
	order,
	onPaymentSettled,
}: {
	order: OrderDetail;
	onPaymentSettled?: () => void;
}) {
	const queryClient = useQueryClient();
	const isTopUp = order.status === "AWAITING_TOP_UP";
	const embeddedUrl = isTopUp ? null : orderPaymentUrl(order);
	const amount = isTopUp
		? (order.outstandingVnd ?? 0)
		: (order.finalTotalVnd ?? order.estimatedTotalVnd ?? 0);

	const linkKey = `${order.id}:${order.status}:${order.outstandingVnd ?? 0}`;
	const [generatedLink, setGeneratedLink] = useState<{ url: string; key: string; expiresAt: number } | null>(null);
	const [linkPending, setLinkPending] = useState(false);
	const [pollingActive, setPollingActive] = useState(false);
	const [endpointMissing404, setEndpointMissing404] = useState(false);
	const [sandboxPending, setSandboxPending] = useState(false);
	const [notice, setNotice] = useState<{ tone: "info" | "warning" | "error"; text: string } | null>(null);
	const settledNotifiedRef = useRef(false);

	const paymentsQuery = useQuery({
		queryKey: ["photographer", "order-payments", order.id],
		queryFn: ({ signal }) => photographerApi.orderPayments(order.id, signal),
		refetchOnWindowFocus: true,
		refetchOnReconnect: true,
		refetchInterval: pollingActive ? 5_000 : false,
	});

	const items = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);
	const settled = useMemo(() => {
		if (isTopUp) {
			return typeof order.outstandingVnd === "number" && order.outstandingVnd <= 0;
		}
		return items.some((item) => item.status === "SUCCEEDED" && item.purpose === "ORDER_PAYMENT");
	}, [isTopUp, items, order.outstandingVnd]);

	useEffect(() => {
		if (isTopUp && pollingActive && paymentsQuery.dataUpdatedAt > 0) {
			void queryClient.invalidateQueries({ queryKey: ["photographer", "order", order.id] });
		}
	}, [isTopUp, order.id, paymentsQuery.dataUpdatedAt, pollingActive, queryClient]);

	useEffect(() => {
		if (settled && !settledNotifiedRef.current) {
			settledNotifiedRef.current = true;
			onPaymentSettled?.();
		}
	}, [onPaymentSettled, settled]);

	async function startOrderVnpay() {
		setLinkPending(true);
		setNotice(null);
		try {
			const reusableGenerated =
				generatedLink &&
				generatedLink.key === linkKey &&
				Date.now() < generatedLink.expiresAt
					? generatedLink.url
					: null;
			let targetUrl = reusableGenerated ?? (isPaymentLinkExpired(order) ? null : embeddedUrl);
			if (!targetUrl) {
				const returnUrl = `${window.location.origin}/payments/vnpay-return`;
				const link = await photographerApi.createOrderPaymentUrl(order.id, returnUrl);
				targetUrl = safeHttpUrl(link.paymentUrl);
				if (!targetUrl) {
					throw new Error("Liên kết thanh toán không hợp lệ. Hãy thử lại sau ít phút.");
				}
				setGeneratedLink({ url: targetUrl, key: linkKey, expiresAt: Date.now() + PAYMENT_LINK_REUSE_MAX_AGE_MS });
			}
			window.open(targetUrl, "_blank", "noopener,noreferrer");
			setPollingActive(true);
			setNotice({
				tone: "info",
				text: "VNPay đã mở ở tab mới. Trả tiền xong, bạn quay lại đây, đơn sẽ tự cập nhật.",
			});
			void queryClient.invalidateQueries({ queryKey: ["photographer", "order-payments", order.id] });
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 404) {
				setEndpointMissing404(true);
				setNotice({
					tone: "warning",
					text: "Chưa mở được cổng thanh toán cho đơn này. Hãy thử lại sau ít phút.",
				});
			} else {
				setNotice({
					tone: "error",
					text:
						cause instanceof PhotographerApiError
							? errorMessage(cause)
							: cause instanceof Error
								? cause.message
								: errorMessage(cause),
				});
			}
		} finally {
			setLinkPending(false);
		}
	}

	async function openSandboxFallback() {
		setSandboxPending(true);
		setNotice(null);
		try {
			const result = await photographerApi.vnpaySandboxUrl(Math.max(amount, VNPAY_MIN_AMOUNT_VND));
			const url = safeHttpUrl(result.paymentUrl);
			if (!url) throw new Error("Liên kết thanh toán không hợp lệ. Hãy thử lại sau ít phút.");
			window.open(url, "_blank", "noopener,noreferrer");
			setNotice({
				tone: "info",
				text: "Đã mở trang VNPay thử nghiệm, không gắn với đơn này.",
			});
		} catch (cause) {
			setNotice({
				tone: "error",
				text: cause instanceof PhotographerApiError ? errorMessage(cause) : errorMessage(cause),
			});
		} finally {
			setSandboxPending(false);
		}
	}

	return (
		<div className={styles.pay}>
			<div className={styles.actions}>
				<Button
					type="button"
					disabled={linkPending || settled}
					onClick={() => void startOrderVnpay()}
				>
					<CreditCard data-icon="inline-start" />
					{settled
						? "Đã ghi nhận thanh toán"
						: linkPending
							? "Đang mở VNPay…"
							: `Thanh toán ${formatMoney(amount)} qua VNPay`}
				</Button>
				{pollingActive && !settled ? (
					<Button
						type="button"
						variant="outline"
						disabled={paymentsQuery.isFetching}
						onClick={() => {
							void paymentsQuery.refetch();
							if (isTopUp) {
								void queryClient.invalidateQueries({ queryKey: ["photographer", "order", order.id] });
							}
						}}
					>
						<RefreshCw
							data-icon="inline-start"
							className={paymentsQuery.isFetching ? "animate-spin" : undefined}
						/>
						{paymentsQuery.isFetching ? "Đang kiểm tra…" : "Kiểm tra thanh toán"}
					</Button>
				) : null}
				{endpointMissing404 ? (
					<Button variant="outline" disabled={sandboxPending} onClick={() => void openSandboxFallback()}>
						<ExternalLink data-icon="inline-start" />
						{sandboxPending ? "Đang tạo link…" : "Mở VNPay thử nghiệm"}
					</Button>
				) : null}
			</div>

			{notice ? (
				<InlineMessage tone={notice.tone}>
					{notice.text}
				</InlineMessage>
			) : null}
		</div>
	);
}
