"use client";

import { useState } from "react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { Account } from "@/components/shared/model";
import { Switch } from "@/components/ui/switch";
import { accountApi, type NotificationChannel } from "@/lib/account-api";
import { errorMessage } from "@/lib/photographer-api";
import styles from "./account-section.module.css";

const CHANNELS: readonly { id: NotificationChannel; label: string; description: string }[] = [
	{ id: "inAppNotificationEnabled", label: "Trong FPT-Film", description: "Hiện ở biểu tượng chuông trên mọi trang." },
	{ id: "emailNotificationEnabled", label: "Email", description: "Gửi tới email đăng nhập của bạn." },
	{ id: "pushNotificationEnabled", label: "Thông báo đẩy", description: "Gửi tới thiết bị đã cho phép FPT-Film thông báo." },
];

/**
 * Backend hiện nhận cài đặt thông báo nhưng chưa trả về giá trị đang lưu.
 * Không biết trạng thái thật thì không hiện công tắc, tránh cho người dùng xem số liệu sai.
 */
export function hasNotificationSettings(account: Account) {
	return CHANNELS.every(({ id }) => typeof account[id] === "boolean");
}

export function NotificationSettings({ account, onSaved }: {
	account: Account;
	onSaved: (change: Partial<Account>) => void;
}) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function toggle(channel: NotificationChannel, enabled: boolean) {
		setSaving(true);
		setError(null);
		onSaved({ [channel]: enabled });
		try {
			await accountApi.setNotification(account, channel, enabled);
		} catch (cause) {
			onSaved({ [channel]: !enabled });
			setError(errorMessage(cause));
		} finally {
			setSaving(false);
		}
	}

	return (
		<>
			<ul className={styles.channels}>
				{CHANNELS.map(({ id, label, description }) => (
					<li key={id}>
						<div>
							<strong id={`${id}-label`}>{label}</strong>
							<span id={`${id}-description`}>{description}</span>
						</div>
						<Switch
							aria-labelledby={`${id}-label`}
							aria-describedby={`${id}-description`}
							checked={account[id] === true}
							disabled={saving}
							onCheckedChange={(checked) => void toggle(id, checked)}
						/>
					</li>
				))}
			</ul>
			{error && <InlineMessage tone="error">{error}</InlineMessage>}
		</>
	);
}
