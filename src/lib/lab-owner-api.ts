import { z } from "zod";
import { labelsOf, ORDER_STATUS_MAP, PROCESSING_STAGE_MAP } from "@/components/shared/status/labels";
import {
	ConsignmentItemDetailSchema,
	ConsignmentItemOverviewPageSchema,
	FilmLabDefaultProfileResponseSchema,
	LabBookingSummarySchema,
	LabCustomerOrderPageSchema,
	LabCustomerPageSchema,
	LabSaleSummaryPageSchema,
	LabScheduleOrderListSchema,
	LabScheduleSchema,
	MachineIncidentSchema,
	PrintPriceListSchema,
	PrintSizeSchema,
	PriceOfferResponseSchema,
	ScanPrintProfileRangesResponseSchema,
} from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import { mergeConsignmentItemPages } from "@/lib/consignment-hub";
import type { ScheduleChange } from "@/lib/schedule-change";
import type { PaperSurface, ProfileSource, ScanPrintProfile, ScanPrintProfileRanges } from "@/lib/scan-print-profile";
export class LabOwnerApiError extends Error {
	constructor(message: string, public status: number, public details?: Record<string, unknown>) {
		super(message);
		this.name = "LabOwnerApiError";
	}
}

export async function labOwnerApi<T>(path: string, init: RequestInit = {}, schema?: z.ZodType<T>): Promise<T> {
	const headers = new Headers(init.headers);
	headers.set("accept", "application/json");
	if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has("content-type")) headers.set("content-type", "application/json");
	const response = await fetch(`/api/backend/${path.replace(/^\/+/, "")}`, { ...init, headers, cache: "no-store" });
	if (!response.ok) {
		const details = await response.json().catch(() => ({})) as Record<string, unknown>;
		throw new LabOwnerApiError(typeof details.message === "string" ? details.message : "Yêu cầu chưa thể thực hiện.", response.status, details);
	}
	if (response.status === 204) return undefined as T;
	const raw: unknown = await response.json();
	if (!schema) return raw as T;
	const parsed = schema.safeParse(raw);
	if (!parsed.success) {
		throw new LabOwnerApiError(`Dữ liệu máy chủ trả về không đúng định dạng (${path}).`, 502);
	}
	return parsed.data;
}

export type OrderStatus = "AWAITING_PAYMENT" | "AWAITING_LAB_CONFIRMATION" | "AWAITING_FILM" | "AWAITING_MACHINE_ASSIGNMENT" | "IN_PROCESSING" | "AWAITING_TOP_UP" | "READY_FOR_HANDOVER" | "DELIVERED" | "CLOSED" | "CANCELLED" | "SUSPENDED";
export type ProcessingStage = "RECEIVED" | "DEVELOPING" | "WASHING" | "DRYING" | "SCANNING" | "QC";
export type PageResponse<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number; hasNext: boolean };
export type OrderSummary = { id: number; orderCode: string; status: OrderStatus; serviceTier: string; filmHandoverMethod: string; paymentMethod: string; rollCount: number; estimatedTotalVnd: number | null; labResponseDueAt: string | null; expectedReturnAt: string | null; createdAt: string };
export type FilmRoll = { id: number; rollSequence: number; filmStockId: number | null; filmStockNameText: string | null; filmFormatId: number; filmProcessId: number; servicePackageId: number; servicePackageScanOptionId: number | null; exposureCount: number | null; shootingIso: number | null; pushPullStops: number | null; unitPriceVnd: number; scanOptionPriceVnd: number | null; pushPullSurchargeVnd: number | null; expressSurchargeVnd: number | null; status: string; previewScanCount: number | null; fullResolutionLink: string | null; scanProfile?: ScanPrintProfile["scan"] | null; scanProfileSource?: ProfileSource | null };
export type OrderPrintLine = { id: number; filmRollId: number | null; rollSequence: number | null; printSizeId: number; code: string | null; displayName: string | null; widthMm: number | null; heightMm: number | null; quantity: number; unitPriceVnd: number; amountVnd: number; billable: boolean; printProfile: { brightness: number; cyan: number; magenta: number; yellow: number; paperSurface: PaperSurface | null } | null; printProfileSource: ProfileSource | null };
export type StageRecord = { id?: number; stage: ProcessingStage; note?: string | null; recordedAt?: string; createdAt?: string };
export type FilmHandover = { id: number; handoverPoint: string; rollCount: number; note: string | null; performedByAccountId: number; performedByName: string; occurredAt: string; photos: { id: number; displayOrder: number; url: string }[] };
export type OrderDetail = OrderSummary & { specialRequest: string | null; customerAddressLine: string | null; customerDistrict: string | null; customerProvince: string | null; customerPhone: string | null; pickupWindowStartAt: string | null; pickupWindowEndAt: string | null; finalTotalVnd: number | null; printLines?: OrderPrintLine[]; printSubtotalVnd?: number; outstandingVnd?: number | null; filmReturnPending?: boolean; priceLockedAt: string | null; promisedReturnAt: string | null; acceptedAt: string | null; deliveredAt: string | null; photographer: { id?: number; accountId?: number; fullName?: string; phoneNumber?: string } | null; rolls: FilmRoll[]; handovers: FilmHandover[]; stages: StageRecord[]; keepNegativesAtLab: boolean; scheduleChanges?: ScheduleChange[] };

