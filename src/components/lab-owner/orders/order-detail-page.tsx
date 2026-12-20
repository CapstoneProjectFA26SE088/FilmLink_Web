"use client";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { FilePicker } from "@/components/shared/feedback/file-picker";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineMessage, type InlineMessageTone } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { handoverMethodLabel, handoverPointLabel, serviceTierLabel, stageLabel } from "@/components/shared/status/labels";
import { MediaThumbnailGallery } from "@/components/shared/media/media-thumbnail-gallery";
import { OrderStatusBadge, RollStatusBadge } from "@/components/shared/status/status-badge";
import { fetchMachineIncidents, formatDate, formatMoney, labOwnerApi, LabOwnerApiError, safeHttpUrl, type Machine, type OrderDetail, type ProcessingStage, type ScheduleChange, type ScheduleProposal } from "@/lib/lab-owner-api";
import { rollTotalPrice } from "@/lib/format";
import {
	PROFILE_SOURCE_LABELS,
	formatPrintProfileSummary,
	formatScanProfileSummary,
} from "@/lib/scan-print-profile";
import { scheduleConfirmationBody } from "./schedule-confirmation";
import { OrderProgressPanel } from "./order-progress-panel";
import { RejectOrderDialog } from "./reject-order-dialog";
import { ScheduleProposalPanel } from "./schedule-proposal-panel";
import { useCatalogNames } from "./use-catalog-names";
import styles from "../lab-owner-pages.module.css";
import { RollDamageForm } from "./roll-damage-form";
import { scheduleChangesForOrder } from "./order-schedule-changes";
import { mergeScheduleChanges, scheduleChangeStatusLabel } from "@/lib/schedule-change";

const stageOrder: ProcessingStage[] = ["RECEIVED", "DEVELOPING", "WASHING", "DRYING", "SCANNING", "QC"];
const filmName = (roll: OrderDetail["rolls"][number]) => roll.filmStockNameText || `Dòng phim (mã #${roll.filmStockId ?? "—"})`;
type Message = { tone: InlineMessageTone; text: string };
type LoadFailure = { text: string; notFound: boolean };
type AddedRollDraft = { key: number; sameAsRollId: string; filmStockNameText: string };
const MAX_ADDED_ROLLS = 5;
/** Tạm ẩn: nhận thêm cuộn so với số khai báo làm phát sinh khoản thu thêm (ORDER_TOP_UP). Bật lại khi luồng thu thêm sẵn sàng. */
const ALLOW_ADDED_ROLLS = false;

