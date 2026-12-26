import { z } from "zod";
import { createPageResponseSchema } from "@/lib/api-schemas";
import { readPublic } from "@/lib/feed-api";
import { buildQuery } from "@/lib/format";
import type { ForumQuestionDraft, ForumTopic } from "@/lib/forum-rules";
import { PhotographerApiError, requestBackend } from "@/lib/photographer-api";

const ForumAuthorSchema = z.object({
	accountId: z.number().int().nullish(),
	displayName: z.string().nullish(),
	avatarUrl: z.string().nullish(),
	role: z.string().nullish(),
	expert: z.boolean().nullish(),
});

export const ForumThreadSummarySchema = z.object({
	id: z.number().int(),
	title: z.string(),
	topic: z.string(),
	excerpt: z.string().nullish(),
	author: ForumAuthorSchema.nullish(),
	answerCount: z.number().int().nonnegative(),
	hasAcceptedAnswer: z.boolean(),
	locked: z.boolean(),
	createdAt: z.string(),
	lastAnswerAt: z.string().nullish(),
	/** Chỉ có ở danh sách "câu hỏi của tôi". */
	status: z.string().nullish(),
});
export const ForumThreadSchema = ForumThreadSummarySchema.extend({
	content: z.string(),
	acceptedAnswerId: z.number().int().nullish(),
	lockedAt: z.string().nullish(),
	updatedAt: z.string().nullish(),
	/** Người xem là tác giả và còn sửa được (chưa khóa, đang hiển thị). */
	editable: z.boolean().nullish(),
	/** Người xem là tác giả. */
	deletable: z.boolean().nullish(),
});
export const ForumAnswerSchema = z.object({
	id: z.number().int(),
	author: ForumAuthorSchema.nullish(),
	content: z.string(),
	accepted: z.boolean(),
	createdAt: z.string(),
	updatedAt: z.string().nullish(),
	editable: z.boolean().nullish(),
	deletable: z.boolean().nullish(),
});
const ForumThreadPageSchema = createPageResponseSchema(ForumThreadSummarySchema);
const ForumAnswerPageSchema = createPageResponseSchema(ForumAnswerSchema);

export type ForumAuthor = z.infer<typeof ForumAuthorSchema>;
export type ForumThreadSummary = z.infer<typeof ForumThreadSummarySchema>;
export type ForumThread = z.infer<typeof ForumThreadSchema>;
export type ForumAnswer = z.infer<typeof ForumAnswerSchema>;
export type ForumAnswerPage = z.infer<typeof ForumAnswerPageSchema>;
export type ForumThreadFilter = { topic?: ForumTopic; unansweredOnly?: boolean; q?: string; page?: number; size?: number };

export const forumQueryKeys = {
	lists: ["forum", "list"] as const,
	list: (filter: ForumThreadFilter, guest: boolean) => ["forum", "list", filter, guest] as const,
	mine: ["forum", "mine"] as const,
	thread: (id: number, guest: boolean) => ["forum", "thread", id, guest] as const,
	answers: (id: number, guest: boolean) => ["forum", "answers", id, guest] as const,
};

const PAGE_SIZE = 15;

const json = (method: "POST" | "PUT", body: unknown): RequestInit => ({
	method,
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

const questionBody = (draft: ForumQuestionDraft) => ({
	title: draft.title.trim(),
	content: draft.content.trim(),
	topic: draft.topic,
});

/** UC05, UC41: đọc forum không cần đăng nhập, khách đi qua proxy công khai; mọi thao tác ghi cần đăng nhập. */
export const forumApi = {
	threads: ({ topic, unansweredOnly, q, page = 0, size = PAGE_SIZE }: ForumThreadFilter, guest = false) =>
		readPublic(
			`forum/threads${buildQuery({ topic, unansweredOnly: unansweredOnly ? "true" : undefined, q, page, size })}`,
			ForumThreadPageSchema,
			guest,
		),
	thread: (id: number, guest = false) => readPublic(`forum/threads/${id}`, ForumThreadSchema, guest),
	answers: (id: number, page = 0, guest = false) =>
		readPublic(`forum/threads/${id}/answers${buildQuery({ page, size: 20 })}`, ForumAnswerPageSchema, guest),

	myThreads: (page = 0) =>
		requestBackend(`me/forum/threads${buildQuery({ page, size: PAGE_SIZE })}`, ForumThreadPageSchema),
	createThread: (draft: ForumQuestionDraft) =>
		requestBackend("forum/threads", ForumThreadSchema, json("POST", questionBody(draft))),
	updateThread: (id: number, draft: ForumQuestionDraft) =>
		requestBackend(`forum/threads/${id}`, ForumThreadSchema, json("PUT", questionBody(draft))),
	removeThread: (id: number) => requestBackend(`forum/threads/${id}`, z.unknown(), { method: "DELETE" }),
	acceptAnswer: (threadId: number, answerId: number) =>
		requestBackend(`forum/threads/${threadId}/accepted-answer`, ForumThreadSchema, json("PUT", { answerId })),
	clearAcceptedAnswer: (threadId: number) =>
		requestBackend(`forum/threads/${threadId}/accepted-answer`, ForumThreadSchema, { method: "DELETE" }),
	createAnswer: (threadId: number, content: string) =>
		requestBackend(`forum/threads/${threadId}/answers`, ForumAnswerSchema, json("POST", { content: content.trim() })),
	updateAnswer: (id: number, content: string) =>
		requestBackend(`forum/answers/${id}`, ForumAnswerSchema, json("PUT", { content: content.trim() })),
	removeAnswer: (id: number) => requestBackend(`forum/answers/${id}`, z.unknown(), { method: "DELETE" }),
};

/** Backend chỉ nhận bài từ Photographer, chuyên gia và chủ lab. */
export function canPostInForum(role: string | null | undefined) {
	return role === "PHOTOGRAPHER" || role === "PHOTOGRAPHY_EXPERT" || role === "EXPERT" || role === "FILM_LAB_OWNER";
}

export function isForumThreadMissing(error: unknown) {
	return error instanceof PhotographerApiError && error.status === 404;
}

const FORUM_ERRORS: Record<string, string> = {
	FORUM_THREAD_NOT_FOUND: "Câu hỏi này không còn hiển thị.",
	FORUM_ANSWER_NOT_FOUND: "Câu trả lời này không còn hiển thị. Tải lại trang để xem bản mới nhất.",
	FORUM_CONTENT_NOT_VISIBLE: "Nội dung đang bị kiểm duyệt viên ẩn nên chưa sửa được.",
	FORUM_THREAD_LOCKED: "Câu hỏi vừa bị khóa nên không gửi hay sửa thêm được.",
	FORUM_ANSWER_NOT_ACCEPTABLE: "Chỉ chọn được câu trả lời đang hiển thị của người khác.",
};

export function forumErrorMessage(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code && FORUM_ERRORS[error.code]) return FORUM_ERRORS[error.code];
		if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục.";
		if (error.status === 403) return "Tài khoản này chưa được đăng bài trên diễn đàn.";
		return error.message;
	}
	return "Không kết nối được FPT-Film. Kiểm tra mạng rồi thử lại.";
}
