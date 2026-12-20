import { z } from "zod";
import { createPageResponseSchema } from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import { ExpertArticlePageSchema, ExpertArticleSchema } from "@/lib/moderation-api";
import { readPublic } from "@/lib/feed-api";
import { PhotographerApiError, requestBackend } from "@/lib/photographer-api";

export const ARTICLE_TITLE_MIN = 10;
export const ARTICLE_TITLE_MAX = 200;
export const ARTICLE_CONTENT_MIN = 100;
export const ARTICLE_CONTENT_MAX = 30_000;
export const EXPERIENCE_MIN = 50;
export const EXPERIENCE_MAX = 2000;
export const PORTFOLIO_MAX_LINKS = 3;
export const PORTFOLIO_MAX_CHARS = 500;
export const ARTICLE_CATEGORIES = ["TUTORIAL", "FILM_REVIEW", "CAMERA_REVIEW", "LENS_REVIEW"] as const;
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export const ExpertApplicationSchema = z.object({
	id: z.number().int(),
	status: z.enum(["PENDING_REVIEW", "APPROVED", "REJECTED"]),
	portfolioUrls: z.array(z.string()).nullish().transform((urls) => urls ?? []),
	experienceSummary: z.string().nullish(),
	rejectionReason: z.string().nullish(),
	reviewedAt: z.string().nullish(),
	createdAt: z.string(),
	applicant: z
		.object({
			accountId: z.number().int().nullish(),
			displayName: z.string().nullish(),
			email: z.string().nullish(),
			accountCreatedAt: z.string().nullish(),
			closedOrderCount: z.number().int().nullish(),
		})
		.nullish(),
});
export const ExpertApplicationPageSchema = createPageResponseSchema(ExpertApplicationSchema);
export type ExpertApplication = z.infer<typeof ExpertApplicationSchema>;

const send = (method: "POST" | "PUT", body: unknown): RequestInit => ({
	method,
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

export type ArticleDraft = { title: string; category: ArticleCategory; content: string };

export const expertQueryKeys = {
	myApplication: ["expert", "my-application"] as const,
	myArticles: (page: number) => ["expert", "my-articles", page] as const,
	publicArticles: (params: Record<string, string | number | undefined>) => ["public", "expert-articles", params] as const,
	adminApplications: (status: string, page: number) => ["admin", "expert-applications", status, page] as const,
};

export const expertApi = {
	/** null: the user has never applied. */
	myApplication: async (): Promise<ExpertApplication | null> => {
		try {
			return await requestBackend("me/expert-application", ExpertApplicationSchema);
		} catch (cause) {
			if (cause instanceof PhotographerApiError && cause.status === 404) return null;
			throw cause;
		}
	},
	submitApplication: (payload: { portfolioUrls: string[]; experienceSummary: string }) =>
		requestBackend("expert-applications", ExpertApplicationSchema, send("POST", payload)),
	myArticles: (page = 0) =>
		requestBackend(`me/expert-articles${buildQuery({ page, size: 20 })}`, ExpertArticlePageSchema),
	article: (id: number) => requestBackend(`public/expert-articles/${id}`, ExpertArticleSchema),
	createArticle: (draft: ArticleDraft) => requestBackend("expert-articles", ExpertArticleSchema, send("POST", draft)),
	updateArticle: (id: number, draft: ArticleDraft) =>
		requestBackend(`expert-articles/${id}`, ExpertArticleSchema, send("PUT", draft)),
	removeArticle: (id: number) => requestBackend(`expert-articles/${id}`, z.unknown(), { method: "DELETE" }),
	submitToKnowledgeBase: (id: number) =>
		requestBackend(`expert-articles/${id}/knowledge-base-submission`, ExpertArticleSchema, { method: "POST" }),
	publicArticles: (params: { category?: string; q?: string; page?: number; size?: number }, guest = false) =>
		readPublic(`expert-articles${buildQuery({ page: 0, size: 10, ...params })}`, ExpertArticlePageSchema, guest),
	adminApplications: (status: string, page = 0) =>
		requestBackend(
			`admin/expert-applications${buildQuery({ status: status || undefined, page, size: 20 })}`,
			ExpertApplicationPageSchema,
		),
	adminApplication: (id: number) => requestBackend(`admin/expert-applications/${id}`, ExpertApplicationSchema),
	approveApplication: (id: number) =>
		requestBackend(`admin/expert-applications/${id}/approve`, ExpertApplicationSchema, { method: "POST" }),
	rejectApplication: (id: number, reason: string) =>
		requestBackend(`admin/expert-applications/${id}/reject`, ExpertApplicationSchema, send("POST", { reason })),
};

const EXPERT_ERRORS: Record<string, string> = {
	EXPERT_APPLICATION_PENDING_EXISTS: "Bạn đang có một hồ sơ chờ duyệt.",
	EXPERT_ALREADY_GRANTED: "Tài khoản đã là Expert.",
	EXPERT_APPLICATION_ALREADY_DECIDED: "Hồ sơ này đã được xử lý. Vui lòng tải lại.",
	ARTICLE_KB_SUBMISSION_INVALID: "Bài phải đang công khai và chưa chờ duyệt hoặc đã ở trong Knowledge Base.",
};

export function expertErrorMessage(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code && EXPERT_ERRORS[error.code]) return EXPERT_ERRORS[error.code];
		if (error.status === 403) return "Tài khoản không có quyền thực hiện thao tác này.";
		if (error.status === 404) return "Không tìm thấy dữ liệu, hoặc bài đã bị gỡ.";
		return error.message;
	}
	return "Không thể kết nối FPT-Film. Vui lòng thử lại.";
}

/** Validates 1–3 http(s) links whose total length stays within the backend limit. */
export function validatePortfolioUrls(urls: string[]) {
	if (urls.length < 1) return "Cần ít nhất một liên kết portfolio.";
	if (urls.length > PORTFOLIO_MAX_LINKS) return `Tối đa ${PORTFOLIO_MAX_LINKS} liên kết.`;
	if (urls.some((url) => !/^https?:\/\/\S+$/i.test(url))) return "Mỗi liên kết cần bắt đầu bằng http:// hoặc https://.";
	if (urls.join("").length > PORTFOLIO_MAX_CHARS) return `Tổng độ dài các liên kết tối đa ${PORTFOLIO_MAX_CHARS} ký tự.`;
	return null;
}

export function validateArticleDraft(draft: ArticleDraft) {
	const title = draft.title.trim().length;
	const content = draft.content.trim().length;
	if (title < ARTICLE_TITLE_MIN || title > ARTICLE_TITLE_MAX) return `Tiêu đề cần ${ARTICLE_TITLE_MIN}–${ARTICLE_TITLE_MAX} ký tự.`;
	if (content < ARTICLE_CONTENT_MIN || content > ARTICLE_CONTENT_MAX) {
		return `Nội dung cần ${ARTICLE_CONTENT_MIN}–${ARTICLE_CONTENT_MAX.toLocaleString("vi-VN")} ký tự.`;
	}
	return null;
}
