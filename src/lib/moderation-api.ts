import { z } from "zod";
import { createPageResponseSchema } from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import { PhotographerApiError, requestBackend } from "@/lib/photographer-api";

export const MODERATION_DECISIONS = ["KEEP", "HIDE", "REMOVE"] as const;
export const AUTHOR_SANCTIONS = ["NONE", "WARNING", "LOCK_7_DAYS", "LOCK_30_DAYS"] as const;
export type ModerationDecision = (typeof MODERATION_DECISIONS)[number];
export type AuthorSanction = (typeof AUTHOR_SANCTIONS)[number];

const AccountSchema = z.object({ accountId: z.number().int().nullish(), displayName: z.string().nullish() });

export const ModerationQueueItemSchema = z.object({
	targetType: z.string(),
	targetId: z.number().int(),
	contentStatus: z.string().nullish(),
	excerpt: z.string().nullish(),
	author: AccountSchema.nullish(),
	openReportCount: z.number().int(),
	weightedScore: z.number().nullish(),
	violationTypes: z.record(z.string(), z.number()).nullish(),
	firstReportedAt: z.string().nullish(),
	lastReportedAt: z.string().nullish(),
});
export const ModerationQueuePageSchema = createPageResponseSchema(ModerationQueueItemSchema);

export const ModerationActionSchema = z.object({
	id: z.number().int(),
	targetType: z.string(),
	targetId: z.number().int(),
	decision: z.string(),
	reason: z.string().nullish(),
	requestedSanction: z.string().nullish(),
	appliedSanction: z.string().nullish(),
	escalated: z.boolean().nullish(),
	suspensionEndsAt: z.string().nullish(),
	resolvedReportCount: z.number().int().nullish(),
	revertsActionId: z.number().int().nullish(),
	moderator: AccountSchema.nullish(),
	createdAt: z.string(),
});

export const ModerationTargetDetailSchema = z.object({
	targetType: z.string(),
	targetId: z.number().int(),
	contentStatus: z.string().nullish(),
	contentRevision: z.string(),
	content: z
		.object({
			text: z.string().nullish(),
			imageUrls: z.array(z.string()).nullish(),
			createdAt: z.string().nullish(),
			updatedAt: z.string().nullish(),
		})
		.nullish(),
	context: z
		.object({
			postId: z.number().int().nullish(),
			postExcerpt: z.string().nullish(),
			filmLabId: z.number().int().nullish(),
			labName: z.string().nullish(),
			rating: z.number().int().nullish(),
			labReply: z.string().nullish(),
		})
		.nullish(),
	author: z
		.object({
			accountId: z.number().int().nullish(),
			displayName: z.string().nullish(),
			role: z.string().nullish(),
			activeSuspensionUntil: z.string().nullish(),
			sanctionsLast90Days: z.object({ warnings: z.number().nullish(), locks: z.number().nullish() }).nullish(),
			suggestedSanction: z.string().nullish(),
		})
		.nullish(),
	openReports: z
		.array(
			z.object({
				id: z.number().int(),
				reporter: z
					.object({
						accountId: z.number().int().nullish(),
						displayName: z.string().nullish(),
						dismissedLast90Days: z.number().nullish(),
						weight: z.number().nullish(),
					})
					.nullish(),
				violationType: z.string(),
				description: z.string().nullish(),
				createdAt: z.string(),
			}),
		)
		.nullish()
		.transform((items) => items ?? []),
	history: z
		.array(ModerationActionSchema)
		.nullish()
		.transform((items) => items ?? []),
});

export const ReporterReportSchema = z.object({
	id: z.number().int(),
	targetType: z.string(),
	targetId: z.number().int(),
	excerpt: z.string().nullish(),
	violationType: z.string(),
	description: z.string().nullish(),
	status: z.string(),
	moderationActionId: z.number().int().nullish(),
	createdAt: z.string(),
	handledAt: z.string().nullish(),
});
export const ReporterReportPageSchema = createPageResponseSchema(ReporterReportSchema);

export const ExpertArticleSchema = z.object({
	id: z.number().int(),
	title: z.string(),
	category: z.string(),
	content: z.string().nullish(),
	excerpt: z.string().nullish(),
	status: z.string(),
	kbStatus: z.string().nullish(),
	inKnowledgeBase: z.boolean().nullish(),
	kbRejectionReason: z.string().nullish(),
	author: z
		.object({ displayName: z.string().nullish(), avatarUrl: z.string().nullish(), expert: z.boolean().nullish() })
		.nullish(),
	createdAt: z.string(),
	updatedAt: z.string().nullish(),
	version: z.number().int().nullish(),
	editable: z.boolean().nullish(),
});
export const ExpertArticlePageSchema = createPageResponseSchema(ExpertArticleSchema);

export type ModerationQueueItem = z.infer<typeof ModerationQueueItemSchema>;
export type ModerationTargetDetail = z.infer<typeof ModerationTargetDetailSchema>;
export type ModerationAction = z.infer<typeof ModerationActionSchema>;
export type ReporterReport = z.infer<typeof ReporterReportSchema>;
export type ExpertArticle = z.infer<typeof ExpertArticleSchema>;

