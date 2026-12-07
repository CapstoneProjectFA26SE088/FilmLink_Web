import { Suspense } from "react";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { VnpayReturnView } from "@/components/shared/payments/vnpay-return-view";

export default function VnpayReturnPage() {
	return (
		<main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-4 py-10">
			<Suspense fallback={<StatePanel variant="loading" rows={3} label="Đang đọc kết quả VNPay…" />}>
				<VnpayReturnView />
			</Suspense>
		</main>
	);
}
