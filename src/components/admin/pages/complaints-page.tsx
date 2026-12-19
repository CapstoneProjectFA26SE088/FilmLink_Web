"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import { formatDate, formatFileSize, formatMoney } from "@/lib/format";
import { SAMPLE_COMPLAINTS, type Complaint, type ComplaintConclusion, type ComplaintStatus } from "../data/sample-complaints";
import {
	BarList, DataTable, DetailSheet, Facts, formatCount, FormField, PageHeader, Panel, PartsBar, SampleNotice, SearchField, Section, StatusTabs,
} from "../shared/admin-ui";
import styles from "../admin.module.css";

const TYPE_LABELS: Record<string, string> = {
	REFUND_REQUEST: "Yêu cầu hoàn tiền",
	DAMAGED_FILM: "Phim bị hỏng",
	PAYMENT_DISPUTE: "Tranh chấp thanh toán",
	ROLL_COUNT_DISPUTE: "Sai số cuộn phim",
	SCAN_QUALITY: "Chất lượng scan",
	LOST_IN_TRANSIT: "Thất lạc khi vận chuyển",
	ITEM_CONDITION: "Món ký gửi sai mô tả",
	ITEM_LOST_OR_DAMAGED: "Món ký gửi mất hoặc hỏng",
	COMMISSION_STATEMENT: "Sai bảng kê hoa hồng",
	OTHER: "Lý do khác",
};
const STATUS_MAP: EnumLabelMap = {
	OPEN: { label: "Chờ xử lý", tone: "danger" },
	AWAITING_INFORMATION: { label: "Chờ bổ sung", tone: "warning" },
	RESOLVED: { label: "Đã kết luận", tone: "success" },
};
const CONCLUSIONS: { value: ComplaintConclusion; label: string; hint: string }[] = [
	{ value: "FULLY_UPHELD", label: "Chấp nhận", hint: "Hoàn toàn bộ" },
	{ value: "PARTIALLY_UPHELD", label: "Một phần", hint: "Hoàn một phần" },
	{ value: "DISMISSED", label: "Bác", hint: "Không hoàn tiền" },
];
const REASON_MIN = 20;
const DAY_MS = 86_400_000;
const loadedAt = Date.now();

const typeLabel = (value: string) => TYPE_LABELS[value] ?? TYPE_LABELS.OTHER;
const subjectLabel = (item: Complaint) => `${item.subject.kind === "ORDER" ? "Đơn" : "Đơn ký gửi"} ${item.subject.code}`;
const isOverdue = (item: Complaint) =>
	item.status === "AWAITING_INFORMATION" && item.informationDueAt !== null && Date.parse(item.informationDueAt) < loadedAt;

