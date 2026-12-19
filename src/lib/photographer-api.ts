import { z } from "zod";
import {
	ArchiveRollSchema,
	ArchiveSummaryPageSchema,
	CancellationQuoteSchema,
	CatalogItemSchema,
	ChatAnswerSchema,
	ChatMessagePageSchema,
	CreateOrderResponseSchema,
	FilmLabSchema,
	FilmLabSummaryPageSchema,
	FilmStockSchema,
	FilmSimulationResponseSchema,
	FilmLabComparisonSchema,
	AddressSuggestionSchema,
	GeocodeSchema,
	LabRecommendationResponseSchema,
	ImageAnalysisSchema,
	LabRecommendationCriteriaSchema,
	LabReviewPageSchema,
	SimilarImageSchema,
	LabReviewSchema,
	LabReviewSummarySchema,
	MyContentReportPageSchema,
	MyContentReportSchema,
	ReportTargetTypeSchema,
	ViolationTypeSchema,
	NegativeConversionPageSchema,
	NegativeConversionSchema,
	OrderDetailSchema,
	OrderPaymentRecordSchema,
	OrderQuoteSchema,
	OrderSummaryPageSchema,
	PaymentLinkSchema,
	PaymentReturnSchema,
	ScanPrintProfileRangesResponseSchema,
	ScanPrintProfileResponseSchema,
	ServiceOrderPaymentSchema,
	SimulationFilmStockSchema,
	SimulationFormatPresetSchema,
	VnpaySandboxUrlSchema,
} from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import type { ScheduleChangeChoice } from "@/lib/schedule-change";
import type { ProfileSource, ScanPrintProfile } from "@/lib/scan-print-profile";

export type PageResponse<T> = {
	content: T[];
	page: number;
	size: number;
	totalElements: number;
	totalPages: number;
	hasNext: boolean;
};

export type CatalogItem = z.infer<typeof CatalogItemSchema>;
export type FilmStock = z.infer<typeof FilmStockSchema>;
export type CatalogRef = Pick<CatalogItem, "id" | "code" | "displayName">;
export type ScanOption = { id: number; resolutionLabel: string; priceVnd: number };
export type ServicePackage = {
	id: number;
	packageName: string;
	serviceType: CatalogRef;
	filmProcess: CatalogRef;
	filmFormat: CatalogRef;
	priceVnd: number;
	turnaroundDays: number;
	pushPullAvailable: boolean;
	pushPullSurchargePerStopVnd: number;
	scanOptions: ScanOption[];
};
export type FilmLabSummary = z.infer<typeof FilmLabSummarySchema>;
export type FilmLab = z.infer<typeof FilmLabSchema>;

export type OrderPayment = z.infer<typeof OrderPaymentRecordSchema>;
export type PaymentLink = z.infer<typeof PaymentLinkSchema>;
export type PaymentReturn = z.infer<typeof PaymentReturnSchema>;
export type ServiceOrderPayment = z.infer<typeof ServiceOrderPaymentSchema>;
export type OrderStatus = z.infer<typeof OrderSummarySchema>["status"];
export type OrderSummary = z.infer<typeof OrderSummarySchema>;
export type FilmRoll = z.infer<typeof OrderDetailSchema>["rolls"][number];
export type OrderDetail = z.infer<typeof OrderDetailSchema>;

export type RollDraft = {
	filmStockId: number | null;
	filmStockNameText: string | null;
	filmFormatId: number;
	exposureCount: number;
	shootingIso: number | null;
	servicePackageId: number;
	servicePackageScanOptionId: number | null;
	pushPullStops: number;
};
export type ScanPrintProfileSuggestion = z.infer<typeof ScanPrintProfileResponseSchema>;
export type ScanPrintProfileRanges = z.infer<typeof ScanPrintProfileRangesResponseSchema>;
export type PrintLineDraftInput = {
	printSizeId: number;
	quantity: number;
	rollSequence: number | null;
};
export type ConfirmedProfileInput = {
	profile: ScanPrintProfile;
	source: ProfileSource;
};
export type OrderPaymentMethod = "PAY_AT_LAB" | "ONLINE";
export type OrderPayload = {
	idempotencyKey: string | null;
	filmLabId: number;
	serviceTier: "STANDARD";
	filmHandoverMethod: "SELF_DROP_OFF" | "PICKUP";
	paymentMethod: OrderPaymentMethod;
	specialRequest: string | null;
	customerAddressLine: string | null;
	customerDistrict: string | null;
	customerProvince: string | null;
	customerPhone: string | null;
	pickupWindowStartAt: string | null;
	pickupWindowEndAt: string | null;
	rolls: RollDraft[];
	printLines?: PrintLineDraftInput[] | null;
	profile?: ConfirmedProfileInput | null;
};
export type OrderQuote = z.infer<typeof OrderQuoteSchema>;
export type CancellationQuote = z.infer<typeof CancellationQuoteSchema>;

