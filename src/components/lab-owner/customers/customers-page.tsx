"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import styles from "../lab-owner-pages.module.css";

export function CustomersPage() {
	return <div className={styles.page}>
		<header className={styles.heading}><div><p className={styles.eyebrow}>Tệp khách hàng</p><h1>Khách hàng</h1><p>Thông tin khách hàng và lịch sử sử dụng dịch vụ tại lab.</p></div></header>
		<StatePanel variant="empty" title="Danh sách khách hàng chưa khả dụng"
			description="Bạn có thể xem thông tin liên hệ được cung cấp trong chi tiết từng đơn hàng."
			action={<Link className={buttonVariants({ variant: "outline" })} href="/lab-owner/orders">Xem đơn hàng của lab</Link>} />
	</div>;
}