const MachineIncidentListSchema = z.array(MachineIncidentSchema);
const LabBookingListSchema = z.array(LabBookingSummarySchema);
const PrintSizeListSchema = z.array(PrintSizeSchema);

export function fetchMachineIncidents(machineId: number, openOnly = false) {
	return labOwnerApi<MachineIncident[]>(
		`film-labs/me/machines/${machineId}/incidents?openOnly=${openOnly}`,
		{},
		MachineIncidentListSchema,
	);
}

export type LabSchedule = z.infer<typeof LabScheduleSchema>;
export type LabScheduleFilter = { machineType?: string; filmProcessId?: string; filmFormatId?: string };

/** UC73: công suất từng ngày, tối đa 14 ngày kể từ `from`. */
export function fetchLabSchedule(from: string, days: number, filter: LabScheduleFilter, signal?: AbortSignal) {
	return labOwnerApi(`film-labs/me/schedule${buildQuery({ from, days, ...filter })}`, { signal }, LabScheduleSchema);
}
/** UC73: các đơn được xếp vào một ngày, Express trước. */
export function fetchLabScheduleOrders(date: string, filter: LabScheduleFilter, signal?: AbortSignal) {
	return labOwnerApi(`film-labs/me/schedule/${date}${buildQuery(filter)}`, { signal }, LabScheduleOrderListSchema);
}

export type LabCustomer = z.infer<typeof LabCustomerPageSchema>["content"][number];

/** UC14: khách có ít nhất một đơn tại lab, đơn gần nhất trước. `q` từ 2 ký tự: tên khách hoặc mã đơn. */
export function fetchLabCustomers(q: string, page: number, size: number, signal?: AbortSignal) {
	return labOwnerApi(`lab/customers${buildQuery({ q, page, size })}`, { signal }, LabCustomerPageSchema);
}
export function fetchLabCustomerOrders(accountId: number, page: number, size: number, signal?: AbortSignal) {
	return labOwnerApi(`lab/customers/${accountId}/orders${buildQuery({ page, size })}`, { signal }, LabCustomerOrderPageSchema);
}

