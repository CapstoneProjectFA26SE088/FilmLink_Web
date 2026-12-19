"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import { formatDateOnly, formatMoney } from "@/lib/format";
import { SAMPLE_PLANS, SAMPLE_REVENUE, SAMPLE_SUBSCRIPTIONS, type LabSubscription, type SubscriptionPlan } from "../data/sample-subscriptions";
import { BarList, DataTable, formatCount, FormField, PageHeader, Panel, SampleNotice, SearchField, StatStrip, StatusTabs } from "../shared/admin-ui";
import { TrendChart } from "../shared/charts";
import styles from "../admin.module.css";

const PLAN_STATUS_MAP: EnumLabelMap = {
	ACTIVE: { label: "Đang bán", tone: "success" },
	INACTIVE: { label: "Ngừng bán", tone: "neutral" },
};
const SUBSCRIPTION_STATUS_MAP: EnumLabelMap = {
	ACTIVE: { label: "Đang dùng", tone: "success" },
	EXPIRED: { label: "Hết hạn", tone: "neutral" },
	CANCELLED: { label: "Đã hủy", tone: "danger" },
};
const DAY_MS = 86_400_000;
const EXPIRING_DAYS = 7;
const loadedAt = Date.now();

const daysLeft = (item: LabSubscription) => Math.ceil((Date.parse(item.endsAt) - loadedAt) / DAY_MS);
const priceLabel = (plan: SubscriptionPlan) => (plan.monthlyPriceVnd === 0 ? "Miễn phí" : formatMoney(plan.monthlyPriceVnd));

