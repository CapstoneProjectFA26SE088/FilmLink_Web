"use client";

import { useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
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
import { forumErrorMessage } from "@/lib/forum-api";

/** Nút gỡ có hỏi lại, vì gỡ rồi không tự khôi phục được. Lỗi hiện ngay trong hộp thoại để thử lại. */
export function RemoveButton({
	label,
	icon,
	title,
	description,
	pendingLabel = "Đang gỡ…",
	describeError = forumErrorMessage,
	onRemove,
	onRemoved,
}: {
	label: string;
	icon?: ReactNode;
	title: string;
	description: string;
	pendingLabel?: string;
	describeError?: (error: unknown) => string;
	onRemove: () => Promise<unknown>;
	onRemoved: () => void;
}) {
	const [open, setOpen] = useState(false);
	const remove = useMutation({
		mutationFn: onRemove,
		onSuccess: () => {
			setOpen(false);
			onRemoved();
		},
	});

	return (
		<>
			<button
				type="button"
				data-danger
				onClick={() => {
					remove.reset();
					setOpen(true);
				}}
			>
				{icon}
				{label}
			</button>
			<AlertDialog open={open} onOpenChange={(next) => !remove.isPending && setOpen(next)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{title}</AlertDialogTitle>
						<AlertDialogDescription>{description}</AlertDialogDescription>
					</AlertDialogHeader>
					{remove.isError ? <InlineMessage tone="error">{describeError(remove.error)}</InlineMessage> : null}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={remove.isPending}>Giữ lại</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
							{remove.isPending ? pendingLabel : label}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
