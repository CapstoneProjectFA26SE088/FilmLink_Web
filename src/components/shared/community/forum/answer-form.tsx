"use client";

import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { Button } from "@/components/ui/button";
import { forumErrorMessage } from "@/lib/forum-api";
import { FORUM_CONTENT_MAX, validateForumContent } from "@/lib/forum-rules";
import styles from "./thread-detail.module.css";

/** Ô viết câu trả lời, dùng chung khi gửi mới và khi sửa. Gửi lỗi thì giữ nguyên nội dung đã gõ. */
export function AnswerForm({
	label,
	placeholder,
	initial = "",
	submitLabel,
	pendingLabel,
	autoFocus = false,
	onSubmit,
	onCancel,
}: {
	label: string;
	placeholder?: string;
	initial?: string;
	submitLabel: string;
	pendingLabel: string;
	autoFocus?: boolean;
	onSubmit: (content: string) => Promise<unknown>;
	onCancel?: () => void;
}) {
	const id = useId();
	const [content, setContent] = useState(initial);
	const [invalid, setInvalid] = useState<string>();
	const submit = useMutation({ mutationFn: onSubmit, onSuccess: () => setContent("") });
	const { length } = content.trim();

	return (
		<form
			className={styles.composer}
			data-error={invalid ? true : undefined}
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				if (submit.isPending) return;
				const problem = validateForumContent(content);
				setInvalid(problem);
				if (problem) document.getElementById(id)?.focus();
				else submit.mutate(content);
			}}
		>
			<label htmlFor={id}>{label}</label>
			<textarea
				id={id}
				rows={4}
				value={content}
				placeholder={placeholder}
				autoFocus={autoFocus}
				readOnly={submit.isPending}
				aria-invalid={Boolean(invalid) || undefined}
				aria-describedby={`${id}-note`}
				onChange={(event) => {
					setContent(event.target.value);
					setInvalid(undefined);
				}}
			/>
			{submit.isError ? <InlineMessage tone="error">{forumErrorMessage(submit.error)}</InlineMessage> : null}
			<div className={styles.composerFoot}>
				<p id={`${id}-note`} data-error={invalid ? true : undefined} role={invalid ? "alert" : undefined}>
					{invalid ?? (length ? `${length} / ${FORUM_CONTENT_MAX} ký tự` : `Tối đa ${FORUM_CONTENT_MAX} ký tự`)}
				</p>
				<div>
					{onCancel ? (
						<Button type="button" variant="ghost" disabled={submit.isPending} onClick={onCancel}>
							Hủy
						</Button>
					) : null}
					<Button type="submit" disabled={submit.isPending}>
						{submit.isPending ? pendingLabel : submitLabel}
					</Button>
				</div>
			</div>
		</form>
	);
}
