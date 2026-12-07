"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, ExternalLink, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { formatDate, formatMoney } from "@/lib/format";
import {
	errorMessage,
	isSafeHttpUrl,
	PhotographerApiError,
	photographerApi,
	type OrderDetail,
} from "@/lib/photographer-api";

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

	const activeCheckoutUrl =
		generatedLink && generatedLink.key === linkKey ? generatedLink.url : embeddedUrl;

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
			let targetUrl = reusableGenerated ?? embeddedUrl;
			if (!targetUrl) {
				const returnUrl = `${window.location.origin}/payments/vnpay-return`;
				const link = await photographerApi.createOrderPaymentUrl(order.id, returnUrl);
				targetUrl = safeHttpUrl(link.paymentUrl);
				if (!targetUrl) {
					throw new Error("Backend trả về liên kết thanh toán không hợp lệ.");
				}
				setGeneratedLink({ url: targetUrl, key: linkKey, expiresAt: Date.now() + PAYMENT_LINK_REUSE_MAX_AGE_MS });
			}
			window.open(targetUrl, "_blank", "noopener,noreferrer");
			setPollingActive(true);
			setNotice({
				tone: "info",
				text: "Đã mở cổng thanh toán VNPay ở tab mới. Trạng thái đơn sẽ tự cập nhật khi bạn quay lại hoặc sau mỗi 5 giây.",
			});
			void queryClient.invalidateQueries({ queryKey: ["photographer", "order-payments", order.id] });
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 404) {
				setEndpointMissing404(true);
				setNotice({
					tone: "warning",
					text: "Môi trường backend hiện tại chưa bật endpoint tạo link thanh toán theo đơn (/payment-url).",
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
			if (!url) throw new Error("Backend trả về link không hợp lệ.");
			window.open(url, "_blank", "noopener,noreferrer");
			setNotice({
				tone: "info",
				text: "Đã mở VNPay sandbox thử nghiệm (không gắn với đơn hàng).",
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

	const checkedAt = paymentsQuery.dataUpdatedAt
		? new Date(paymentsQuery.dataUpdatedAt).toISOString()
		: "";

	const diagnostics = {
		thoiDiemKiemTra: checkedAt || "đang kiểm tra…",
		donHang: { id: order.id, orderCode: order.orderCode, status: order.status, paymentMethod: order.paymentMethod },
		soTienCanThanhToan: amount,
		"GET orders/{id} → payment": order.payment ?? null,
		"GET payments/by-order/{id}": paymentsQuery.isError
			? { loi: errorMessage(paymentsQuery.error) }
			: paymentsQuery.data ?? "đang tải…",
		activeCheckoutUrl,
		pollingActive,
	};

	return (
		<section className="order-tracking-card order-confirm-card" aria-labelledby="order-pay-heading">
			<h2 id="order-pay-heading">{isTopUp ? "Thanh toán phần chênh lệch" : "Thanh toán đơn hàng"}</h2>
			<p className="order-card-description">
				{isTopUp
					? `Đơn phát sinh chi phí bổ sung sau kiểm đếm / dịch vụ thực tế. Cần thanh toán thêm ${formatMoney(amount)} qua VNPay để tiếp tục.`
					: `Đơn chọn thanh toán trực tuyến qua VNPay. Cần thanh toán ${formatMoney(amount)} để Film Lab xác nhận đơn.`}
			</p>

			<div className="order-card-actions">
				<Button
					type="button"
					disabled={linkPending || settled}
					onClick={() => void startOrderVnpay()}
				>
					<CreditCard data-icon="inline-start" />
					{settled
						? "Đã ghi nhận thanh toán"
						: linkPending
							? "Đang tạo link VNPay…"
							: isTopUp
								? "Thanh toán phần chênh lệch"
								: activeCheckoutUrl
									? "Mở cổng VNPay"
									: "Thanh toán qua VNPay"}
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
						{sandboxPending ? "Đang tạo link…" : "Mở VNPay sandbox dự phòng"}
					</Button>
				) : null}
			</div>

			{notice ? (
				<InlineMessage tone={notice.tone} className="mt-3">
					{notice.text}
				</InlineMessage>
			) : null}

			<details className="order-payment-diagnostics">
				<summary>Chi tiết đối soát thanh toán</summary>
				<p className="order-card-description">
					Cập nhật lúc {checkedAt ? formatDate(checkedAt) : "…"} · tự động đồng bộ khi quay lại tab.
				</p>
				<pre>{JSON.stringify(diagnostics, null, 2)}</pre>
			</details>
		</section>
	);
}
