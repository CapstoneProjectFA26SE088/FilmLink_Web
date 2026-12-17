"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { Account } from "@/components/shared/model";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { accountApi, normalizePhone, validateProfile } from "@/lib/account-api";
import { errorMessage } from "@/lib/photographer-api";
import styles from "./account-section.module.css";

type SaveHandler = (change: Partial<Account>) => void;

export function ProfileDetails({ account, onSaved }: { account: Account; onSaved: SaveHandler }) {
	const [editing, setEditing] = useState(false);
	const [saved, setSaved] = useState(false);

	if (editing) {
		return (
			<ProfileForm
				account={account}
				onCancel={() => setEditing(false)}
				onSaved={(change) => {
					onSaved(change);
					setEditing(false);
					setSaved(true);
				}}
			/>
		);
	}

	return (
		<>
			<dl className={styles.facts}>
				<div>
					<dt>Họ và tên</dt>
					<dd>{account.fullName || "Chưa có"}</dd>
				</div>
				<div>
					<dt>Số điện thoại</dt>
					<dd>
						{account.phoneNumber || (
							<span className={styles.missing}>Chưa có. Thêm số để lab liên hệ về đơn của bạn.</span>
						)}
					</dd>
				</div>
				<div>
					<dt>Email đăng nhập</dt>
					<dd>
						{account.email}
						{account.emailVerifiedAt ? (
							<span className={styles.verified}><CircleCheck aria-hidden="true" /> Đã xác thực</span>
						) : (
							<span className={styles.unverified}><CircleAlert aria-hidden="true" /> Chưa xác thực</span>
						)}
					</dd>
				</div>
			</dl>
			{saved && <InlineMessage tone="success">Đã lưu thông tin cá nhân.</InlineMessage>}
			<div>
				<Button
					type="button"
					variant="outline"
					onClick={() => {
						setSaved(false);
						setEditing(true);
					}}
				>
					Sửa thông tin
				</Button>
			</div>
		</>
	);
}

function ProfileForm({ account, onCancel, onSaved }: {
	account: Account;
	onCancel: () => void;
	onSaved: SaveHandler;
}) {
	const [fullName, setFullName] = useState(account.fullName ?? "");
	const [phoneNumber, setPhoneNumber] = useState(account.phoneNumber ?? "");
	const [errors, setErrors] = useState<ReturnType<typeof validateProfile>>({});
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const profile = { fullName: fullName.trim(), phoneNumber: normalizePhone(phoneNumber) };
		const problems = validateProfile(profile.fullName, profile.phoneNumber);
		setErrors(problems);
		setSaveError(null);
		if (problems.fullName || problems.phoneNumber) {
			document.getElementById(problems.fullName ? "profile-name" : "profile-phone")?.focus();
			return;
		}
		setSaving(true);
		try {
			const updated = await accountApi.updateProfile(profile);
			onSaved({ fullName: updated.fullName, phoneNumber: updated.phoneNumber ?? undefined });
		} catch (cause) {
			setSaveError(errorMessage(cause));
			setSaving(false);
		}
	}

	return (
		<form className={styles.form} onSubmit={submit} noValidate>
			<Field data-invalid={Boolean(errors.fullName)}>
				<FieldLabel htmlFor="profile-name">Họ và tên</FieldLabel>
				<Input
					id="profile-name"
					autoComplete="name"
					autoFocus
					maxLength={100}
					value={fullName}
					aria-invalid={Boolean(errors.fullName)}
					aria-describedby={errors.fullName ? "profile-name-error" : undefined}
					onChange={(event) => setFullName(event.target.value)}
				/>
				{errors.fullName && <FieldError id="profile-name-error">{errors.fullName}</FieldError>}
			</Field>
			<Field data-invalid={Boolean(errors.phoneNumber)}>
				<FieldLabel htmlFor="profile-phone">Số điện thoại</FieldLabel>
				<Input
					id="profile-phone"
					type="tel"
					autoComplete="tel"
					value={phoneNumber}
					aria-invalid={Boolean(errors.phoneNumber)}
					aria-describedby={errors.phoneNumber ? "profile-phone-error" : undefined}
					onChange={(event) => setPhoneNumber(event.target.value)}
				/>
				{errors.phoneNumber && <FieldError id="profile-phone-error">{errors.phoneNumber}</FieldError>}
			</Field>
			{saveError && <InlineMessage tone="error">{saveError}</InlineMessage>}
			<div className={styles.formActions}>
				<Button type="submit" disabled={saving}>{saving ? "Đang lưu…" : "Lưu thông tin"}</Button>
				<Button type="button" variant="ghost" disabled={saving} onClick={onCancel}>Hủy</Button>
			</div>
		</form>
	);
}
