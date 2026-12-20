"use client";

import { useState } from "react";
import { cn } from "cn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
	AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
	AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { adminApi } from "@/lib/admin-api";
import { DataTable, FormField, PageHeader, SearchField, Segmented, type Column } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminQuery } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type CatalogType = "film-processes" | "film-formats" | "service-types" | "film-stocks";
type CatalogRecord = {
	id: number;
	code?: string;
	displayName?: string;
	description?: string | null;
	stockName?: string;
	manufacturer?: string;
	iso?: number;
	defaultFilmProcessId?: number;
	defaultFilmProcessName?: string;
	status: "ACTIVE" | "DISCONTINUED";
};

const CATALOGS: { id: CatalogType; title: string; singular: string; description: string }[] = [
	{ id: "film-processes", title: "Quy trình tráng", singular: "quy trình", description: "Hóa chất và cách tráng lab có thể khai báo." },
	{ id: "film-formats", title: "Khổ phim", singular: "khổ phim", description: "Các khổ phim khách chọn khi đặt đơn." },
	{ id: "service-types", title: "Loại dịch vụ", singular: "loại dịch vụ", description: "Nhóm dịch vụ lab dùng để tạo gói." },
	{ id: "film-stocks", title: "Dòng phim", singular: "dòng phim", description: "Tên phim, hãng, ISO và quy trình tráng mặc định." },
];
const STATUS_OPTIONS = [
	{ value: "", label: "Tất cả" },
	{ value: "ACTIVE", label: "Đang dùng" },
	{ value: "DISCONTINUED", label: "Đã ngừng" },
];

const nameOf = (item: CatalogRecord) => item.stockName ?? item.displayName ?? item.code ?? `#${item.id}`;
const capitalize = (value: string) => value[0].toLocaleUpperCase("vi") + value.slice(1);

