"use client";

import { useId, useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	errorMessage,
	PhotographerApiError,
	photographerApi,
	type ReportTargetType,
	type ViolationType,
} from "@/lib/photographer-api";

export const VIOLATION_LABELS: Record<ViolationType, string> = {
	SPAM: "Spam, quảng cáo",
	FRAUD: "Lừa đảo",
	INAPPROPRIATE_CONTENT: "Nội dung không phù hợp",
	MISINFORMATION: "Thông tin sai lệch",
	COPYRIGHT_INFRINGEMENT: "Vi phạm bản quyền",
	OTHER: "Lý do khác",
};

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
	PHOTO_FEED_POST: "Bài đăng",
	PHOTO_FEED_COMMENT: "Bình luận",
	LAB_REVIEW: "Đánh giá lab",
	FORUM_THREAD: "Chủ đề diễn đàn",
	FORUM_ANSWER: "Trả lời diễn đàn",
	CONSIGNMENT_LISTING: "Tin ký gửi",
};

const DESCRIPTION_MAX = 500;

function reportError(error: unknown) {
	if (error instanceof PhotographerApiError) {
		switch (error.code) {
			case "REPORT_OWN_CONTENT":
				return "Bạn không thể báo cáo nội dung của chính mình.";
			case "REPORT_ALREADY_SUBMITTED":
				return "Bạn đã báo cáo nội dung này rồi. Kiểm duyệt viên sẽ xem xét.";
			case "REPORT_DAILY_LIMIT_EXCEEDED":
				return "Bạn đã đạt giới hạn báo cáo trong ngày. Vui lòng thử lại vào ngày mai.";
			case "REPORT_TARGET_NOT_SUPPORTED":
				return "Loại nội dung này chưa hỗ trợ báo cáo.";
		}
		if (error.status === 404) return "Nội dung này không còn hiển thị.";
	}
	return errorMessage(error);
}

/** UC49: a "Báo cáo" button that opens the report form for one piece of content. */
export function ReportContentButton({
	targetType,
	targetId,
	size = "sm",
}: {
	targetType: ReportTargetType;
	targetId: number;
	size?: "sm" | "xs" | "default";
}) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button type="button" variant="ghost" size={size} onClick={() => setOpen(true)}>
				<Flag data-icon="inline-start" /> Báo cáo
			</Button>
			{open ? (
				<ReportContentDialog targetType={targetType} targetId={targetId} onClose={() => setOpen(false)} />
			) : null}
		</>
	);
}

export function ReportContentDialog({
	targetType,
	targetId,
	onClose,
}: {
	targetType: ReportTargetType;
	targetId: number;
	onClose: () => void;
}) {
	const groupName = useId();
	const descriptionId = useId();
	const [violation, setViolation] = useState<ViolationType | null>(null);
	const [description, setDescription] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState(false);

	async function submit() {
		if (!violation) {
			setError("Vui lòng chọn lý do báo cáo.");
			return;
		}
		const text = description.trim();
		if (violation === "OTHER" && !text) {
			setError("Vui lòng mô tả lý do khi chọn \"Lý do khác\".");
			return;
		}
		setPending(true);
		setError(null);
		try {
			await photographerApi.reportContent({
				targetType,
				targetId,
				violationType: violation,
				description: text || undefined,
			});
			setDone(true);
		} catch (cause) {
			setError(reportError(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open onOpenChange={(next) => { if (!next && !pending) onClose(); }}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Báo cáo {REPORT_TARGET_LABELS[targetType].toLowerCase()}</DialogTitle>
					<DialogDescription>
						Kiểm duyệt viên sẽ xem xét. Người bị báo cáo không biết ai đã gửi báo cáo.
					</DialogDescription>
				</DialogHeader>
				{done ? (
					<div className="grid gap-3">
						<InlineMessage tone="success">Đã gửi báo cáo. Cảm ơn bạn đã giúp cộng đồng an toàn hơn.</InlineMessage>
						<div className="flex justify-end">
							<Button type="button" onClick={onClose}>Đóng</Button>
						</div>
					</div>
				) : (
					<form
						className="grid gap-3"
						onSubmit={(event) => {
							event.preventDefault();
							if (!pending) void submit();
						}}
					>
						<fieldset className="grid gap-2" disabled={pending}>
							<legend className="mb-1 text-sm font-medium">Lý do</legend>
							{(Object.keys(VIOLATION_LABELS) as ViolationType[]).map((value) => (
								<label key={value} className="flex cursor-pointer items-center gap-2 text-sm">
									<input
										type="radio"
										name={groupName}
										value={value}
										checked={violation === value}
										onChange={() => setViolation(value)}
									/>
									{VIOLATION_LABELS[value]}
								</label>
							))}
						</fieldset>
						<label htmlFor={descriptionId} className="text-sm font-medium">
							Mô tả thêm {violation === "OTHER" ? "(bắt buộc)" : "(tuỳ chọn)"}
						</label>
						<Textarea
							id={descriptionId}
							value={description}
							maxLength={DESCRIPTION_MAX}
							onChange={(event) => setDescription(event.target.value)}
							disabled={pending}
							className="min-h-20"
						/>
						<p className="text-xs text-muted-foreground">{description.trim().length}/{DESCRIPTION_MAX} ký tự</p>
						{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
						<div className="flex justify-end gap-2">
							<Button type="button" variant="ghost" disabled={pending} onClick={onClose}>Huỷ</Button>
							<Button type="submit" disabled={pending}>{pending ? "Đang gửi…" : "Gửi báo cáo"}</Button>
						</div>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