export type LabBookingSummary = z.infer<typeof LabBookingSummarySchema>;
export type PendingConsignmentOffer = { id: number; roundNumber: number; offeredByParty: string; priceVnd: number; justification: string; responseDueAt: string };
export type ConsignmentListingBrief = { id: number; status: string; priceVnd: number };
export type LabConsignmentItemOverview = z.infer<typeof ConsignmentItemOverviewPageSchema>["content"][number];
export type LabConsignmentItemDetail = z.infer<typeof ConsignmentItemDetailSchema>;
export type LabSaleSummary = z.infer<typeof LabSaleSummaryPageSchema>["content"][number];
export type LabConsignmentSettings = {
	filmLabId: number;
	isAcceptingConsignments: boolean;
	consignmentFeeRate: number | null;
	slotMinutes: number;
	appointmentsPerSlot: number;
	updatedAt: string;
};

export function fetchLabConsignmentBookings(date?: string, status?: string) {
	return labOwnerApi<LabBookingSummary[]>(
		`lab/consignments/bookings${buildQuery({ date, status })}`,
		{},
		LabBookingListSchema,
	);
}
export function checkInLabConsignmentBooking(bookingId: number) {
	return labOwnerApi<unknown>(`lab/consignments/bookings/${bookingId}/check-in`, { method: "POST" });
}
export function fetchLabConsignmentItems(status?: string, page = 0, size = 20) {
	return labOwnerApi<PageResponse<LabConsignmentItemOverview>>(
		`lab/consignments/items${buildQuery({ status, page, size })}`,
		{},
		ConsignmentItemOverviewPageSchema,
	);
}
export async function fetchLabConsignmentItemsByStatuses(
	statuses: readonly string[],
	size = 50,
): Promise<LabConsignmentItemOverview[]> {
	if (statuses.length === 0) {
		const page = await fetchLabConsignmentItems(undefined, 0, size);
		return mergeConsignmentItemPages([page]);
	}
	const pages = await Promise.all(
		statuses.map((status) => fetchLabConsignmentItems(status, 0, size)),
	);
	return mergeConsignmentItemPages(pages);
}
export function fetchLabConsignmentItem(itemId: number) {
	return labOwnerApi<LabConsignmentItemDetail>(
		`lab/consignments/items/${itemId}`,
		{},
		ConsignmentItemDetailSchema,
	);
}
export function recordLabConditionReport(itemId: number, body: FormData) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/condition-report`, { method: "POST", body });
}
export function createLabInitialOffer(itemId: number, payload: { priceVnd: number; justification: string }) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/offers`, { method: "POST", body: JSON.stringify(payload) });
}
export function acceptLabOffer(offerId: number) {
	return labOwnerApi(`lab/consignments/offers/${offerId}/accept`, { method: "POST", body: "{}" }, PriceOfferResponseSchema);
}
export function counterLabOffer(offerId: number, payload: { priceVnd: number; justification: string }) {
	return labOwnerApi(`lab/consignments/offers/${offerId}/counter`, { method: "POST", body: JSON.stringify(payload) }, PriceOfferResponseSchema);
}
export function rejectLabOffer(offerId: number, reason?: string) {
	return labOwnerApi(`lab/consignments/offers/${offerId}/reject`, { method: "POST", body: JSON.stringify(reason ? { reason } : {}) }, PriceOfferResponseSchema);
}
/** The seller picked the item back up at the lab (AWAITING_COLLECTION → COLLECTED). */
export function markLabItemCollected(itemId: number) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/collect`, { method: "POST", body: "{}" });
}
export function publishLabListing(itemId: number, payload: { title: string; description: string; isPickupAtLab: boolean; isDeliveryAvailable: boolean }) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/listing`, { method: "POST", body: JSON.stringify(payload) });
}
export function fetchLabConsignmentSales(status?: string, page = 0, size = 20) {
	return labOwnerApi<PageResponse<LabSaleSummary>>(
		`lab/consignments/sales${buildQuery({ status, page, size })}`,
		{},
		LabSaleSummaryPageSchema,
	);
}
export function recordLabSaleHandover(saleId: number, body: FormData) {
	return labOwnerApi<unknown>(`lab/consignments/sales/${saleId}/handover`, { method: "POST", body });
}
export function fetchLabConsignmentSettings() {
	return labOwnerApi<LabConsignmentSettings>("film-labs/me/consignment-settings");
}
export function updateLabConsignmentSettings(payload: { isAcceptingConsignments: boolean; consignmentFeeRate: number; slotMinutes: number; appointmentsPerSlot: number }) {
	return labOwnerApi<LabConsignmentSettings>("film-labs/me/consignment-settings", { method: "PUT", body: JSON.stringify(payload) });
}

