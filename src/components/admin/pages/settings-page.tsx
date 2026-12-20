"use client";

import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { adminApi } from "@/lib/admin-api";
import { PARAMETER_GROUPS, PARAMETER_INFO } from "../data/parameter-labels";
import { PageHeader } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminQuery } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type SystemParameter = {
	id: number;
	key: string;
	value: string;
	valueType: "PERCENT" | "INTEGER" | "DECIMAL" | "STRING";
	description: string;
	version: number;
};

const PATH = "admin/system-parameters";
const ORDER = Object.keys(PARAMETER_INFO);
const groupOf = (item: SystemParameter) => PARAMETER_INFO[item.key]?.group ?? "OTHER";
const labelOf = (item: SystemParameter) => PARAMETER_INFO[item.key]?.label ?? item.key;

function problemWith(item: SystemParameter, value: string) {
	const text = value.trim();
	if (!text) return "Nhập giá trị.";
	if (item.valueType === "STRING") return "";
	const number = Number(text);
	if (!Number.isFinite(number) || number < 0) return "Nhập số từ 0 trở lên.";
	if (item.valueType === "INTEGER" && !Number.isInteger(number)) return "Nhập số nguyên.";
	if (item.valueType === "PERCENT" && number > 100) return "Tối đa 100%.";
	return "";
}

function SettingRow({ item, value, disabled, onChange }: {
	item: SystemParameter;
	value: string;
	disabled: boolean;
	onChange: (value: string) => void;
}) {
	const id = useId();
	const info = PARAMETER_INFO[item.key];
	const dirty = value !== item.value;
	const problem = dirty ? problemWith(item, value) : "";
	const unit = info?.unit ?? (item.valueType === "PERCENT" ? "%" : undefined);
	return (
		<div className={styles.setting} data-dirty={dirty || undefined}>
			<div>
				<label htmlFor={id}>{labelOf(item)}</label>
				<p id={`${id}-hint`}>{info?.hint ?? item.description}</p>
				{problem ? <p role="alert" className={styles.dangerText}>{problem}</p>
					: dirty ? <p>Giá trị hiện tại: {item.value}{unit ? ` ${unit}` : ""}</p> : null}
			</div>
			<div className={unit ? styles.unit : undefined}>
				<input
					id={id}
					className={styles.control}
					inputMode={item.valueType === "STRING" ? undefined : "decimal"}
					maxLength={255}
					value={value}
					disabled={disabled}
					aria-describedby={`${id}-hint`}
					aria-invalid={problem ? true : undefined}
					onChange={(event) => onChange(event.target.value)}
				/>
				{unit ? <span aria-hidden="true">{unit}</span> : null}
			</div>
		</div>
	);
}

export function SettingsPage() {
	const queryClient = useQueryClient();
	const parameters = useAdminQuery<SystemParameter[]>(PATH);
	const [drafts, setDrafts] = useState<Record<string, string>>({});
	const [notice, setNotice] = useState("");
	const items = parameters.data ?? [];
	const dirty = items.filter((item) => drafts[item.key] !== undefined && drafts[item.key] !== item.value);
	const invalid = dirty.some((item) => problemWith(item, drafts[item.key]));
	const groups = PARAMETER_GROUPS
		.map((group) => ({
			...group,
			items: items.filter((item) => groupOf(item) === group.id).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)),
		}))
		.filter((group) => group.items.length);

	const save = useMutation({
		mutationFn: async (changes: { item: SystemParameter; value: string }[]) => {
			// Lưu lần lượt: mục nào xong thì cập nhật ngay, lỗi giữa chừng vẫn giữ các mục còn lại để lưu tiếp.
			for (const { item, value } of changes) {
				let updated: SystemParameter;
				try {
					updated = await adminApi<SystemParameter>(`${PATH}/${item.key}`, {
						method: "PUT",
						body: JSON.stringify({ value: value.trim(), version: item.version }),
					});
				} catch (cause) {
					throw new Error(`${labelOf(item)}: ${errorMessage(cause)}`);
				}
				queryClient.setQueryData<SystemParameter[]>([ADMIN_QUERY_KEY, PATH], (current) =>
					current?.map((entry) => (entry.key === item.key ? { ...entry, ...updated } : entry)));
				setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== item.key)));
			}
			return changes;
		},
		onMutate: () => setNotice(""),
		onSuccess: (changes) => setNotice(changes.length === 1 ? `Đã lưu “${labelOf(changes[0].item)}”.` : `Đã lưu ${changes.length} thay đổi.`),
	});

	return (
		<div className={styles.page}>
			<PageHeader title="Cấu hình" description="Các quy định đang áp dụng trên toàn hệ thống. Thay đổi có hiệu lực ngay sau khi lưu." />
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			{parameters.isError && !parameters.data ? (
				<StatePanel variant="error" title="Không tải được cấu hình" description={errorMessage(parameters.error)} onRetry={() => void parameters.refetch()} />
			) : parameters.isPending ? (
				<StatePanel variant="loading" rows={8} label="Đang tải cấu hình…" />
			) : (
				<div className={styles.split}>
					<nav className={styles.anchorNav} aria-label="Nhóm cấu hình">
						{groups.map((group) => <a key={group.id} href={`#${group.id}`}>{group.title}<span>{group.items.length}</span></a>)}
					</nav>
					<div className={styles.page}>
						{groups.map((group) => (
							<section key={group.id} id={group.id} className={`${styles.panel} ${styles.settingGroup}`} aria-label={group.title}>
								<div className={styles.panelHeader}><h2>{group.title}</h2></div>
								{group.items.map((item) => (
									<SettingRow
										key={item.key}
										item={item}
										value={drafts[item.key] ?? item.value}
										disabled={save.isPending}
										onChange={(value) => setDrafts((current) => ({ ...current, [item.key]: value }))}
									/>
								))}
							</section>
						))}
						{save.isError ? <InlineMessage tone="error" title="Chưa lưu hết thay đổi">{errorMessage(save.error)}</InlineMessage> : null}
						{dirty.length ? (
							<div className={styles.saveBar} role="region" aria-label="Thay đổi chưa lưu">
								<span>{dirty.length} thay đổi chưa lưu</span>
								<div>
									<Button variant="ghost" disabled={save.isPending} onClick={() => { save.reset(); setDrafts({}); }}>Bỏ thay đổi</Button>
									<Button disabled={invalid || save.isPending} onClick={() => save.mutate(dirty.map((item) => ({ item, value: drafts[item.key] })))}>
										{save.isPending ? "Đang lưu…" : "Lưu thay đổi"}
									</Button>
								</div>
							</div>
						) : null}
					</div>
				</div>
			)}
		</div>
	);
}
