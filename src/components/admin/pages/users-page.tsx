"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import {
	AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
	AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AccountPhoto } from "@/components/shared/account-photo";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { roleLabel } from "@/components/shared/model";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import { AdminApiError, adminApi } from "@/lib/admin-api";
import { formatDate, formatDateOnly } from "@/lib/format";
import { auditActionLabel } from "../data/audit-labels";
import { DataTable, Facts, FormField, PageHeader, Pager, Panel, SearchField } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import { auditActor, AuditSheet, OutcomeBadge, type AuditEntry } from "./audit-log-page";
import styles from "../admin.module.css";

type UserAccount = {
	id: number;
	email: string;
	fullName: string | null;
	phoneNumber: string | null;
	role: string;
	status: string;
	emailVerifiedAt: string | null;
	createdAt: string;
	avatarUrl: string | null;
};

const ACCOUNT_STATUS_MAP: EnumLabelMap = {
	PENDING_VERIFICATION: { label: "Chờ xác thực email", tone: "warning" },
	ACTIVE: { label: "Đang hoạt động", tone: "success" },
	INACTIVE: { label: "Đã vô hiệu hóa", tone: "neutral" },
	LOCKED: { label: "Đang bị khóa", tone: "danger" },
	DELETED: { label: "Đã xóa", tone: "neutral" },
};

const isId = (value: string) => /^[1-9]\d*$/.test(value);
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map((word) => word[0]).join("").toLocaleUpperCase("vi-VN");

function CreateAdminDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (email: string) => void }) {
	const queryClient = useQueryClient();
	const [form, setForm] = useState({ email: "", password: "", fullName: "", phoneNumber: "" });
	const create = useMutation({
		mutationFn: () => adminApi<UserAccount>("admin/accounts", { method: "POST", body: JSON.stringify(form) }),
		onSuccess: async (account) => {
			onCreated(account.email);
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

	return (
		<Dialog open onOpenChange={(open) => { if (!open && !create.isPending) onClose(); }}>
			<DialogContent className="sm:max-w-lg">
				<form method="post" className={styles.form} onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
					<DialogHeader>
						<DialogTitle className="text-lg">Tạo tài khoản quản trị</DialogTitle>
						<DialogDescription>Tài khoản này có toàn quyền quản trị FPT-Film ngay sau khi tạo.</DialogDescription>
					</DialogHeader>
					<div className={styles.formGrid}>
						<FormField label="Họ tên"><input className={styles.control} required minLength={2} maxLength={100} value={form.fullName} onChange={set("fullName")} /></FormField>
						<FormField label="Số điện thoại"><input className={styles.control} type="tel" maxLength={15} value={form.phoneNumber} onChange={set("phoneNumber")} /></FormField>
					</div>
					<FormField label="Email"><input className={styles.control} required type="email" maxLength={255} value={form.email} onChange={set("email")} /></FormField>
					<FormField label="Mật khẩu" hint="Ít nhất 8 ký tự, gồm chữ và số.">
						<input className={styles.control} required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.password} onChange={set("password")} />
					</FormField>
					{create.isError ? <InlineMessage tone="error">{errorMessage(create.error)}</InlineMessage> : null}
					<DialogFooter>
						<Button type="button" variant="outline" disabled={create.isPending} onClick={onClose}>Hủy</Button>
						<Button type="submit" disabled={create.isPending}>{create.isPending ? "Đang tạo…" : "Tạo tài khoản"}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

function AccountPanel({ account, onDeactivated }: { account: UserAccount; onDeactivated: (email: string) => void }) {
	const queryClient = useQueryClient();
	const [confirming, setConfirming] = useState(false);
	const deactivate = useMutation({
		mutationFn: () => adminApi<void>(`accounts/${account.id}/deactivate`, { method: "PATCH", headers: { "content-type": "application/json" } }),
		onSuccess: async () => {
			onDeactivated(account.email);
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
		onSettled: () => setConfirming(false),
	});
	const name = account.fullName || "Chưa cập nhật tên";

	return (
		<section className={styles.panel} aria-label={`Tài khoản ${account.email}`}>
			<div className={styles.panelBody} style={{ paddingTop: "1.25rem" }}>
				<div className={styles.profile}>
					<span className={styles.monogram}>
						<span aria-hidden="true">{initials(account.fullName || account.email)}</span>
						<AccountPhoto url={account.avatarUrl} />
					</span>
					<div>
						<h2>{name}</h2>
						<p>{account.email}</p>
					</div>
					<EnumStatusBadge map={ACCOUNT_STATUS_MAP} value={account.status} />
					{account.status === "ACTIVE" && account.role !== "ADMIN" ? (
						<Button className={styles.profileActions} variant="destructive" disabled={deactivate.isPending} onClick={() => setConfirming(true)}>Vô hiệu hóa…</Button>
					) : null}
				</div>
				{deactivate.isError ? <InlineMessage tone="error">{errorMessage(deactivate.error)}</InlineMessage> : null}
				<Facts
					items={[
						["Vai trò", roleLabel(account.role)],
						["Mã tài khoản", `#${account.id}`],
						["Điện thoại", account.phoneNumber],
						["Tham gia từ", formatDateOnly(account.createdAt)],
						["Xác thực email", account.emailVerifiedAt ? formatDate(account.emailVerifiedAt) : "Chưa xác thực"],
					]}
				/>
			</div>
			<AlertDialog open={confirming} onOpenChange={(open) => !deactivate.isPending && setConfirming(open)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Vô hiệu hóa {account.email}?</AlertDialogTitle>
						<AlertDialogDescription>Người này bị đăng xuất khỏi mọi thiết bị và không đăng nhập lại được.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={deactivate.isPending}>Hủy</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={deactivate.isPending} onClick={() => deactivate.mutate()}>
							{deactivate.isPending ? "Đang xử lý…" : "Vô hiệu hóa"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</section>
	);
}

/** Lịch sử của một tài khoản, hoặc thay đổi gần đây trên mọi tài khoản khi chưa tra cứu. */
function AccountHistory({ accountId, onFind }: { accountId?: number; onFind: (id: string) => void }) {
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<AuditEntry | null>(null);
	const params = new URLSearchParams({ targetType: "USER_ACCOUNT", page: String(page), size: "10", sort: "occurredAt,desc" });
	if (accountId) params.set("targetId", String(accountId));
	const logs = useAdminQuery<ApiPage<AuditEntry>>(`admin/audit-logs?${params}`, { keepPrevious: true });

	return (
		<Panel
			title={accountId ? "Lịch sử tài khoản" : "Thay đổi tài khoản gần đây"}
			description={accountId ? undefined : "Bấm mã tài khoản để tra cứu người đó."}
		>
			<DataTable
				label={accountId ? "Lịch sử tài khoản" : "Thay đổi tài khoản gần đây"}
				rows={logs.data?.content}
				loading={logs.isPending}
				stale={logs.isPlaceholderData}
				error={logs.error}
				onRetry={() => void logs.refetch()}
				rowKey={(entry) => entry.id}
				onOpen={setSelected}
				empty={{ title: "Chưa có thay đổi nào được ghi" }}
				columns={[
					{ header: "Thao tác", cell: (entry) => auditActionLabel(entry.action) },
					...(accountId ? [] : [{
						header: "Tài khoản",
						cell: (entry: AuditEntry) => entry.targetId === null ? "Nhiều tài khoản" : (
							<button type="button" className={styles.rowOpen} onClick={() => onFind(String(entry.targetId))}>#{entry.targetId}</button>
						),
					}]),
					{ header: "Người thực hiện", cell: (entry) => auditActor(entry) },
					{ header: "Thời điểm", className: styles.nowrap, cell: (entry) => formatDate(entry.occurredAt) },
					{ header: "Kết quả", cell: (entry) => <OutcomeBadge outcome={entry.outcome} /> },
				]}
			/>
			<Pager result={logs.data} onChange={setPage} noun="thay đổi" />
			<AuditSheet entry={selected} onClose={() => setSelected(null)} />
		</Panel>
	);
}

export function UsersPage() {
	const [input, setInput] = useState("");
	const [term, setTerm] = useState("");
	const [inputError, setInputError] = useState("");
	const [notice, setNotice] = useState("");
	const [creating, setCreating] = useState(false);
	const search = useAdminQuery<UserAccount>(term ? `accounts/search?${new URLSearchParams(isId(term) ? { id: term } : { email: term })}` : null);
	const notFound = search.error instanceof AdminApiError && search.error.status === 404;

	function find(value: string) {
		setInput(value);
		setInputError("");
		setNotice("");
		setTerm(value);
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const value = input.trim();
		if (!value) return find("");
		if (!isId(value) && !isEmail(value)) {
			setInputError("Nhập đủ địa chỉ email hoặc mã tài khoản dạng số.");
			return;
		}
		find(value);
	}

	return (
		<div className={styles.page}>
			<PageHeader
				title="Người dùng"
				description="Tra cứu một tài khoản, xem lịch sử và vô hiệu hóa khi cần."
				actions={<Button onClick={() => { setNotice(""); setCreating(true); }}><UserPlus aria-hidden="true" /> Tạo quản trị viên</Button>}
			/>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<form method="post" className="flex flex-wrap items-center gap-2" onSubmit={submit}>
				<SearchField value={input} onChange={(value) => { setInput(value); setInputError(""); }} maxLength={255} placeholder="Email hoặc mã tài khoản" />
				<Button type="submit" disabled={search.isFetching}>{search.isFetching ? "Đang tìm…" : "Tra cứu"}</Button>
				{term ? <Button variant="ghost" onClick={() => find("")}>Xóa kết quả</Button> : null}
				{inputError ? <p role="alert" className="m-0 w-full text-sm text-destructive">{inputError}</p> : null}
			</form>
			{term && search.isPending ? <StatePanel variant="loading" rows={3} label="Đang tìm tài khoản…" /> : null}
			{term && search.isError ? (
				notFound ? (
					<StatePanel variant="empty" title={`Không có tài khoản “${term}”`} description="Kiểm tra lại chính tả email hoặc mã tài khoản." />
				) : (
					<StatePanel variant="error" title="Không tra cứu được" description={errorMessage(search.error)} onRetry={() => void search.refetch()} />
				)
			) : null}
			{term && search.data ? (
				<>
					<AccountPanel
						key={search.data.id}
						account={search.data}
						onDeactivated={(email) => setNotice(`Đã vô hiệu hóa ${email}.`)}
					/>
					<AccountHistory key={`history-${search.data.id}`} accountId={search.data.id} onFind={find} />
				</>
			) : null}
			{term ? null : <AccountHistory onFind={find} />}
			{creating ? (
				<CreateAdminDialog
					onClose={() => setCreating(false)}
					onCreated={(email) => { setCreating(false); setNotice(`Đã tạo tài khoản quản trị ${email}.`); }}
				/>
			) : null}
		</div>
	);
}
