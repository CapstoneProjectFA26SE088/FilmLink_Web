import { z } from "zod";
import { CommunityPhotoSchema, createPageResponseSchema } from "@/lib/api-schemas";
import { FEED_IMAGES_MAX } from "@/lib/feed-images";
import { buildQuery } from "@/lib/format";
import { PhotographerApiError, parseApiPayload, requestBackend } from "@/lib/photographer-api";

export const CAPTION_MAX = 2000;
export const COMMENT_MAX = 1000;
export const FILM_TEXT_MAX = 100;

const FeedAuthorSchema = z.object({
	displayName: z.string().nullish(),
	avatarUrl: z.string().nullish(),
	role: z.string().nullish(),
});

export const FeedPostSchema = z.object({
	id: z.number().int(),
	labPost: z.boolean().nullish(),
	author: FeedAuthorSchema.nullish(),
	lab: z.object({ id: z.number().int(), name: z.string().nullish() }).nullish(),
	caption: z.string().nullish(),
	filmStock: z.object({ id: z.number().int(), name: z.string().nullish() }).nullish(),
	filmStockNameText: z.string().nullish(),
	camera: z.string().nullish(),
	images: z.array(CommunityPhotoSchema).nullish().transform((images) => images ?? []),
	likeCount: z.number().int().nullish().transform((count) => count ?? 0),
	commentCount: z.number().int().nullish().transform((count) => count ?? 0),
	likedByMe: z.boolean().nullish(),
	status: z.string().nullish(),
	createdAt: z.string(),
	updatedAt: z.string().nullish(),
	editable: z.boolean().nullish(),
});
export const FeedPostPageSchema = createPageResponseSchema(FeedPostSchema);

export const FeedCommentSchema = z.object({
	id: z.number().int(),
	author: FeedAuthorSchema.nullish(),
	content: z.string(),
	createdAt: z.string(),
	/** The caller wrote the comment or owns the post. */
	deletable: z.boolean().nullish(),
	/** Written by the caller. Absent on backends without CD-08, which keeps "Sửa" hidden there. */
	editable: z.boolean().nullish(),
	updatedAt: z.string().nullish(),
});
export const FeedCommentPageSchema = createPageResponseSchema(FeedCommentSchema);
const FeedLikeSchema = z.object({ likeCount: z.number().int(), likedByMe: z.boolean() });

export type FeedPost = z.infer<typeof FeedPostSchema>;
export type FeedComment = z.infer<typeof FeedCommentSchema>;
export type FeedCommentPage = z.infer<typeof FeedCommentPageSchema>;
export type FeedPostDraft = {
	caption: string;
	filmStockId?: number | null;
	filmStockNameText?: string | null;
	camera?: string | null;
};