export type PrintSizeOption = z.infer<typeof PrintSizeSchema>;
export type LabPrintPriceTier = { minQuantity: number; unitPriceVnd: number };
export type LabPrintSizePrice = { printSizeId: number; code: string; displayName: string; tiers: LabPrintPriceTier[] };
export type LabPrintPriceList = z.infer<typeof PrintPriceListSchema>;
export type LabDefaultProfileResponse = z.infer<typeof FilmLabDefaultProfileResponseSchema>;

export function fetchActivePrintSizes() {
	return labOwnerApi<PrintSizeOption[]>("print-sizes", {}, PrintSizeListSchema);
}
export function fetchMyPrintPrices() {
	return labOwnerApi<LabPrintPriceList>("film-labs/me/print-prices", {}, PrintPriceListSchema);
}
export function replaceMyPrintPrices(payload: { sizes: { printSizeId: number; tiers: { minQuantity: number; unitPriceVnd: number }[] }[] }) {
	return labOwnerApi<LabPrintPriceList>(
		"film-labs/me/print-prices",
		{ method: "PUT", body: JSON.stringify(payload) },
		PrintPriceListSchema,
	);
}
export function fetchScanPrintProfileRanges() {
	return labOwnerApi<ScanPrintProfileRanges>(
		"ai/scan-print-profiles/ranges",
		{},
		ScanPrintProfileRangesResponseSchema,
	);
}
export function fetchMyDefaultProfile() {
	return labOwnerApi<LabDefaultProfileResponse>(
		"film-labs/me/default-profile",
		{},
		FilmLabDefaultProfileResponseSchema,
	);
}
export function updateMyDefaultProfile(profile: ScanPrintProfile) {
	return labOwnerApi<LabDefaultProfileResponse>(
		"film-labs/me/default-profile",
		{ method: "PUT", body: JSON.stringify(profile) },
		FilmLabDefaultProfileResponseSchema,
	);
}
export type ScheduleProposal = { feasible: boolean; infeasibleReason: string | null; promisedReturnAt: string | null; tierCommitmentAt: string | null; allocations: { workDate: string; filmProcessId: number; filmFormatId: number; rollCount: number }[] };
export type ScanFile = { id: number; frameNumber: number; widthPx: number; heightPx: number; sizeBytes: number; url: string; createdAt: string };

export type MachineHour = { dayOfWeek: number; closed: boolean; opensAt: string | null; closesAt: string | null; dailyCapacityRolls?: number };
export type Machine = { id: number; filmLabId: number; machineCode: string; modelName: string | null; machineType: "PROCESSOR" | "SCANNER"; capacityPerHour: number; status: "ACTIVE" | "MAINTENANCE" | "DOWN"; dailyCapacityRolls: number; filmProcessIds: number[]; filmFormatIds: number[]; workingHours: MachineHour[]; createdAt: string; updatedAt: string };
export type CatalogOption = { id: number; code: string; displayName: string; status: string };
export type { ScheduleChange } from "@/lib/schedule-change";
export type MachineIncident = z.infer<typeof MachineIncidentSchema>;

export const STATUS_LABELS: Record<string, string> = labelsOf(ORDER_STATUS_MAP);
export const STAGE_LABELS: Record<ProcessingStage, string> = labelsOf(PROCESSING_STAGE_MAP) as Record<ProcessingStage, string>;
export { formatDate, formatMoney } from "@/lib/format";
export function safeHttpUrl(value: string | null | undefined) { try { const url = new URL(value ?? ""); return ["http:", "https:"].includes(url.protocol) ? url.href : null; } catch { return null; } }