function ComplaintSheet({ item, onClose, onUpdate }: {
	item: Complaint;
	onClose: () => void;
	onUpdate: (next: Complaint, message: string) => void;
}) {
	const [conclusion, setConclusion] = useState<ComplaintConclusion>("FULLY_UPHELD");
	const [partial, setPartial] = useState("");
	const [waived, setWaived] = useState(false);
	const [reason, setReason] = useState("");
	const paid = item.subject.paidVnd;
	const refund = conclusion === "FULLY_UPHELD" ? paid : conclusion === "PARTIALLY_UPHELD" ? Number(partial) : null;
	const refundProblem = conclusion === "PARTIALLY_UPHELD" && partial && (!Number.isInteger(refund) || Number(refund) <= 0 || Number(refund) >= paid)
		? `Nhập số tiền lớn hơn 0 và nhỏ hơn ${formatMoney(paid)}.`
		: undefined;
	const ready = reason.trim().length >= REASON_MIN && !refundProblem && (conclusion !== "PARTIALLY_UPHELD" || partial !== "");
	const open = item.status !== "RESOLVED";

	function resolve() {
		onUpdate({
			...item,
			status: "RESOLVED",
			informationDueAt: null,
			conclusion,
			resolutionReason: reason.trim(),
			refundAmountVnd: refund,
			isCommissionWaived: refund !== null && waived,
			resolvedAt: new Date().toISOString(),
		}, `Đã kết luận ${item.complaintCode}.`);
	}

	function requestInformation() {
		onUpdate({
			...item,
			status: "AWAITING_INFORMATION",
			informationDueAt: new Date(Date.now() + 7 * DAY_MS).toISOString(),
		}, `Đã yêu cầu bổ sung bằng chứng cho ${item.complaintCode}, hạn 7 ngày.`);
	}

	return (
		<DetailSheet
			open
			onClose={onClose}
			title={typeLabel(item.complaintType)}
			meta={<><EnumStatusBadge map={STATUS_MAP} value={item.status} /><span>{item.complaintCode}</span></>}
			footer={open ? (
				<>
					{item.status === "OPEN" ? <Button variant="outline" onClick={requestInformation}>Yêu cầu bổ sung</Button> : null}
					<Button disabled={!ready} onClick={resolve}>Kết luận</Button>
				</>
			) : undefined}
		>
			<div className={styles.quote}>
				<p className={styles.prose}>{item.description}</p>
				<p className={styles.note}>{item.raisedBy.displayName} gửi lúc {formatDate(item.createdAt)}</p>
			</div>
			<Section title="Liên quan">
				<Facts
					items={[
						["Đơn", subjectLabel(item)],
						["Đã thanh toán", formatMoney(paid)],
						["Film Lab", item.labName],
						["Email người gửi", item.raisedBy.email],
						item.informationDueAt ? ["Hạn bổ sung", (
							<span key="due" className={isOverdue(item) ? styles.dangerText : undefined}>{formatDate(item.informationDueAt)}{isOverdue(item) ? ", đã quá hạn" : ""}</span>
						)] : null,
					]}
				/>
			</Section>
			<Section title={`Bằng chứng (${item.evidence.length})`}>
				{item.evidence.length ? (
					<ul className={styles.list}>
						{item.evidence.map((file) => (
							<li key={file.id}><span>{file.fileName}<small>{file.uploadedBy}</small></span><small>{formatFileSize(file.sizeBytes)}</small></li>
						))}
					</ul>
				) : <p className={styles.note}>Người gửi chưa đính kèm tệp nào.</p>}
			</Section>
			{open ? (
				<Section title="Kết luận">
					<div className={styles.form}>
						<fieldset className={styles.choices}>
							<legend className="sr-only">Kết quả khiếu nại</legend>
							{CONCLUSIONS.map((option) => (
								<label key={option.value} className={styles.choice}>
									<input type="radio" name="conclusion" checked={conclusion === option.value} onChange={() => setConclusion(option.value)} />
									{option.label}
									<small>{option.hint}</small>
								</label>
							))}
						</fieldset>
						{conclusion === "PARTIALLY_UPHELD" ? (
							<FormField label="Số tiền hoàn (₫)" hint={`Khách đã trả ${formatMoney(paid)}.`} error={refundProblem}>
								<input className={styles.control} inputMode="numeric" value={partial} aria-invalid={refundProblem ? true : undefined} onChange={(event) => setPartial(event.target.value.trim())} />
							</FormField>
						) : null}
						{conclusion === "DISMISSED" ? null : (
							<label className={styles.check}>
								<input type="checkbox" checked={waived} onChange={(event) => setWaived(event.target.checked)} />
								Không thu hoa hồng của đơn này
							</label>
						)}
						<FormField label="Lý do" hint={`Gửi cho cả hai bên. Tối thiểu ${REASON_MIN} ký tự, hiện có ${reason.trim().length}.`}>
							<textarea className={styles.control} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} />
						</FormField>
					</div>
				</Section>
			) : (
				<Section title="Kết luận">
					<Facts
						items={[
							["Kết quả", CONCLUSIONS.find((option) => option.value === item.conclusion)?.label],
							["Số tiền hoàn", formatMoney(item.refundAmountVnd)],
							["Hoa hồng", item.isCommissionWaived ? "Không thu" : "Vẫn thu"],
							["Lý do", item.resolutionReason],
							["Kết luận lúc", formatDate(item.resolvedAt)],
						]}
					/>
				</Section>
			)}
		</DetailSheet>
	);
}