const json = (method: "POST" | "PUT", body: unknown): RequestInit => ({
	method,
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

/** Only one of filmStockId / filmStockNameText may be sent; empty strings become null. */
function draftBody(draft: FeedPostDraft) {
	const text = draft.filmStockNameText?.trim() || null;
	return {
		caption: draft.caption.trim() || null,
		filmStockId: draft.filmStockId ?? null,
		filmStockNameText: draft.filmStockId ? null : text,
		camera: draft.camera?.trim() || null,
	};
}

/**
 * Public reads: signed-in users go through the authenticated proxy so `likedByMe` and
 * `editable` are filled in; guests use the anonymous `/api/public` proxy.
 */
export async function readPublic<T>(path: string, schema: z.ZodType<T>, guest: boolean): Promise<T> {
	if (!guest) return requestBackend(`public/${path}`, schema);
	const response = await fetch(`/api/public/${path}`, { cache: "no-store" });
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
		throw new PhotographerApiError(response.status, body.message || "Không thể tải dữ liệu.", body.errorCode);
	}
	return parseApiPayload(schema, await response.json(), path);
}

export const feedQueryKeys = {
	all: ["feed"] as const,
	list: (params: Record<string, string | number | undefined>) => ["feed", "list", params] as const,
	post: (postId: number) => ["feed", "post", postId] as const,
	allComments: ["feed", "comments"] as const,
	comments: (postId: number) => ["feed", "comments", postId] as const,
	mine: ["feed", "mine"] as const,
	lab: (labId: number) => ["feed", "lab", labId] as const,
};

export const feedApi = {
	posts: (params: { type?: "LAB" | "USER"; filmStockId?: number; filmLabId?: number; page?: number }, guest = false) =>
		readPublic(`feed/posts${buildQuery({ size: 10, sort: "createdAt,desc", page: 0, ...params })}`, FeedPostPageSchema, guest),
	labPosts: (labId: number, page = 0) =>
		requestBackend(
			`public/film-labs/${labId}/posts${buildQuery({ page, size: 6, sort: "createdAt,desc" })}`,
			FeedPostPageSchema,
		),
	myPosts: (page = 0) =>
		requestBackend(`me/feed/posts${buildQuery({ page, size: 10, sort: "createdAt,desc" })}`, FeedPostPageSchema),
	post: (postId: number, guest = false) => readPublic(`feed/posts/${postId}`, FeedPostSchema, guest),
	comments: (postId: number, page = 0, guest = false) =>
		readPublic(`feed/posts/${postId}/comments${buildQuery({ page, size: 20, sort: "createdAt,asc" })}`, FeedCommentPageSchema, guest),
	createPost: (draft: FeedPostDraft, images: File[]) => {
		const form = new FormData();
		form.append("data", new Blob([JSON.stringify(draftBody(draft))], { type: "application/json" }), "data.json");
		for (const image of images) form.append("images", image, image.name);
		return requestBackend("feed/posts", FeedPostSchema, { method: "POST", body: form });
	},
	updatePost: (postId: number, draft: FeedPostDraft) =>
		requestBackend(`feed/posts/${postId}`, FeedPostSchema, json("PUT", draftBody(draft))),
	removePost: (postId: number) => requestBackend(`feed/posts/${postId}`, z.unknown(), { method: "DELETE" }),
	like: (postId: number) => requestBackend(`feed/posts/${postId}/like`, FeedLikeSchema, { method: "PUT" }),
	unlike: (postId: number) => requestBackend(`feed/posts/${postId}/like`, FeedLikeSchema, { method: "DELETE" }),
	addComment: (postId: number, content: string) =>
		requestBackend(`feed/posts/${postId}/comments`, FeedCommentSchema, json("POST", { content })),
	updateComment: (commentId: number, content: string) =>
		requestBackend(`feed/comments/${commentId}`, FeedCommentSchema, json("PUT", { content })),
	removeComment: (commentId: number) => requestBackend(`feed/comments/${commentId}`, z.unknown(), { method: "DELETE" }),
};

/** The post was removed or hidden, or never existed. */
export function isFeedPostMissing(error: unknown) {
	return error instanceof PhotographerApiError && error.status === 404;
}

const FEED_ERRORS: Record<string, string> = {
	FEED_IMAGE_COUNT_INVALID: `Bài đăng cần 1–${FEED_IMAGES_MAX} ảnh.`,
	FEED_FILM_STOCK_CONFLICT: "Chỉ chọn loại phim có sẵn hoặc nhập tên phim, không chọn cả hai.",
	FEED_COMMENT_NOT_VISIBLE: "Bình luận đã bị ẩn hoặc gỡ nên không sửa được.",
	FEED_POST_NOT_VISIBLE: "Bài đang bị ẩn hoặc đã bị gỡ.",
};

export function feedErrorMessage(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code && FEED_ERRORS[error.code]) return FEED_ERRORS[error.code];
		if (error.status === 401) return "Vui lòng đăng nhập để tiếp tục.";
		if (error.status === 403) return "Tài khoản đang bị hạn chế, chưa thể đăng hoặc bình luận.";
		if (error.status === 404) return "Bài viết không còn tồn tại.";
		return error.message;
	}
	return "Không thể kết nối FPT-Film. Vui lòng thử lại.";
}

export function feedCommentErrorMessage(error: unknown) {
	if (error instanceof PhotographerApiError && error.status === 404) return "Bình luận hoặc bài viết này không còn nữa.";
	if (error instanceof PhotographerApiError && error.code === "FEED_POST_NOT_VISIBLE") return "Bài đã bị ẩn hoặc gỡ nên không bình luận được.";
	return feedErrorMessage(error);
}

export function feedFilmLabel(post: FeedPost) {
	return post.filmStock?.name ?? post.filmStockNameText ?? null;
}