export type ArchiveSummary = z.infer<typeof ArchiveSummarySchema>;
export type ArchiveRoll = z.infer<typeof ArchiveRollSchema>;
export type SimulationFormatPreset = z.infer<typeof SimulationFormatPresetSchema>;
export type SimulationFilmStock = z.infer<typeof SimulationFilmStockSchema>;
export type FilmSimulation = z.infer<typeof FilmSimulationResponseSchema>;
export type NegativeConversion = z.infer<typeof NegativeConversionSchema>;
export type NegativeFilmType = NegativeConversion["filmType"];
export type LabRecommendations = z.infer<typeof LabRecommendationResponseSchema>;
export type FilmLabComparison = z.infer<typeof FilmLabComparisonSchema>;
export type LabReview = z.infer<typeof LabReviewSchema>;
export type LabReviewSummary = z.infer<typeof LabReviewSummarySchema>;
export type LabReviewDraft = { rating: number; content: string; photos: File[]; keepPhotoIds?: number[] };
export type ReportTargetType = z.infer<typeof ReportTargetTypeSchema>;
export type ViolationType = z.infer<typeof ViolationTypeSchema>;
export type MyContentReport = z.infer<typeof MyContentReportSchema>;
export type ImageAnalysis = z.infer<typeof ImageAnalysisSchema>;
export type SimilarImage = z.infer<typeof SimilarImageSchema>;
export type LabRecommendationCriteria = z.infer<typeof LabRecommendationCriteriaSchema>;
export type Geocode = z.infer<typeof GeocodeSchema>;
export type AddressSuggestion = z.infer<typeof AddressSuggestionSchema>;
export type Citation = { articleId: number; title: string };
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type ChatAnswer = z.infer<typeof ChatAnswerSchema>;

import type {
	ArchiveSummarySchema,
	ChatMessageSchema,
	FilmLabSummarySchema,
	OrderSummarySchema,
} from "@/lib/api-schemas";

export class PhotographerApiError extends Error {
	constructor(public status: number, message: string, public code?: string) {
		super(message);
	}
}

export async function fetchBackendWithRetry(path: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
	if (response.status !== 401) return response;
	await new Promise((resolve) => setTimeout(resolve, 150));
	return fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
}

export function parseApiPayload<T>(schema: z.ZodType<T>, raw: unknown, path: string): T {
	const parsed = schema.safeParse(raw);
	if (!parsed.success) {
		throw new PhotographerApiError(
			502,
			`Dữ liệu máy chủ trả về không đúng định dạng (${path}).`,
			"INVALID_API_RESPONSE",
		);
	}
	return parsed.data;
}

export async function requestBackend<T>(
	path: string,
	schema: z.ZodType<T>,
	init?: RequestInit,
	fallbackError = "Không thể xử lý yêu cầu.",
): Promise<T> {
	const response = await fetchBackendWithRetry(path, init);
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
		throw new PhotographerApiError(response.status, body.message || fallbackError, body.errorCode);
	}
	if (response.status === 204) return undefined as T;
	const raw: unknown = await response.json();
	return parseApiPayload(schema, raw, path);
}

const request = requestBackend;

const json = (body: unknown): RequestInit => ({
	method: "POST",
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
});

const query = buildQuery;

export type { ScheduleChangeChoice };

/** Answer endpoint may reply 2xx with an empty body, so it is parsed leniently. */
async function answerScheduleChange(
	orderId: number,
	changeId: number,
	payload: { choice: ScheduleChangeChoice; note?: string },
) {
	const response = await fetchBackendWithRetry(`orders/${orderId}/schedule-changes/${changeId}/answer`, json(payload));
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
		throw new PhotographerApiError(response.status, body.message || "Không thể xử lý yêu cầu.", body.errorCode);
	}
}

/** Multipart body for reviews: a JSON `data` part plus optional photos. */
function reviewForm(data: Record<string, unknown>, photos: File[]) {
	const formData = new FormData();
	formData.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }), "data.json");
	for (const photo of photos) formData.append("photos", photo, photo.name);
	return formData;
}

const CatalogListSchema = z.array(CatalogItemSchema);
const FilmStockListSchema = z.array(FilmStockSchema);
const OrderPaymentListSchema = z.array(OrderPaymentRecordSchema);
const SimulationFilmStockListSchema = z.array(SimulationFilmStockSchema);

