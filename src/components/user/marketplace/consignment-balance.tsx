"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, CheckCircle2, CircleDollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	consignmentApi,
	consignmentQueryKeys,
	mapConsignmentErrorMessage,
	type PayoutAccount,
} from "@/lib/consignment-api";
import { formatDate } from "@/lib/format";

const BANK_ACCOUNT_REGEX = /^[0-9]{6,30}$/;

function PayoutAccountEditor({
	initialAccount,
	onSaved,
}: {
	initialAccount: PayoutAccount | null;
	onSaved: (saved: PayoutAccount) => void;
}) {
	const [bankName, setBankName] = useState(initialAccount?.bankName ?? "");
	const [bankAccountNumber, setBankAccountNumber] = useState(initialAccount?.bankAccountNumber ?? "");
	const [accountHolderName, setAccountHolderName] = useState(initialAccount?.accountHolderName ?? "");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [savedNotice, setSavedNotice] = useState<string | null>(null);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving) return;
		const cleanBank = bankName.trim();
		const cleanAccount = bankAccountNumber.trim();
		const cleanHolder = accountHolderName.trim();

		if (!cleanBank || cleanBank.length > 100) {
			setError("Tên ngân hàng không được để trống (tối đa 100 ký tự).");
			return;
		}
		if (!BANK_ACCOUNT_REGEX.test(cleanAccount)) {
			setError("Số tài khoản ngân hàng chỉ gồm 6–30 chữ số.");
			return;
		}
		if (cleanHolder.length < 2 || cleanHolder.length > 100) {
			setError("Tên chủ tài khoản cần từ 2 đến 100 ký tự.");
			return;
		}

		setSaving(true);
		setError(null);
		setSavedNotice(null);
		try {
			const updated = await consignmentApi.updatePayoutAccount({
				bankName: cleanBank,
				bankAccountNumber: cleanAccount,
				accountHolderName: cleanHolder,
			});
			onSaved(updated);
			setSavedNotice("Đã lưu thông tin tài khoản nhận tiền ký gửi.");
		} catch (cause) {
			setError(mapConsignmentErrorMessage(cause));
		} finally {
			setSaving(false);
		}
	}

	return (
		<form onSubmit={(event) => void handleSubmit(event)} className="mt-4 grid gap-4 rounded-xl border border-border bg-surface p-5">
			<div className="flex items-center justify-between gap-2">
				<div className="flex items-center gap-2 font-semibold">
					<Building2 className="size-4 text-brand" aria-hidden="true" />
					<span>{initialAccount ? "Cập nhật tài khoản nhận tiền" : "Thiết lập tài khoản nhận tiền"}</span>
				</div>
				{initialAccount?.updatedAt ? (
					<small className="text-xs text-muted-foreground">
						Cập nhật: {formatDate(initialAccount.updatedAt)}
					</small>
				) : null}
			</div>

			<div className="grid gap-3 sm:grid-cols-2">
				<label className="grid gap-1 text-sm">
					<span>Tên ngân hàng</span>
					<Input
						required
						maxLength={100}
						value={bankName}
						onChange={(event) => setBankName(event.target.value)}
						placeholder="Ví dụ: Vietcombank, Techcombank..."
					/>
				</label>
				<label className="grid gap-1 text-sm">
					<span>Số tài khoản</span>
					<Input
						required
						inputMode="numeric"
						minLength={6}
						maxLength={30}
						value={bankAccountNumber}
						onChange={(event) => setBankAccountNumber(event.target.value)}
						placeholder="0123456789"
					/>
				</label>
				<label className="grid gap-1 text-sm sm:col-span-2">
					<span>Tên chủ tài khoản</span>
					<Input
						required
						minLength={2}
						maxLength={100}
						value={accountHolderName}
						onChange={(event) => setAccountHolderName(event.target.value)}
						placeholder="NGUYEN VAN AN"
					/>
				</label>
			</div>

			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			{savedNotice ? (
				<InlineMessage tone="success">
					<span className="inline-flex items-center gap-1.5">
						<CheckCircle2 className="size-4" aria-hidden="true" /> {savedNotice}
					</span>
				</InlineMessage>
			) : null}

			<div className="flex justify-end">
				<Button type="submit" disabled={saving}>
					{saving ? "Đang lưu…" : "Lưu tài khoản ngân hàng"}
				</Button>
			</div>
		</form>
	);
}

export function ConsignmentBalance({ onBack }: { onBack: () => void }) {
	const queryClient = useQueryClient();
	const payoutQuery = useQuery({
		queryKey: consignmentQueryKeys.payoutAccount,
		queryFn: () => consignmentApi.getPayoutAccount(),
	});

	return (
		<section className="subpage-section marketplace-section">
			<p className="eyebrow">CHỢ KÝ GỬI · THANH TOÁN CHO NGƯỜI BÁN</p>
			<div className="subpage-title-row">
				<div>
					<h1>Tài khoản nhận tiền ký gửi</h1>
					<p>Thông tin ngân hàng dùng để FilmLink chi trả sau khi đơn hàng bán thành công.</p>
				</div>
				<Button type="button" variant="outline" onClick={onBack}>
					<ArrowLeft data-icon="inline-start" /> Quay lại
				</Button>
			</div>

			<div className="marketplace-balance-note">
				<CircleDollarSign aria-hidden="true" />
				<div>
					<strong>Quy tắc chi trả tiền ký gửi</strong>
					<p>Tiền bán hàng được đối soát và chuyển khoản sau khi kết thúc thời hạn kiểm tra/hoàn trả 7 ngày.</p>
				</div>
			</div>

			{payoutQuery.isLoading ? (
				<div className="mt-4 space-y-3">
					<Skeleton className="h-44 w-full rounded-xl" />
				</div>
			) : payoutQuery.isError ? (
				<InlineMessage tone="error" className="mt-4">
					{mapConsignmentErrorMessage(payoutQuery.error)}
				</InlineMessage>
			) : (
				<PayoutAccountEditor
					key={payoutQuery.data?.updatedAt ?? "new"}
					initialAccount={payoutQuery.data ?? null}
					onSaved={(saved) => {
						queryClient.setQueryData(consignmentQueryKeys.payoutAccount, saved);
					}}
				/>
			)}
		</section>
	);
}
