import type { ReactNode } from "react";
import { ConsignmentHubShell } from "@/components/user/marketplace/consignment-hub-shell";
import { MarketplaceTopBar } from "@/components/user/marketplace/marketplace-top-bar";

export default function ConsignmentHubLayout({
	children,
}: {
	children: ReactNode;
}) {
	return (
		<div className="marketplace-workspace">
			<MarketplaceTopBar activeView="hub" />
			<header className="mb-6">
				<p className="eyebrow">CHỢ KÝ GỬI · BẢNG ĐIỀU KHIỂN CÁ NHÂN</p>
				<h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
					Ký gửi &amp; Đơn của tôi
				</h1>
				<p className="mt-1 text-sm text-text-secondary">
					Đặt lịch kiểm định, duyệt đề nghị giá, quản lý tài khoản nhận tiền và theo dõi đơn mua trong một nơi.
				</p>
			</header>
			<ConsignmentHubShell>{children}</ConsignmentHubShell>
		</div>
	);
}