function CatalogDialog({ type, singular, record, processes, onClose, onSaved }: {
	type: CatalogType;
	singular: string;
	record: CatalogRecord | null;
	processes: CatalogRecord[];
	onClose: () => void;
	onSaved: (message: string) => void;
}) {
	const queryClient = useQueryClient();
	const isStock = type === "film-stocks";
	const [form, setForm] = useState({
		code: record?.code ?? "",
		displayName: record?.displayName ?? "",
		description: record?.description ?? "",
		stockName: record?.stockName ?? "",
		manufacturer: record?.manufacturer ?? "",
		iso: String(record?.iso ?? 200),
		processId: String(record?.defaultFilmProcessId ?? processes.find((item) => item.status === "ACTIVE")?.id ?? ""),
	});
	const save = useMutation({
		mutationFn: () => {
			const shared = { displayName: form.displayName.trim(), description: form.description.trim() || null };
			const body = isStock
				? { stockName: form.stockName.trim(), manufacturer: form.manufacturer.trim(), iso: Number(form.iso), defaultFilmProcessId: Number(form.processId) }
				: record ? shared : { code: form.code.trim().toUpperCase(), ...shared };
			return adminApi(`${type}${record ? `/${record.id}` : ""}`, { method: record ? "PUT" : "POST", body: JSON.stringify(body) });
		},
		onSuccess: async () => {
			onSaved(record ? `Đã lưu ${nameOf(record)}.` : `Đã thêm ${isStock ? form.stockName : form.displayName}.`);
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

	return (
		<Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
			<DialogContent className="sm:max-w-lg">
				<form className={styles.form} onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
					<DialogHeader>
						<DialogTitle className="text-lg">{record ? `Sửa ${nameOf(record)}` : `Thêm ${singular}`}</DialogTitle>
						<DialogDescription>{record ? "Thay đổi áp dụng ngay cho mọi Film Lab." : "Film Lab chọn được mục này ngay sau khi lưu."}</DialogDescription>
					</DialogHeader>
					{isStock ? (
						<>
							<FormField label="Tên dòng phim"><input className={styles.control} required maxLength={100} value={form.stockName} onChange={set("stockName")} /></FormField>
							<div className={styles.formGrid}>
								<FormField label="Hãng"><input className={styles.control} required maxLength={100} value={form.manufacturer} onChange={set("manufacturer")} /></FormField>
								<FormField label="ISO"><input className={styles.control} type="number" required min={1} max={32000} value={form.iso} onChange={set("iso")} /></FormField>
							</div>
							<FormField label="Quy trình tráng mặc định">
								<select className={styles.control} required value={form.processId} onChange={set("processId")}>
									<option value="">Chọn quy trình</option>
									{processes.filter((item) => item.status === "ACTIVE" || item.id === record?.defaultFilmProcessId).map((item) => (
										<option key={item.id} value={item.id}>{item.displayName}{item.status === "DISCONTINUED" ? " (đã ngừng)" : ""}</option>
									))}
								</select>
							</FormField>
						</>
					) : (
						<>
							{record ? null : (
								<FormField label="Mã" hint="Chữ hoa, số và gạch dưới. Không đổi được sau khi tạo.">
									<input
										className={styles.control}
										required
										maxLength={20}
										pattern="[A-Z][A-Z0-9_]*"
										placeholder="Ví dụ: PROCESS_C41"
										value={form.code}
										onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
									/>
								</FormField>
							)}
							<FormField label="Tên hiển thị"><input className={styles.control} required maxLength={100} value={form.displayName} onChange={set("displayName")} /></FormField>
							<FormField label="Mô tả"><textarea className={styles.control} maxLength={500} value={form.description} onChange={set("description")} /></FormField>
						</>
					)}
					{save.isError ? <InlineMessage tone="error">{errorMessage(save.error)}</InlineMessage> : null}
					<DialogFooter>
						<Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Hủy</Button>
						<Button type="submit" disabled={save.isPending}>{save.isPending ? "Đang lưu…" : record ? "Lưu thay đổi" : `Thêm ${singular}`}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function CatalogPage() {
	const queryClient = useQueryClient();
	const [type, setType] = useState<CatalogType>("film-processes");
	const [text, setText] = useState("");
	const [status, setStatus] = useState("");
	const [editing, setEditing] = useState<CatalogRecord | "new" | null>(null);
	const [deleting, setDeleting] = useState<CatalogRecord | null>(null);
	const [notice, setNotice] = useState("");
	const catalogs = {
		"film-processes": useAdminQuery<CatalogRecord[]>("film-processes/all"),
		"film-formats": useAdminQuery<CatalogRecord[]>("film-formats/all"),
		"service-types": useAdminQuery<CatalogRecord[]>("service-types/all"),
		"film-stocks": useAdminQuery<CatalogRecord[]>("film-stocks/all"),
	};
	const active = CATALOGS.find((item) => item.id === type) ?? CATALOGS[0];
	const query = catalogs[type];
	const keyword = text.trim().toLocaleLowerCase("vi");
	const rows = query.data?.filter((item) =>
		(!status || item.status === status)
		&& (!keyword || [item.code, item.displayName, item.stockName, item.manufacturer, item.defaultFilmProcessName]
			.some((value) => value?.toLocaleLowerCase("vi").includes(keyword))));

	const change = useMutation({
		mutationFn: async ({ item, action }: { item: CatalogRecord; action: "toggle" | "delete" }) => {
			if (action === "delete") await adminApi<void>(`${type}/${item.id}`, { method: "DELETE" });
			else await adminApi(`${type}/${item.id}/status`, { method: "PATCH", body: "{}" });
		},
		// Công tắc đã tự cho thấy kết quả; chỉ việc xóa mới cần báo vì dòng đó biến mất.
		onSuccess: async (_, { item, action }) => {
			if (action === "delete") {
				setDeleting(null);
				setNotice(`Đã xóa ${nameOf(item)}.`);
			}
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const toggling = change.variables?.action === "toggle" ? change.variables.item.id : null;
	const deleteError = change.isError && change.variables.action === "delete" ? change.error : null;

	function closeDelete() {
		setDeleting(null);
		change.reset();
	}

	function openType(next: CatalogType) {
		setType(next);
		setText("");
		setStatus("");
		setNotice("");
		change.reset();
	}

	const details: Column<CatalogRecord>[] = type === "film-stocks"
		? [
			{ header: "Dòng phim", className: styles.colName, cell: (item) => <><strong className="font-semibold">{item.stockName}</strong><small className={styles.onlySmall}>{item.manufacturer}, ISO {item.iso}</small></> },
			{ header: "Hãng", className: cn(styles.hideSmall, styles.nowrap), cell: (item) => item.manufacturer },
			{ header: "ISO", align: "end", className: styles.hideSmall, cell: (item) => item.iso },
			{ header: "Quy trình", className: cn(styles.hideSmall, styles.colFill), cell: (item) => item.defaultFilmProcessName ?? "—" },
		]
		: [
			{ header: "Tên hiển thị", className: styles.colName, cell: (item) => <><strong className="font-semibold">{item.displayName}</strong><small className={styles.onlySmall}>{item.code}</small></> },
			{ header: "Mã", className: cn(styles.hideSmall, styles.colCode), cell: (item) => item.code },
			{ header: "Mô tả", className: cn(styles.hideSmall, styles.colFill), cell: (item) => <span className={styles.clip}>{item.description || "—"}</span> },
		];

	return (
		<div className={styles.page}>
			<PageHeader
				title="Danh mục kỹ thuật"
				description="Các lựa chọn dùng chung cho mọi Film Lab và mọi đơn đặt."
				actions={<Button onClick={() => { setNotice(""); setEditing("new"); }}><Plus aria-hidden="true" /> Thêm {active.singular}</Button>}
			/>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<div className={cn(styles.split, styles.catalogSplit)}>
				<div className={styles.catalogTypes} role="group" aria-label="Nhóm danh mục">
					{CATALOGS.map((item) => {
						const records = catalogs[item.id].data;
						const used = records?.filter((record) => record.status === "ACTIVE").length ?? 0;
						return (
							<button key={item.id} type="button" className={styles.catalogType} aria-pressed={item.id === type} onClick={() => openType(item.id)}>
								<span>{item.title}<b>{records?.length ?? "—"}</b></span>
								<small>{records ? `${used} đang dùng` : "Đang tải…"}</small>
							</button>
						);
					})}
				</div>
				<section className={cn(styles.panel, styles.catalogPanel)} aria-label={active.title}>
					<div className={styles.panelHeader}><div><h2>{active.title}</h2><p>{active.description}</p></div></div>
					<div className={styles.toolbar}>
						<SearchField value={text} onChange={setText} placeholder={type === "film-stocks" ? "Tên phim, hãng hoặc quy trình" : "Tên hoặc mã"} />
						<Segmented label="Lọc theo trạng thái" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
					</div>
					<DataTable
						label={active.title}
						rows={rows}
						loading={query.isPending}
						error={query.error}
						onRetry={() => void query.refetch()}
						rowKey={(item) => item.id}
						empty={query.data?.length
							? { title: "Không tìm thấy mục phù hợp", description: "Thử từ khóa khác hoặc bỏ lọc trạng thái." }
							: { title: `Chưa có ${active.singular} nào`, action: <Button variant="outline" onClick={() => setEditing("new")}>Thêm {active.singular}</Button> }}
						columns={[
							...details,
							{
								header: "Trạng thái",
								className: styles.colUsage,
								cell: (item) => {
									const changing = toggling === item.id;
									const on = (item.status === "ACTIVE") !== (changing && change.isPending);
									return (
										<>
											<label className={styles.usage}>
												<Switch
													className="data-checked:bg-success"
													aria-label={`Đang dùng ${nameOf(item)}`}
													checked={on}
													readOnly={change.isPending}
													onCheckedChange={() => { setNotice(""); change.mutate({ item, action: "toggle" }); }}
												/>
												<span aria-hidden="true">{on ? "Đang dùng" : "Đã ngừng"}</span>
											</label>
											{changing && change.isError ? <small role="alert" className={styles.dangerText}>{errorMessage(change.error)}</small> : null}
										</>
									);
								},
							},
							{
								header: "Thao tác",
								cell: (item) => (
									<div className={styles.rowActions}>
										<Button size="sm" variant="outline" aria-label={`Sửa ${nameOf(item)}`} onClick={() => { setNotice(""); setEditing(item); }}>
											<Pencil aria-hidden="true" /><span>Sửa</span>
										</Button>
										<Button size="sm" variant="outline" className={styles.deleteAction} aria-label={`Xóa ${nameOf(item)}`} onClick={() => { if (change.isPending) return; setNotice(""); change.reset(); setDeleting(item); }}>
											<Trash2 aria-hidden="true" /><span>Xóa</span>
										</Button>
									</div>
								),
							},
						]}
					/>
				</section>
			</div>
			{editing ? (
				<CatalogDialog
					type={type}
					singular={active.singular}
					record={editing === "new" ? null : editing}
					processes={catalogs["film-processes"].data ?? []}
					onClose={() => setEditing(null)}
					onSaved={(message) => { setEditing(null); setNotice(message); }}
				/>
			) : null}
			<AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open && !change.isPending) closeDelete(); }}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Xóa {deleting ? nameOf(deleting) : active.singular}?</AlertDialogTitle>
						<AlertDialogDescription>{capitalize(active.singular)} đang được lab hoặc đơn sử dụng sẽ không xóa được. Khi đó hãy tắt công tắc “Đang dùng” để lab không chọn được nữa.</AlertDialogDescription>
					</AlertDialogHeader>
					{deleteError ? <InlineMessage tone="error" title="Chưa xóa được">{errorMessage(deleteError)}</InlineMessage> : null}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={change.isPending}>Hủy</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={change.isPending} onClick={() => deleting && change.mutate({ item: deleting, action: "delete" })}>
							{change.isPending ? "Đang xóa…" : "Xóa"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