export function ComplaintsPage() {
	const [complaints, setComplaints] = useState(SAMPLE_COMPLAINTS);
	const [status, setStatus] = useState<ComplaintStatus | "">("");
	const [type, setType] = useState("");
	const [text, setText] = useState("");
	const [selectedId, setSelectedId] = useState<number | null>(null);
	const [notice, setNotice] = useState("");
	const selected = complaints.find((item) => item.id === selectedId);
	const keyword = text.trim().toLocaleLowerCase("vi");
	const rows = complaints.filter((item) =>
		(!status || item.status === status)
		&& (!type || item.complaintType === type)
		&& (!keyword || [item.complaintCode, item.subject.code, item.raisedBy.displayName, item.labName]
			.some((value) => value.toLocaleLowerCase("vi").includes(keyword))));
	const count = (value: ComplaintStatus) => complaints.filter((item) => item.status === value).length;
	const concluded = (value: ComplaintConclusion) => complaints.filter((item) => item.conclusion === value).length;
	const types = Object.entries(Object.groupBy(complaints, (item) => item.complaintType))
		.map(([key, items]) => ({ label: typeLabel(key), value: items?.length ?? 0 }))
		.sort((a, b) => b.value - a.value);
	const refunded = complaints.reduce((sum, item) => sum + (item.refundAmountVnd ?? 0), 0);

	return (
		<div className={styles.page}>
			<PageHeader title="Khiếu nại" description="Tranh chấp giữa khách, Film Lab và người bán. Mỗi kết luận cần lý do gửi cho cả hai bên." />
			<SampleNotice>Backend đã có bảng khiếu nại nhưng chưa có API, nên thao tác ở đây không được lưu lại.</SampleNotice>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<section className={styles.panel} aria-label="Danh sách khiếu nại">
				<StatusTabs
					label="Lọc theo trạng thái"
					value={status}
					onChange={(value) => setStatus(value as ComplaintStatus | "")}
					items={[
						{ value: "", label: "Tất cả", count: complaints.length },
						{ value: "OPEN", label: "Chờ xử lý", tone: "danger", count: count("OPEN") },
						{ value: "AWAITING_INFORMATION", label: "Chờ bổ sung", tone: "warning", count: count("AWAITING_INFORMATION") },
						{ value: "RESOLVED", label: "Đã kết luận", tone: "success", count: count("RESOLVED") },
					]}
				/>
				<div className={styles.toolbar}>
					<SearchField value={text} onChange={setText} placeholder="Mã, người gửi hoặc Film Lab" />
					<select className={styles.control} aria-label="Lọc theo loại" value={type} onChange={(event) => setType(event.target.value)}>
						<option value="">Mọi loại khiếu nại</option>
						{Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
					</select>
				</div>
				<DataTable
					label="Danh sách khiếu nại"
					rows={rows}
					rowKey={(item) => item.id}
					selectedKey={selectedId}
					onOpen={(item) => { setNotice(""); setSelectedId(item.id); }}
					empty={{ title: "Không có khiếu nại phù hợp", description: "Thử bỏ bớt điều kiện lọc." }}
					columns={[
						{ header: "Khiếu nại", cell: (item) => <>{typeLabel(item.complaintType)}<small>{item.complaintCode}</small></> },
						{ header: "Người gửi", cell: (item) => item.raisedBy.displayName },
						{ header: "Liên quan", cell: (item) => <>{item.labName}<small>{subjectLabel(item)}</small></> },
						{ header: "Đã trả", align: "end", cell: (item) => formatMoney(item.subject.paidVnd) },
						{ header: "Gửi lúc", className: styles.nowrap, cell: (item) => formatDate(item.createdAt) },
						{
							header: "Trạng thái",
							cell: (item) => (
								<>
									<EnumStatusBadge map={STATUS_MAP} value={item.status} />
									{isOverdue(item) ? <small className={styles.dangerText}>Quá hạn bổ sung</small> : null}
								</>
							),
						},
					]}
				/>
			</section>
			<div className={styles.grid}>
				<Panel title="Khiếu nại theo loại" className={styles.span7}>
					<div className={styles.panelBody}><BarList items={types} /></div>
				</Panel>
				<Panel title="Kết quả đã kết luận" description={`Đã hoàn cho khách ${formatMoney(refunded)}`} className={styles.span5}>
					<div className={styles.panelBody}>
						<PartsBar
							format={(value) => `${formatCount(value)} vụ`}
							items={[
								{ label: "Chấp nhận", value: concluded("FULLY_UPHELD") },
								{ label: "Chấp nhận một phần", value: concluded("PARTIALLY_UPHELD") },
								{ label: "Bác", value: concluded("DISMISSED") },
							]}
						/>
					</div>
				</Panel>
			</div>
			{selected ? (
				<ComplaintSheet
					key={selected.id}
					item={selected}
					onClose={() => setSelectedId(null)}
					onUpdate={(next, message) => {
						setComplaints((current) => current.map((item) => (item.id === next.id ? next : item)));
						setSelectedId(null);
						setNotice(`${message} Đây là dữ liệu mẫu nên chưa gửi cho ai.`);
					}}
				/>
			) : null}
		</div>
	);
}