function PlanDialog({ plan, onClose, onSave }: { plan: SubscriptionPlan | null; onClose: () => void; onSave: (plan: SubscriptionPlan) => void }) {
	const [form, setForm] = useState({
		planCode: plan?.planCode ?? "",
		planName: plan?.planName ?? "",
		description: plan?.description ?? "",
		price: String(plan?.monthlyPriceVnd ?? ""),
		hasDisplayPriority: plan?.hasDisplayPriority ?? false,
	});

	return (
		<Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
			<DialogContent className="sm:max-w-lg">
				<form
					className={styles.form}
					onSubmit={(event) => {
						event.preventDefault();
						onSave({
							id: plan?.id ?? Date.now(),
							planCode: form.planCode.trim(),
							planName: form.planName.trim(),
							description: form.description.trim(),
							monthlyPriceVnd: Number(form.price),
							hasDisplayPriority: form.hasDisplayPriority,
							status: plan?.status ?? "ACTIVE",
						});
					}}
				>
					<DialogHeader>
						<DialogTitle className="text-lg">{plan ? `Sửa gói ${plan.planName}` : "Thêm gói"}</DialogTitle>
						<DialogDescription>Giá mới chỉ áp dụng cho kỳ đăng ký sau.</DialogDescription>
					</DialogHeader>
					<div className={styles.formGrid}>
						<FormField label="Tên gói"><input className={styles.control} required minLength={2} maxLength={100} value={form.planName} onChange={(event) => setForm({ ...form, planName: event.target.value })} /></FormField>
						<FormField label="Mã gói">
							<input className={styles.control} required disabled={plan !== null} maxLength={30} pattern="[A-Z][A-Z0-9_]*" value={form.planCode} onChange={(event) => setForm({ ...form, planCode: event.target.value.toUpperCase() })} />
						</FormField>
					</div>
					<FormField label="Giá mỗi tháng (₫)" hint="Nhập 0 cho gói miễn phí."><input className={styles.control} required type="number" min={0} step={1000} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></FormField>
					<FormField label="Mô tả"><textarea className={styles.control} maxLength={1000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField>
					<label className={styles.check}>
						<input type="checkbox" checked={form.hasDisplayPriority} onChange={(event) => setForm({ ...form, hasDisplayPriority: event.target.checked })} />
						Ưu tiên hiển thị lab trong tìm kiếm
					</label>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Hủy</Button>
						<Button type="submit">{plan ? "Lưu thay đổi" : "Thêm gói"}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function SubscriptionsPage() {
	const [plans, setPlans] = useState(SAMPLE_PLANS);
	const [editing, setEditing] = useState<SubscriptionPlan | "new" | null>(null);
	const [status, setStatus] = useState("");
	const [text, setText] = useState("");
	const [notice, setNotice] = useState("");
	const subscriptions = SAMPLE_SUBSCRIPTIONS;
	const active = subscriptions.filter((item) => item.status === "ACTIVE");
	const planOf = (id: number) => plans.find((plan) => plan.id === id);
	const users = (plan: SubscriptionPlan) => active.filter((item) => item.planId === plan.id).length;
	const revenue = plans.reduce((sum, plan) => sum + plan.monthlyPriceVnd * users(plan), 0);
	const keyword = text.trim().toLocaleLowerCase("vi");
	const rows = subscriptions.filter((item) => (!status || item.status === status) && (!keyword || item.labName.toLocaleLowerCase("vi").includes(keyword)));
	const count = (value: LabSubscription["status"]) => subscriptions.filter((item) => item.status === value).length;

	function savePlan(next: SubscriptionPlan) {
		setPlans((current) => (current.some((plan) => plan.id === next.id) ? current.map((plan) => (plan.id === next.id ? next : plan)) : [...current, next]));
		setEditing(null);
		setNotice(`Đã cập nhật gói ${next.planName}. Đây là dữ liệu mẫu nên sẽ mất khi tải lại trang.`);
	}

	return (
		<div className={styles.page}>
			<PageHeader
				title="Gói đăng ký"
				description="Các gói trả phí dành cho Film Lab và những lab đang dùng."
				actions={<Button onClick={() => { setNotice(""); setEditing("new"); }}><Plus aria-hidden="true" /> Thêm gói</Button>}
			/>
			<SampleNotice>Backend đã có bảng gói và đăng ký nhưng chưa có API, nên thao tác ở đây không được lưu lại.</SampleNotice>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<StatStrip
				label="Số liệu gói đăng ký"
				items={[
					{ label: "Thu mỗi tháng", value: formatMoney(revenue), hint: "Từ các gói đang dùng" },
					{ label: "Lab đang dùng gói", value: formatCount(active.length), hint: `${active.filter((item) => planOf(item.planId)?.monthlyPriceVnd).length} lab trả phí` },
					{ label: `Hết hạn trong ${EXPIRING_DAYS} ngày`, value: formatCount(active.filter((item) => daysLeft(item) <= EXPIRING_DAYS).length), hint: "Cần nhắc gia hạn" },
				]}
			/>
			<Panel title="Các gói">
				<div className={styles.plans}>
					{plans.map((plan) => (
						<article key={plan.id} className={styles.plan}>
							<header><h3>{plan.planName}</h3><EnumStatusBadge map={PLAN_STATUS_MAP} value={plan.status} /></header>
							<div className={styles.price}>{priceLabel(plan)}{plan.monthlyPriceVnd ? <small> mỗi tháng</small> : null}</div>
							<p>{plan.description}</p>
							<p>{formatCount(users(plan))} lab đang dùng{plan.hasDisplayPriority ? ", có ưu tiên hiển thị" : ""}</p>
							<div className={styles.planActions}>
								<Button size="sm" variant="outline" aria-label={`Sửa gói ${plan.planName}`} onClick={() => { setNotice(""); setEditing(plan); }}>Sửa</Button>
								<Button size="sm" variant="ghost" onClick={() => savePlan({ ...plan, status: plan.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })}>{plan.status === "ACTIVE" ? "Ngừng bán" : "Bán lại"}</Button>
							</div>
						</article>
					))}
				</div>
			</Panel>
			<div className={styles.grid}>
				<Panel title="Thu từ gói đăng ký" description="6 tháng gần nhất" className={styles.span7}>
					<div className={styles.panelBody}>
						<TrendChart points={SAMPLE_REVENUE} format={formatMoney} label={`Thu từ gói đăng ký: ${SAMPLE_REVENUE.map((point) => `${point.fullLabel} ${formatMoney(point.value)}`).join(", ")}`} />
					</div>
				</Panel>
				<Panel title="Thu mỗi tháng theo gói" className={styles.span5}>
					<div className={styles.panelBody}>
						<BarList format={formatMoney} items={plans.filter((plan) => plan.monthlyPriceVnd > 0).map((plan) => ({ label: plan.planName, value: plan.monthlyPriceVnd * users(plan) })).sort((a, b) => b.value - a.value)} />
					</div>
				</Panel>
			</div>
			<Panel title="Film Lab đăng ký">
				<StatusTabs
					label="Lọc theo trạng thái"
					value={status}
					onChange={setStatus}
					items={[
						{ value: "", label: "Tất cả", count: subscriptions.length },
						{ value: "ACTIVE", label: "Đang dùng", tone: "success", count: count("ACTIVE") },
						{ value: "EXPIRED", label: "Hết hạn", tone: "neutral", count: count("EXPIRED") },
						{ value: "CANCELLED", label: "Đã hủy", tone: "danger", count: count("CANCELLED") },
					]}
				/>
				<div className={styles.toolbar}><SearchField value={text} onChange={setText} placeholder="Tên Film Lab" /></div>
				<DataTable
					label="Film Lab đăng ký"
					rows={rows}
					rowKey={(item) => item.id}
					empty={{ title: "Không có đăng ký phù hợp", description: "Thử bỏ bớt điều kiện lọc." }}
					columns={[
						{ header: "Film Lab", cell: (item) => <strong className="font-semibold">{item.labName}</strong> },
						{ header: "Gói", cell: (item) => planOf(item.planId)?.planName ?? "—" },
						{ header: "Giá mỗi tháng", align: "end", cell: (item) => { const plan = planOf(item.planId); return plan ? priceLabel(plan) : "—"; } },
						{ header: "Bắt đầu", className: styles.nowrap, cell: (item) => formatDateOnly(item.startsAt) },
						{
							header: "Hết hạn",
							className: styles.nowrap,
							cell: (item) => (
								<>
									{formatDateOnly(item.endsAt)}
									{item.status === "ACTIVE" && daysLeft(item) <= EXPIRING_DAYS ? <small className={styles.warnText}>Còn {daysLeft(item)} ngày</small> : null}
								</>
							),
						},
						{ header: "Trạng thái", cell: (item) => <EnumStatusBadge map={SUBSCRIPTION_STATUS_MAP} value={item.status} /> },
					]}
				/>
			</Panel>
			{editing ? <PlanDialog plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSave={savePlan} /> : null}
		</div>
	);
}
