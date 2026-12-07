"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { labOwnerApi, type Machine } from "@/lib/lab-owner-api";
import { useLabOwnerWorkspace } from "../workspace";
import pageStyles from "../lab-owner-pages.module.css";

type PackageRow = { id: number; status: "ON_SALE" | "WITHDRAWN" };
type Loaded = { packages: PackageRow[]; machines: Machine[] };
const hasHours = (hours?: { closed: boolean; opensAt?: string | null; closesAt?: string | null }[]) =>
	hours?.some((hour) => !hour.closed && hour.opensAt && hour.closesAt && hour.opensAt < hour.closesAt) ?? false;

export function SetupChecklist() {
	const { lab } = useLabOwnerWorkspace();
	const [data, setData] = useState<Loaded | null>(null);
	const [failed, setFailed] = useState(false);
	const [retry, setRetry] = useState(0);

	useEffect(() => {
		if (!lab?.id) return;
		const controller = new AbortController();
		Promise.all([
			labOwnerApi<PackageRow[]>("film-labs/me/packages", { signal: controller.signal }),
			labOwnerApi<Machine[]>("film-labs/me/machines", { signal: controller.signal }),
		])
			.then(([packages, machines]) => {
				if (!controller.signal.aborted) { setData({ packages, machines }); setFailed(false); }
			})
			.catch(() => { if (!controller.signal.aborted) setFailed(true); });
		return () => controller.abort();
	}, [lab?.id, retry]);

	if (!lab) return <StatePanel variant="empty" title="Chưa có hồ sơ Film Lab" description="Hoàn tất đăng ký và chờ hồ sơ được duyệt để thiết lập lab." />;
	if (failed) return <StatePanel variant="error" title="Chưa kiểm tra được thiết lập Film Lab" onRetry={() => { setFailed(false); setRetry((value) => value + 1); }} />;
	if (!data) return <StatePanel variant="loading" rows={2} label="Đang kiểm tra các bước thiết lập Film Lab…" />;

	const activeMachines = data.machines.filter((machine) => machine.status === "ACTIVE");
	const steps = [
		{ label: "Hoàn thiện hồ sơ Film Lab (tên, địa chỉ, số điện thoại)", done: Boolean(lab.labName?.trim() && lab.addressLine?.trim() && lab.district?.trim() && lab.province?.trim() && lab.contactPhone?.trim()), href: "/lab-owner/profile" },
		{ label: "Khai báo giờ mở cửa của Film Lab", done: hasHours(lab.openingHours), href: "/lab-owner/profile" },
		{ label: "Tạo ít nhất một gói dịch vụ đang bán", done: data.packages.some((item) => item.status === "ON_SALE"), href: "/lab-owner/services" },
		{ label: "Khai báo máy tráng đang hoạt động", done: activeMachines.some((machine) => machine.machineType === "PROCESSOR"), href: "/lab-owner/machines" },
		{ label: "Khai báo máy scan đang hoạt động", done: activeMachines.some((machine) => machine.machineType === "SCANNER"), href: "/lab-owner/machines" },
		{ label: "Đặt giờ làm việc cho các máy đang hoạt động", done: activeMachines.length > 0 && activeMachines.every((machine) => hasHours(machine.workingHours)), href: "/lab-owner/machines" },
	];
	const doneCount = steps.filter((step) => step.done).length;
	const ready = doneCount === steps.length;
	const accepting = lab.acceptingOrders === true;

	return (
		<section className={`${pageStyles.panel} mb-6`} aria-labelledby="lab-setup-title">
			<div className={pageStyles.panelHeader}>
				<h2 id="lab-setup-title">Hướng dẫn thiết lập Film Lab</h2>
				<span role="status" className={`${pageStyles.badge} ${ready && accepting ? pageStyles.badgeSuccess : pageStyles.badgeWarning}`}>
					{ready ? (accepting ? "Đã sẵn sàng nhận đơn" : "Đã hoàn tất thiết lập · Chưa bật nhận đơn") : `Hoàn thành ${doneCount}/${steps.length} bước`}
				</span>
			</div>
			<div className={pageStyles.detailBody}>
				{steps.map((step) => (
					<div className={pageStyles.detailLine} key={step.label}>
						<span className="inline-flex items-center gap-2">
							{step.done ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" /> : <Circle className="size-4 shrink-0" aria-hidden="true" />}
							{step.label}
						</span>
						{step.done ? <strong>Đã xong</strong> : <Link href={step.href} className="underline underline-offset-4">Thiết lập</Link>}
					</div>
				))}
				<p>{accepting ? "Lab đang bật nhận đơn." : "Lab đang tạm ngừng nhận đơn. Hoàn tất thiết lập rồi bật nhận đơn trong hồ sơ Film Lab."}</p>
				{!accepting && <Link href="/lab-owner/profile" className="underline underline-offset-4">Mở cài đặt nhận đơn</Link>}
				<Button type="button" variant="outline" size="sm" onClick={() => { setData(null); setRetry((value) => value + 1); }}>Kiểm tra lại thiết lập</Button>
			</div>
		</section>
	);
}