export function OrderDetailPage({ orderId }: { orderId: string }) {
	const router = useRouter();
	const lock = useRef(false);
	const hasOrder = useRef(false);
	const { processName, formatName } = useCatalogNames();
	const [order, setOrder] = useState<OrderDetail | null>(null);
	const [loadFailure, setLoadFailure] = useState<LoadFailure | null>(null);
	const [loadingProposal, setLoadingProposal] = useState(false);
	const proposalRequest = useRef(0);
	const [proposal, setProposal] = useState<ScheduleProposal | null>(null);
	const [incidentScheduleChanges, setIncidentScheduleChanges] = useState<ScheduleChange[]>([]);
	const [scheduleChangesError, setScheduleChangesError] = useState("");
	const [scheduleChangesLoading, setScheduleChangesLoading] = useState(false);
	const [message, setMessage] = useState<Message | null>(null);
	const [busy, setBusy] = useState(false);
	const [receipt, setReceipt] = useState<Record<number, boolean>>({});
	const [addedRolls, setAddedRolls] = useState<AddedRollDraft[]>([]);
	const nextAddedKey = useRef(1);
	const [zeroRollConfirmOpen, setZeroRollConfirmOpen] = useState(false);
	const [receiptNote, setReceiptNote] = useState("");
	const [receiptPhotos, setReceiptPhotos] = useState<File[]>([]);
	const [laterDate, setLaterDate] = useState("");
	const [stageNote, setStageNote] = useState("");
	const [rejectOpen, setRejectOpen] = useState(false);

	const fail = (text: string) => setMessage({ tone: "error", text });

	const loadScheduleChanges = useCallback(async () => {
		setScheduleChangesLoading(true);
		setScheduleChangesError("");
		try {
			const machines = await labOwnerApi<Machine[]>("film-labs/me/machines");
			const incidentLists = await Promise.all(machines.map((machine) => fetchMachineIncidents(machine.id)));
			setIncidentScheduleChanges(scheduleChangesForOrder(incidentLists.flat(), orderId));
		} catch (cause) {
			setScheduleChangesError(cause instanceof Error ? cause.message : "Không tải được lịch đổi do sự cố.");
		} finally {
			setScheduleChangesLoading(false);
		}
	}, [orderId]);

	const loadProposal = useCallback(async () => {
		const request = ++proposalRequest.current;
		setLoadingProposal(true);
		setProposal(null);
		setLaterDate("");
		try {
			const next = await labOwnerApi<ScheduleProposal>(`lab/orders/${orderId}/schedule-proposal`);
			if (request === proposalRequest.current) setProposal(next);
		} catch (cause) {
			if (request === proposalRequest.current) setMessage({ tone: "error", text: cause instanceof Error ? cause.message : "Không tải được đề xuất lịch máy." });
		} finally {
			if (request === proposalRequest.current) setLoadingProposal(false);
		}
	}, [orderId]);

	const load = useCallback(async () => {
		try {
			const next = await labOwnerApi<OrderDetail>(`lab/orders/${orderId}`);
			setOrder(next);
			// Newer backends return scheduleChanges on the order; only older ones need the per-machine incident lookup.
			if (next.scheduleChanges === undefined) void loadScheduleChanges();
			else { setIncidentScheduleChanges([]); setScheduleChangesError(""); setScheduleChangesLoading(false); }
			hasOrder.current = true;
			setLoadFailure(null);
			if (next.status === "AWAITING_FILM") {
				setReceipt({});
				setAddedRolls([]);
			}
			if (next.status === "AWAITING_MACHINE_ASSIGNMENT") await loadProposal();
			else setProposal(null);
		} catch (cause) {
			const text = cause instanceof Error ? cause.message : "Không tải được đơn.";
			if (hasOrder.current) setMessage({ tone: "error", text });
			else setLoadFailure({ text, notFound: cause instanceof LabOwnerApiError && cause.status === 404 });
		}
	}, [orderId, loadProposal, loadScheduleChanges]);
	useEffect(() => {
		let active = true;
		Promise.resolve().then(() => {
			if (active) void load();
		});
		return () => { active = false; };
	}, [load]);

	function retryLoad() {
		setLoadFailure(null);
		void load();
	}

	async function mutate(path: string, init: RequestInit, success: string) {
		if (lock.current) return false;
		lock.current = true; setBusy(true); setMessage(null);
		let ok = false;
		try {
			await labOwnerApi(path, init); ok = true; setMessage({ tone: "success", text: success }); await load();
		}
		catch (cause) {
			if (!ok) {
				const machineBlocked = cause instanceof LabOwnerApiError && cause.details?.errorCode === "ORDER_MACHINE_UNAVAILABLE";
				fail(machineBlocked
					? `${cause.message} Vào mục Máy để kiểm tra hoặc giải quyết sự cố rồi thử lại.`
					: cause instanceof Error ? cause.message : "Không thể cập nhật đơn.");
			}
			if (cause instanceof LabOwnerApiError && cause.status === 409) await load();
		}
		finally { lock.current = false; setBusy(false); }
		return ok;
	}

	function pickReceiptPhotos(event: ChangeEvent<HTMLInputElement>) {
		const selected = [...(event.target.files ?? [])];
		if (selected.length < 1 || selected.length > 10 || selected.some((file) => !["image/jpeg", "image/png"].includes(file.type) || file.size > 10 * 1024 * 1024)) {
			setReceiptPhotos([]); event.target.value = ""; fail("Chọn 1–10 ảnh JPG/PNG, tối đa 10 MB mỗi ảnh."); return;
		}
		setReceiptPhotos(selected); setMessage(null);
	}
	function addExtraRoll() {
		if (!order?.rolls.length || addedRolls.length >= MAX_ADDED_ROLLS) return;
		const fallbackRoll = order.rolls[0];
		setAddedRolls((current) => [
			...current,
			{
				key: nextAddedKey.current++,
				sameAsRollId: String(fallbackRoll.id),
				filmStockNameText: "",
			},
		]);
	}

	async function submitReceipt(confirmedZeroRolls = false) {
		if (!order || order.rolls.some((roll) => receipt[roll.id] === undefined) || receiptPhotos.length < 1) {
			fail("Chọn kết quả rõ ràng cho mỗi cuộn và tải lên 1–10 ảnh bằng chứng.");
			return;
		}
		if (addedRolls.some((entry) => !entry.sameAsRollId)) {
			fail("Vui lòng chọn cuộn mẫu cho mỗi cuộn phát sinh.");
			return;
		}
		const receivedDeclared = order.rolls.filter((roll) => receipt[roll.id]).length;
		const totalReceived = receivedDeclared + addedRolls.length;
		if (totalReceived === 0 && !confirmedZeroRolls) {
			setZeroRollConfirmOpen(true);
			return;
		}
		setZeroRollConfirmOpen(false);
		const body = new FormData();
		body.append(
			"data",
			new Blob(
				[
					JSON.stringify({
						rolls: order.rolls.map((roll) => ({ filmRollId: roll.id, received: receipt[roll.id] })),
						note: receiptNote || null,
						...(addedRolls.length
							? {
									addedRolls: addedRolls.map((entry) => ({
										sameAsRollId: Number(entry.sameAsRollId),
										filmStockNameText: entry.filmStockNameText.trim() || null,
									})),
								}
							: {}),
					}),
				],
				{ type: "application/json" },
			),
			"data.json",
		);
		receiptPhotos.forEach((file) => body.append("photos", file));
		await mutate(
			`lab/orders/${order.id}/receipt`,
			{ method: "POST", body },
			totalReceived === 0 ? "Đã xác nhận không nhận được phim; đơn đã được hủy và hoàn tiền." : "Đã xác nhận nhận phim.",
		);
	}
	async function confirmSchedule() {
		if (!proposal?.feasible) return;
		const body = scheduleConfirmationBody(proposal.promisedReturnAt, laterDate);
		if (!body) {
			fail("Ngày chọn phải hợp lệ và bằng hoặc muộn hơn đề xuất.");
			return;
		}
		await mutate(`lab/orders/${orderId}/schedule-confirmation`, { method: "POST", body: JSON.stringify(body) }, "Đã xác nhận lịch máy.");
	}
	async function rejectOrder(reason: string) {
		if (!order) return;
		const ok = await mutate(`lab/orders/${order.id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }, "Đã từ chối nhận đơn.");
		if (ok) setRejectOpen(false);
	}

	if (!order) {
		return <div className={styles.page}>
			<header className={styles.heading}><div><p className={styles.eyebrow}>Chi tiết đơn</p><h1>Đơn hàng</h1></div><Link className={buttonVariants({ variant: "outline" })} href="/lab-owner/orders">Về hàng đợi</Link></header>
			{loadFailure
				? <StatePanel variant="error" title={loadFailure.notFound ? "Không tìm thấy đơn" : "Không tải được đơn"} description={loadFailure.notFound ? "Đơn không tồn tại hoặc không thuộc lab của bạn." : loadFailure.text} onRetry={retryLoad} />
				: <StatePanel variant="loading" rows={4} label="Đang tải chi tiết đơn…" />}
		</div>;
	}
	// Khớp backend (LabServiceOrderServiceImpl.currentStage): đơn IN_PROCESSING chưa có bản ghi công đoạn được coi là đang ở RECEIVED.
	const latestStage = order.stages.at(-1)?.stage ?? (order.status === "IN_PROCESSING" ? "RECEIVED" : undefined);
	const stageIndex = latestStage ? stageOrder.indexOf(latestStage) : -1;
	const nextStage = stageIndex >= 0 && stageIndex < stageOrder.length - 1 ? stageOrder[stageIndex + 1] : undefined;
	const rejectError = rejectOpen && message?.tone === "error" ? message.text : undefined;
	const scheduleChanges = mergeScheduleChanges(order.scheduleChanges, incidentScheduleChanges);
	const responseLabel = (change: ScheduleChange) => scheduleChangeStatusLabel(change, "lab");
	return <div className={styles.page}>
		<header className={styles.heading}>
			<div>
				<p className={styles.eyebrow}>Chi tiết đơn</p>
				<div className={styles.titleRow}><h1>Đơn {order.orderCode}</h1><OrderStatusBadge value={order.status} /></div>
				<p>{order.rolls.length} cuộn · Gói {serviceTierLabel(order.serviceTier).toLowerCase()}</p>
			</div>
			<Button variant="outline" onClick={() => router.push("/lab-owner/orders")}>Về hàng đợi</Button>
		</header>
		{message && !rejectError && <InlineMessage tone={message.tone}>{message.text}</InlineMessage>}
		{(order.status === "AWAITING_TOP_UP" || (order.outstandingVnd ?? 0) > 0) && (
			<InlineMessage tone="warning">
				Đơn có khoản chênh lệch {formatMoney(order.outstandingVnd)} phát sinh sau kiểm đếm; đang chờ khách hàng thanh toán bổ sung trước khi xếp máy / bàn giao.
			</InlineMessage>
		)}
		<section className={styles.stats} aria-label="Tóm tắt đơn"><div className={styles.stat}><span>Tổng tiền</span><strong>{formatMoney(order.finalTotalVnd ?? order.estimatedTotalVnd)}</strong></div><div className={styles.stat}><span>Ngày hẹn trả</span><strong>{formatDate(order.promisedReturnAt ?? order.expectedReturnAt)}</strong></div><div className={styles.stat}><span>Gói dịch vụ</span><strong>{serviceTierLabel(order.serviceTier)}</strong></div><div className={styles.stat}><span>Số cuộn</span><strong>{order.rolls.length}</strong></div></section>
		<section className={styles.details}><div className={styles.stack}>
			<article className={styles.panel}><div className={styles.panelHeader}><div><h2>Thao tác hiện tại</h2><p>Chỉ hiển thị thao tác phù hợp với trạng thái đơn.</p></div></div><div className={styles.detailBody}>
				<div className={styles.detailLine}><span>Phương thức nhận phim</span><strong>{handoverMethodLabel(order.filmHandoverMethod)}</strong></div>
				{order.status === "AWAITING_LAB_CONFIRMATION" && <div className={styles.tableActions}>
					<Button disabled={busy} onClick={() => mutate(`lab/orders/${order.id}/accept`, { method: "POST", body: "{}" }, "Đã nhận đơn.")}>Nhận đơn</Button>
					<Button type="button" variant="outline" disabled={busy} onClick={() => { setMessage(null); setRejectOpen(true); }}>Từ chối nhận đơn</Button>
				</div>}
				{order.status === "AWAITING_FILM" && <>
					{order.rolls.map((roll) => (
						<label className={styles.detailLine} key={roll.id}>
							<span>Cuộn {roll.rollSequence} · {filmName(roll)}</span>
							<select
								className={styles.select}
								value={receipt[roll.id] === undefined ? "" : String(receipt[roll.id])}
								onChange={(event) => setReceipt((current) => ({ ...current, [roll.id]: event.target.value === "true" }))}
							>
								<option value="" disabled>Chọn kết quả…</option>
								<option value="true">Đã nhận</option>
								<option value="false">Không nhận được</option>
							</select>
						</label>
					))}
					{ALLOW_ADDED_ROLLS ? (<div className="mt-2 flex flex-col gap-2 rounded-lg border border-border bg-surface-muted p-3">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div>
								<strong className="text-sm font-semibold">Cuộn nhận thêm thực tế ({addedRolls.length}/{MAX_ADDED_ROLLS})</strong>
								<p className="text-xs text-muted-foreground">Dùng khi khách gửi dư so với số cuộn đã khai báo.</p>
							</div>
							<Button type="button" size="sm" variant="outline" disabled={busy || addedRolls.length >= MAX_ADDED_ROLLS} onClick={addExtraRoll}>
								+ Thêm cuộn phát sinh
							</Button>
						</div>
						{addedRolls.map((entry, idx) => (
							<div className="grid gap-2 rounded-md border border-border bg-background p-2 sm:grid-cols-[1fr_1fr_auto]" key={entry.key}>
								<label className={styles.fieldLabel}>
									Mẫu cuộn #{idx + 1}
									<select
										className={styles.select}
										value={entry.sameAsRollId}
										onChange={(event) => setAddedRolls((cur) => cur.map((item) => item.key === entry.key ? { ...item, sameAsRollId: event.target.value } : item))}
									>
										{order.rolls.map((roll) => (
											<option key={roll.id} value={String(roll.id)}>
												Cuộn {roll.rollSequence} · {filmName(roll)}
											</option>
										))}
									</select>
								</label>
								<label className={styles.fieldLabel}>
									Tên dòng phim (tùy chọn)
									<input
										className={styles.field}
										maxLength={100}
										placeholder="Để trống để dùng tên cuộn mẫu"
										value={entry.filmStockNameText}
										onChange={(event) => setAddedRolls((cur) => cur.map((item) => item.key === entry.key ? { ...item, filmStockNameText: event.target.value } : item))}
									/>
								</label>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									onClick={() => setAddedRolls((cur) => cur.filter((item) => item.key !== entry.key))}
								>
									Xóa
								</Button>
							</div>
						))}
					</div>) : null}
					<label className={styles.fieldLabel}>Ghi chú<textarea className={styles.field} maxLength={500} value={receiptNote} onChange={(event) => setReceiptNote(event.target.value)} /></label>
					<label className={styles.fieldLabel}>Ảnh bằng chứng (1–10 ảnh JPG/PNG)<FilePicker multiple accept="image/jpeg,image/png" onChange={pickReceiptPhotos} /></label>
					<Button disabled={busy} onClick={() => void submitReceipt(false)}>Xác nhận nhận phim</Button>
					<AlertDialog open={zeroRollConfirmOpen} onOpenChange={(open) => !busy && setZeroRollConfirmOpen(open)}>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>Không nhận được cuộn phim nào?</AlertDialogTitle>
								<AlertDialogDescription>
									Tất cả cuộn đều đánh dấu “Không nhận được” và không có cuộn phát sinh. Đơn {order.orderCode} sẽ tự động chuyển sang Đã hủy và hoàn 100% số tiền khách đã thanh toán.
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel disabled={busy}>Kiểm tra lại</AlertDialogCancel>
								<AlertDialogAction variant="destructive" disabled={busy} onClick={() => void submitReceipt(true)}>
									Xác nhận hủy đơn &amp; hoàn 100%
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</>}
				{order.status === "AWAITING_MACHINE_ASSIGNMENT" && !proposal && (
					loadingProposal
						? <StatePanel variant="loading" rows={2} label="Đang tính lịch máy…" />
						: <div className={styles.notice}><Button variant="outline" onClick={() => { setMessage(null); void loadProposal(); }}>Tải lại đề xuất lịch máy</Button></div>
				)}
				{order.status === "AWAITING_MACHINE_ASSIGNMENT" && proposal && <ScheduleProposalPanel proposal={proposal} busy={busy} laterDate={laterDate} onLaterDateChange={setLaterDate} onConfirm={confirmSchedule} processName={processName} formatName={formatName} />}
				{order.status === "IN_PROCESSING" && <>
					<InlineMessage tone="info">{nextStage ? `Công đoạn tiếp theo: ${stageLabel(nextStage)}` : latestStage === "QC" ? "Đã tới bước kiểm tra chất lượng; có thể mở trang scan để giao scan." : "Chưa có công đoạn nào được ghi nhận."}</InlineMessage>
					{nextStage && <><label className={styles.fieldLabel}>Ghi chú công đoạn (tùy chọn)<textarea className={styles.field} maxLength={300} value={stageNote} onChange={(event) => setStageNote(event.target.value)} /></label><Button disabled={busy} onClick={() => mutate(`lab/orders/${order.id}/stages`, { method: "POST", body: JSON.stringify({ stage: nextStage, note: stageNote || null }) }, `Đã ghi công đoạn ${stageLabel(nextStage)}.`)}>Ghi công đoạn: {stageLabel(nextStage)}</Button></>}
					<Button variant="outline" onClick={() => router.push(`/lab-owner/orders/${order.id}/scan`)}>Mở trang scan và bàn giao</Button>
				</>}
				{order.status === "READY_FOR_HANDOVER" && <Button onClick={() => router.push(`/lab-owner/orders/${order.id}/scan`)}>Trả phim hoặc giữ âm bản</Button>}
				{!["AWAITING_LAB_CONFIRMATION", "AWAITING_FILM", "AWAITING_MACHINE_ASSIGNMENT", "IN_PROCESSING", "READY_FOR_HANDOVER"].includes(order.status) && <InlineMessage tone="info">Đơn này không cần thao tác thêm từ lab ở trạng thái hiện tại.</InlineMessage>}
			</div></article>
			<article className={styles.panel}><div className={styles.panelHeader}><h2>Cuộn phim và giá chốt</h2></div><div className={styles.tableWrap}><table className={styles.table}><caption className="sr-only">Danh sách cuộn phim của đơn</caption><thead><tr><th scope="col">Cuộn</th><th scope="col">Dòng phim</th><th scope="col">Quy trình · Khổ phim</th><th scope="col">Trạng thái</th><th scope="col">Giá</th></tr></thead><tbody>{order.rolls.map((roll) => <tr key={roll.id}><td>Cuộn {roll.rollSequence}</td><td>{filmName(roll)}{roll.scanProfile ? <small>{roll.scanProfileSource ? PROFILE_SOURCE_LABELS[roll.scanProfileSource] : "Scan"}: {formatScanProfileSummary(roll.scanProfile)}</small> : null}</td><td>{processName(roll.filmProcessId)} · {formatName(roll.filmFormatId)}</td><td><RollStatusBadge value={roll.status} /></td><td>{formatMoney(rollTotalPrice(roll))}</td></tr>)}</tbody></table></div></article>
			{order.printLines?.length ? <article className={styles.panel}><div className={styles.panelHeader}><div><h2>Dòng in ảnh</h2><p>Tổng tiền in tính phí: {formatMoney(order.printSubtotalVnd ?? 0)}</p></div></div><div className={styles.tableWrap}><table className={styles.table}><caption className="sr-only">Danh sách dòng in ảnh của đơn</caption><thead><tr><th scope="col">Khổ ảnh</th><th scope="col">Áp dụng</th><th scope="col">Số lượng</th><th scope="col">Đơn giá</th><th scope="col">Thành tiền</th></tr></thead><tbody>{order.printLines.map((line) => <tr key={line.id}><td>{line.code ?? `#${line.printSizeId}`} · {line.displayName ?? "Khổ ảnh in"}{line.widthMm != null && line.heightMm != null ? ` (${line.widthMm}×${line.heightMm} mm)` : ""}{line.printProfile ? <small>{line.printProfileSource ? PROFILE_SOURCE_LABELS[line.printProfileSource] : "In"}: {formatPrintProfileSummary(line.printProfile)}</small> : null}</td><td>{line.rollSequence ? `Cuộn ${line.rollSequence}` : "Cả đơn"}</td><td>{line.quantity}</td><td>{formatMoney(line.unitPriceVnd)}</td><td><span className={line.billable ? "" : "line-through text-muted-foreground"}>{formatMoney(line.amountVnd)}</span>{!line.billable ? <small>Không tính phí</small> : null}</td></tr>)}</tbody></table></div></article> : null}
			{order.status === "IN_PROCESSING" && <RollDamageForm
				key={order.rolls.filter((roll) => roll.status === "RECEIVED").map((roll) => roll.id).join(",")}
				rolls={order.rolls}
				busy={busy}
				onSubmit={async (rollId, body) => { await mutate(`lab/orders/${order.id}/rolls/${rollId}/damage`, { method: "POST", body }, "Đã ghi nhận cuộn hỏng và cập nhật tổng đơn."); }}
			/>}
		</div><aside className={styles.stack}>
			<article className={styles.panel}><div className={styles.panelHeader}><h2>Khách hàng</h2></div><div className={styles.detailBody}><div className={styles.detailLine}><span>Họ tên</span><strong>{order.photographer?.fullName ?? "—"}</strong></div><div className={styles.detailLine}><span>Điện thoại</span><strong>{order.customerPhone ?? order.photographer?.phoneNumber ?? "—"}</strong></div><div className={styles.detailLine}><span>Yêu cầu đặc biệt</span><strong>{order.specialRequest ?? "—"}</strong></div></div></article>
			<article className={styles.panel}>
				<div className={styles.panelHeader}><div><h2>Lịch đổi do sự cố máy</h2><p>Các phiếu liên quan đến đơn này, gồm cả những phiếu đã đóng.</p></div></div>
				{scheduleChangesLoading && <div className={styles.detailBody}><StatePanel variant="loading" rows={2} label="Đang tải lịch đổi…" /></div>}
				{scheduleChangesError && <div className={styles.detailBody}><StatePanel variant="error" title="Không tải được lịch đổi" description={scheduleChangesError} onRetry={() => void loadScheduleChanges()} /></div>}
				{!scheduleChangesLoading && scheduleChanges.length > 0 && <div className={styles.tableWrap}><table className={styles.table}><caption className="sr-only">Lịch thay đổi ngày hẹn trả của đơn</caption><thead><tr><th scope="col">Phiếu</th><th scope="col">Ngày hẹn cũ → mới</th><th scope="col">Hạn phản hồi</th><th scope="col">Trạng thái</th><th scope="col">Khách phản hồi</th></tr></thead><tbody>{scheduleChanges.map((change) => <tr key={change.id}><td>#{change.id}</td><td>{formatDate(change.oldPromisedAt)} → {formatDate(change.newPromisedAt)}</td><td>{change.requiresResponse ? formatDate(change.responseDueAt) : "—"}</td><td>{responseLabel(change)}</td><td>{change.respondedAt ? <>{formatDate(change.respondedAt)}{change.customerNote ? <><br /><small>{change.customerNote}</small></> : null}</> : "—"}</td></tr>)}</tbody></table></div>}
				{!scheduleChangesLoading && !scheduleChangesError && scheduleChanges.length === 0 && <p className={styles.empty}>Chưa có phiếu đổi lịch liên quan.</p>}
			</article>
			<OrderProgressPanel orderId={order.id} refreshKey={`${order.status}-${order.stages.length}-${order.handovers.length}`} />
			<article className={styles.panel}><div className={styles.panelHeader}><h2>Tiến trình xử lý</h2></div><ol className={styles.timeline}>{order.stages.length ? order.stages.map((item, index) => <li className={`${styles.timelineStep} ${styles.timelineStepActive}`} key={item.id ?? index}><span className={styles.timelineDot} aria-hidden="true" />{stageLabel(item.stage)}<small>{formatDate(item.recordedAt ?? item.createdAt)}</small></li>) : <li className={styles.empty}>Chưa có công đoạn nào được ghi nhận.</li>}</ol></article>
			<article className={styles.panel}><div className={styles.panelHeader}><h2>Lịch sử bàn giao</h2></div><div className={styles.detailBody}>{order.handovers.length ? order.handovers.map((handover) => <div className={styles.notice} key={handover.id}><div><strong>{handoverPointLabel(handover.handoverPoint)}</strong><br /><span>{handover.rollCount} cuộn · {formatDate(handover.occurredAt)} · {handover.performedByName}</span>{handover.note && <><br /><span>{handover.note}</span></>}{handover.photos.length > 0 && <MediaThumbnailGallery items={handover.photos.map((photo) => ({ key: photo.id, src: safeHttpUrl(photo.url), alt: `Ảnh bàn giao ${photo.displayOrder}`, title: `Ảnh bàn giao ${photo.displayOrder}` }))} />}</div></div>) : <p className={styles.empty}>Chưa có bàn giao.</p>}</div></article>
		</aside></section>
		<RejectOrderDialog open={rejectOpen} onOpenChange={setRejectOpen} busy={busy} orderCode={order.orderCode} serverError={rejectError} onSubmit={(reason) => void rejectOrder(reason)} />
	</div>;
}