const send = (method: "POST" | "PUT", body: unknown): RequestInit => ({
	method,
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

export const moderationQueryKeys = {
	queue: (params: Record<string, string | number | undefined>) => ["moderation", "queue", params] as const,
	target: (type: string, id: number) => ["moderation", "target", type, id] as const,
	reporter: (accountId: number) => ["moderation", "reporter", accountId] as const,
	kb: (status: string, page: number) => ["moderation", "kb", status, page] as const,
};

export const moderationApi = {
	queue: (params: { targetType?: string; violationType?: string; minReports?: number; page?: number }) =>
		requestBackend(
			`moderation/reports/queue${buildQuery({ size: 20, page: 0, ...params })}`,
			ModerationQueuePageSchema,
		),
	target: (targetType: string, targetId: number) =>
		requestBackend(`moderation/targets/${targetType}/${targetId}`, ModerationTargetDetailSchema),
	decide: (
		targetType: string,
		targetId: number,
		payload: { decision: ModerationDecision; reason?: string; authorSanction: AuthorSanction; contentRevision: string },
	) => requestBackend(`moderation/targets/${targetType}/${targetId}/decisions`, ModerationActionSchema, send("POST", payload)),
	restore: (actionId: number, reason: string) =>
		requestBackend(`moderation/actions/${actionId}/restore`, ModerationActionSchema, send("POST", { reason })),
	reporterReports: (accountId: number, page = 0) =>
		requestBackend(
			`moderation/reporters/${accountId}/reports${buildQuery({ page, size: 20 })}`,
			ReporterReportPageSchema,
		),
	bulkDismiss: (payload: { reporterAccountId: number; from: string; to: string; reason: string }) =>
		requestBackend(
			"moderation/reports/bulk-dismiss",
			z.object({ dismissedCount: z.number().int() }),
			send("POST", payload),
		),
	kbArticles: (kbStatus: string, page = 0) =>
		requestBackend(
			`moderation/knowledge-base/articles${buildQuery({ kbStatus, page, size: 20 })}`,
			ExpertArticlePageSchema,
		),
	article: (id: number) => requestBackend(`public/expert-articles/${id}`, ExpertArticleSchema),
	approveArticle: (id: number, version: number | null | undefined) =>
		requestBackend(`moderation/knowledge-base/articles/${id}/approve`, ExpertArticleSchema, send("POST", { version })),
	rejectArticle: (id: number, version: number | null | undefined, reason: string) =>
		requestBackend(
			`moderation/knowledge-base/articles/${id}/reject`,
			ExpertArticleSchema,
			send("POST", { version, reason }),
		),
	withdrawArticle: (id: number) =>
		requestBackend(`moderation/knowledge-base/articles/${id}/withdraw`, ExpertArticleSchema, { method: "POST" }),
};

const MODERATION_ERRORS: Record<string, string> = {
	MODERATION_NO_OPEN_REPORT: "Nội dung này không còn báo cáo nào đang mở.",
	MODERATION_CONTENT_CHANGED: "Nội dung vừa được tác giả sửa. Vui lòng tải lại để xem bản mới rồi quyết định.",
	MODERATION_DECISION_INVALID: "Quyết định này không áp dụng được với trạng thái hiện tại của nội dung.",
	MODERATION_SANCTION_NOT_ALLOWED: "Biện pháp với tác giả không hợp lệ cho quyết định này.",
	MODERATION_RESTORE_INVALID: "Không thể hoàn tác quyết định này.",
	ARTICLE_KB_REVIEW_INVALID: "Bài viết đã thay đổi hoặc không còn chờ duyệt. Vui lòng tải lại.",
};

export function moderationErrorMessage(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code && MODERATION_ERRORS[error.code]) return MODERATION_ERRORS[error.code];
		if (error.status === 403) return "Tài khoản không có quyền kiểm duyệt.";
		return error.message;
	}
	return "Không thể kết nối FPT-Film. Vui lòng thử lại.";
}

export const TARGET_LABELS: Record<string, string> = {
	PHOTO_FEED_POST: "Bài Photo Feed",
	PHOTO_FEED_COMMENT: "Bình luận Photo Feed",
	LAB_REVIEW: "Đánh giá Film Lab",
	FORUM_THREAD: "Chủ đề forum",
	FORUM_ANSWER: "Câu trả lời forum",
	CONSIGNMENT_LISTING: "Tin ký gửi",
};

export const VIOLATION_LABELS: Record<string, string> = {
	SPAM: "Spam, quảng cáo",
	FRAUD: "Lừa đảo",
	INAPPROPRIATE_CONTENT: "Nội dung không phù hợp",
	MISINFORMATION: "Thông tin sai lệch",
	COPYRIGHT_INFRINGEMENT: "Vi phạm bản quyền",
	OTHER: "Lý do khác",
};

export const DECISION_LABELS: Record<string, string> = {
	KEEP: "Giữ nội dung",
	HIDE: "Ẩn nội dung",
	REMOVE: "Gỡ nội dung",
	RESTORE: "Khôi phục",
};

export const SANCTION_LABELS: Record<string, string> = {
	NONE: "Không áp dụng",
	WARNING: "Cảnh cáo",
	LOCK_7_DAYS: "Khoá 7 ngày",
	LOCK_30_DAYS: "Khoá 30 ngày",
};

export const CONTENT_STATUS_LABELS: Record<string, string> = {
	VISIBLE: "Đang hiển thị",
	HIDDEN: "Đang ẩn",
	REMOVED: "Đã gỡ",
};

export const ARTICLE_CATEGORY_LABELS: Record<string, string> = {
	TUTORIAL: "Hướng dẫn",
	FILM_REVIEW: "Đánh giá phim",
	CAMERA_REVIEW: "Đánh giá máy ảnh",
	LENS_REVIEW: "Đánh giá ống kính",
};

export const KB_STATUS_LABELS: Record<string, string> = {
	NOT_SUBMITTED: "Chưa đề xuất",
	PENDING_REVIEW: "Chờ duyệt",
	APPROVED: "Trong Knowledge Base",
	REJECTED: "Bị từ chối",
	WITHDRAWN: "Đã rút khỏi Knowledge Base",
};
