"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { formatMoney } from "@/lib/format";
import { photographerApi } from "@/lib/photographer-api";

export function VnpayReturnView() {
	const searchParams = useSearchParams();
	const queryString = searchParams.toString();
	const queryClient = useQueryClient();
	const invalidatedRef = useRef<string | null>(null);

	const resultQuery = useQuery({
		queryKey: ["vnpay-return", queryString],
		queryFn: () => photographerApi.verifyVnpayReturn(queryString),
		enabled: Boolean(searchParams.get("vnp_TxnRef") || searchParams.get("vnp_ResponseCode")),
		retry: false,
	});

	useEffect(() => {
		if (!resultQuery.data || invalidatedRef.current === queryString) return;
		invalidatedRef.current = queryString;
		void queryClient.invalidateQueries({ queryKey: ["photographer", "orders"] });
		if (resultQuery.data.serviceOrderId) {
			void queryClient.invalidateQueries({
				queryKey: ["photographer", "order", resultQuery.data.serviceOrderId],
			});
			void queryClient.invalidateQueries({
				queryKey: ["photographer", "order-payments", resultQuery.data.serviceOrderId],
			});
		}
		if (resultQuery.data.consignmentSaleId) {
			void queryClient.invalidateQueries({ queryKey: ["consignment-sales"] });
			void queryClient.invalidateQueries({ queryKey: ["consignment-listings"] });
			void queryClient.invalidateQueries({ queryKey: ["consignments"] });
		}
	}, [queryClient, queryString, resultQuery.data]);

	if (!searchParams.get("vnp_TxnRef") && !searchParams.get("vnp_ResponseCode")) {
		return (
			<StatePanel
				variant="empty"
				title="Thiếu thông tin giao dịch VNPay"
				description="Trang này dùng để xác nhận kết quả sau khi thanh toán trực tuyến trên cổng VNPay."
				action={
					<Link href="/orders" className={buttonVariants()}>
						Xem đơn hàng của tôi <ArrowRight aria-hidden="true" />
					</Link>
				}
			/>
		);
	}

	if (resultQuery.isLoading) {
		return <StatePanel variant="loading" rows={3} label="Đang xác thực kết quả thanh toán VNPay…" />;
	}

	if (resultQuery.isError) {
		return (
			<StatePanel
				variant="error"
				title="Không thể xác thực giao dịch VNPay"
				description={
					resultQuery.error instanceof Error
						? resultQuery.error.message
						: "Chữ ký giao dịch không hợp lệ hoặc máy chủ tạm thời gián đoạn."
				}
				onRetry={() => void resultQuery.refetch()}
			/>
		);
	}

	const data = resultQuery.data;
	if (!data) return null;

	const isSuccess = Boolean(data.success);

	return (
		<section className="mx-auto flex w-full max-w-xl flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
			<div className="flex items-start gap-3">
				{isSuccess ? (
					<CheckCircle2 className="mt-0.5 size-7 shrink-0 text-primary" aria-hidden="true" />
				) : (
					<AlertCircle className="mt-0.5 size-7 shrink-0 text-destructive" aria-hidden="true" />
				)}
				<div>
					<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
						Kết quả thanh toán VNPay
					</p>
					<h1 className="text-xl font-bold text-foreground">
						{isSuccess ? "Thanh toán thành công" : "Thanh toán chưa hoàn tất"}
					</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						{data.message || (isSuccess ? "Giao dịch đã được cổng VNPay xác nhận." : "Giao dịch bị hủy hoặc không hợp lệ.")}
					</p>
				</div>
			</div>

			<dl className="grid gap-2 rounded-xl border border-border bg-surface-muted p-4 text-sm">
				<div className="flex justify-between gap-4">
					<dt className="text-muted-foreground">Mã giao dịch</dt>
					<dd className="font-mono font-semibold">{data.transactionCode ?? "—"}</dd>
				</div>
				<div className="flex justify-between gap-4">
					<dt className="text-muted-foreground">Số tiền</dt>
					<dd className="font-semibold">{formatMoney(data.amountVnd)}</dd>
				</div>
				<div className="flex justify-between gap-4">
					<dt className="text-muted-foreground">Mã phản hồi VNPay</dt>
					<dd className="font-mono">{data.responseCode ?? "—"}</dd>
				</div>
				{data.paymentStatus ? (
					<div className="flex justify-between gap-4">
						<dt className="text-muted-foreground">Trạng thái hệ thống</dt>
						<dd className="font-medium">{data.paymentStatus}</dd>
					</div>
				) : null}
			</dl>

			<div className="flex flex-wrap gap-3">
				{data.serviceOrderId ? (
					<Link href={`/orders/${data.serviceOrderId}`} className={buttonVariants()}>
						Xem đơn dịch vụ <ArrowRight aria-hidden="true" />
					</Link>
				) : null}
				{data.consignmentSaleId ? (
					<Link href="/marketplace" className={buttonVariants()}>
						Quay lại sàn ký gửi <ArrowRight aria-hidden="true" />
					</Link>
				) : null}
				<Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
					Về trang chính
				</Link>
			</div>
		</section>
	);
}