export const photographerApi = {
	answerScheduleChange,
	catalogs: () =>
		Promise.all([
			request("film-formats", CatalogListSchema),
			request("film-processes", CatalogListSchema),
			request("service-types", CatalogListSchema),
		]).then(([formats, processes, serviceTypes]) => ({ formats, processes, serviceTypes })),
	scanPrintProfileRanges: () =>
		request("ai/scan-print-profiles/ranges", ScanPrintProfileRangesResponseSchema),
	suggestScanPrintProfile: (filmLabId: number, description: string) =>
		request("ai/scan-print-profiles", ScanPrintProfileResponseSchema, json({ filmLabId, description })),
	simulationFilmStocks: () => request("ai/simulations/film-stocks", SimulationFilmStockListSchema),
	createSimulation: (payload: {
		filmStockId: number;
		formatPreset: SimulationFormatPreset;
		pushPullStops: number;
		file: File;
	}) => {
		const formData = new FormData();
		formData.append("filmStockId", String(payload.filmStockId));
		formData.append("formatPreset", payload.formatPreset);
		formData.append("pushPullStops", String(payload.pushPullStops));
		formData.append("file", payload.file, payload.file.name);
		return request("ai/simulations", FilmSimulationResponseSchema, {
			method: "POST",
			body: formData,
		});
	},
	simulation: (id: number) => request(`ai/simulations/${id}`, FilmSimulationResponseSchema),
	negativeConversions: (page = 0) =>
		request(`ai/negative-conversions${query({ page, size: 12 })}`, NegativeConversionPageSchema),
	negativeConversion: (id: number) => request(`ai/negative-conversions/${id}`, NegativeConversionSchema),
	createNegativeConversion: ({ file, filmType }: { file: File; filmType: NegativeFilmType }) => {
		const formData = new FormData();
		formData.append("filmType", filmType);
		formData.append("file", file, file.name);
		return request("ai/negative-conversions", NegativeConversionSchema, { method: "POST", body: formData });
	},
	saveNegativeConversion: (id: number, balance: { temperature: number; tint: number }) =>
		request(`ai/negative-conversions/${id}/save`, NegativeConversionSchema, json(balance)),
	labRecommendationCriteria: () => request("ai/lab-recommendations/criteria", LabRecommendationCriteriaSchema),
	imageAnalyses: (archiveRollId: number) =>
		request(`ai/image-analyses${query({ archiveRollId })}`, z.array(ImageAnalysisSchema)),
	requestImageAnalysis: (archiveRollId: number) =>
		request("ai/image-analyses", z.array(ImageAnalysisSchema), json({ archiveRollId })),
	confirmImageAnalysis: (id: number, payload: { styleTags: string[]; filmStockId: number | null }) =>
		request(`ai/image-analyses/${id}/confirmation`, ImageAnalysisSchema, {
			method: "PUT",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(payload),
		}),
	similarImages: (id: number, limit = 8) =>
		request(`ai/image-analyses/${id}/similar${query({ limit })}`, z.array(SimilarImageSchema)),
	labRecommendations: (params: Record<string, string | number | null | undefined>) =>
		request(`ai/lab-recommendations${query(params)}`, LabRecommendationResponseSchema),
	compareLabs: (ids: number[], coords?: { lat: number; lng: number } | null) =>
		request(
			`public/film-labs/compare${query({ ids: ids.join(","), lat: coords?.lat, lng: coords?.lng })}`,
			FilmLabComparisonSchema,
		),
	geocodeForward: (address: string) => request(`delivery/geocoding/forward${query({ address })}`, GeocodeSchema),
	geocodeAutocomplete: (input: string) =>
		request(`delivery/geocoding/autocomplete${query({ input })}`, z.array(AddressSuggestionSchema)),
	geocodeReverse: (lat: number, lng: number) =>
		request(`delivery/geocoding/reverse${query({ lat, lng })}`, GeocodeSchema),
	labs: (params: Record<string, string | number | null | undefined>) =>
		request(`public/film-labs${query(params)}`, FilmLabSummaryPageSchema),
	lab: (id: number) => request(`public/film-labs/${id}`, FilmLabSchema),
	filmStocks: (q: string) => request(`film-stocks${query({ q })}`, FilmStockListSchema),
	quote: (payload: OrderPayload) => request("orders/quote", OrderQuoteSchema, json(payload)),
	createOrder: (payload: OrderPayload) => request("orders", CreateOrderResponseSchema, json(payload)),
	orders: (params: Record<string, string | number | null | undefined>) =>
		request(`orders${query(params)}`, OrderSummaryPageSchema),
	orderPayments: (id: number, signal?: AbortSignal) =>
		request(`payments/by-order/${id}`, OrderPaymentListSchema, { signal }),
	order: (id: number) => request(`orders/${id}`, OrderDetailSchema),
	/** SPIKE on backend: standalone VNPay sandbox link, not tied to any order (no DB record). */
	vnpaySandboxUrl: (amountVnd: number) =>
		request("payments/vnpay/sandbox-url", VnpaySandboxUrlSchema, json({ amountVnd, locale: "vn" })),
	createOrderPaymentUrl: (id: number, returnUrl?: string) =>
		request(`payments/by-order/${id}/payment-url`, PaymentLinkSchema, json(returnUrl ? { returnUrl } : {})),
	verifyVnpayReturn: async (search: string): Promise<PaymentReturn> => {
		const normalized = search.startsWith("?") ? search : search ? `?${search}` : "";
		const response = await fetch(`/api/public/payments/vnpay/return${normalized}`, { cache: "no-store" });
		if (!response.ok) {
			const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
			throw new PhotographerApiError(response.status, body.message || "Không thể xác thực giao dịch VNPay.", body.errorCode);
		}
		const raw: unknown = await response.json();
		return parseApiPayload(PaymentReturnSchema, raw, "payments/vnpay/return");
	},
	cancelQuote: (id: number) => request(`orders/${id}/cancellation-quote`, CancellationQuoteSchema),
	cancelOrder: (id: number, reason: string) => request(`orders/${id}/cancel`, OrderDetailSchema, json({ reason })),
	confirmReceipt: (id: number) => request(`orders/${id}/confirm-receipt`, OrderDetailSchema, json({})),
	orderReview: (orderId: number) => request(`orders/${orderId}/review`, LabReviewSchema),
	createReview: (orderId: number, draft: LabReviewDraft) =>
		request(`orders/${orderId}/review`, LabReviewSchema, {
			method: "POST",
			body: reviewForm({ rating: draft.rating, content: draft.content }, draft.photos),
		}),
	updateReview: (reviewId: number, draft: LabReviewDraft) =>
		request(`reviews/${reviewId}`, LabReviewSchema, {
			method: "PUT",
			body: reviewForm(
				{
					rating: draft.rating,
					content: draft.content,
					...(draft.keepPhotoIds ? { keepPhotoIds: draft.keepPhotoIds } : {}),
				},
				draft.photos,
			),
		}),
	myReviews: (page = 0) => request(`me/reviews${query({ page, size: 10 })}`, LabReviewPageSchema),
	labReviews: (labId: number, params: { page?: number; rating?: number | null }) =>
		request(
			`public/film-labs/${labId}/reviews${query({ page: params.page ?? 0, size: 5, rating: params.rating ?? undefined })}`,
			LabReviewPageSchema,
		),
	labReviewSummary: (labId: number) => request(`public/film-labs/${labId}/reviews/summary`, LabReviewSummarySchema),
	reportContent: (payload: {
		targetType: ReportTargetType;
		targetId: number;
		violationType: ViolationType;
		description?: string;
	}) => request("content-reports", MyContentReportSchema, json(payload)),
	myReports: (page = 0) => request(`me/content-reports${query({ page, size: 10 })}`, MyContentReportPageSchema),
	archive: (page = 0) => request(`me/archive${query({ page, size: 20 })}`, ArchiveSummaryPageSchema),
	archiveRoll: (id: number) => request(`me/archive/rolls/${id}`, ArchiveRollSchema),
	ask: (question: string, sessionId?: number) =>
		request("chatbot/questions", ChatAnswerSchema, json({ question, sessionId })),
	messages: (sessionId: number, page = 0) =>
		request(`chatbot/sessions/${sessionId}/messages${query({ page, size: 100 })}`, ChatMessagePageSchema),
};

export function isPhotographerRole(role?: string) {
	return role === "PHOTOGRAPHER" || role === "PHOTOGRAPHY_EXPERT" || role === "EXPERT";
}

export function errorMessage(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
		if (error.status === 403) return "Tài khoản không có quyền thực hiện thao tác này.";
		if (error.status === 404) return "Không tìm thấy dữ liệu hoặc dữ liệu không thuộc tài khoản của bạn.";
		if (error.status === 409) return "Dữ liệu vừa thay đổi. Vui lòng tải lại rồi thử lại.";
		return error.message;
	}
	return "Không thể kết nối FPT-Film. Vui lòng thử lại.";
}

export function isSafeHttpUrl(value: string | null): value is string {
	if (!value) return false;
	try {
		const url = new URL(value);
		if (url.protocol === "https:") return true;
		if (process.env.NODE_ENV !== "production" && url.protocol === "http:") {
			return url.hostname === "localhost" || url.hostname === "127.0.0.1";
		}
		return false;
	} catch {
		return false;
	}
}

export { formatDate, formatDateOnly, formatFileSize, formatMoney, shortSha256 } from "@/lib/format";
export { orderStatusLabel, orderStatusTone } from "@/components/shared/status/labels";
