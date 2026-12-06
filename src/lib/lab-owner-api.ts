import { labelsOf, ORDER_STATUS_MAP, PROCESSING_STAGE_MAP } from "@/components/shared/status/labels";
import type { PaperSurface, ProfileSource, ScanPrintProfile, ScanPrintProfileRanges } from "@/lib/scan-print-profile";
export class LabOwnerApiError extends Error {
	constructor(message: string, public status: number, public details?: Record<string, unknown>) {
		super(message);
		this.name = "LabOwnerApiError";
	}
}

export async function labOwnerApi<T>(path: string, init: RequestInit = {}): Promise<T> {
	const headers = new Headers(init.headers);
	headers.set("accept", "application/json");
	if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has("content-type")) headers.set("content-type", "application/json");
	const response = await fetch(`/api/backend/${path.replace(/^\/+/, "")}`, { ...init, headers, cache: "no-store" });
	if (!response.ok) {
		const details = await response.json().catch(() => ({})) as Record<string, unknown>;
		throw new LabOwnerApiError(typeof details.message === "string" ? details.message : "Yêu cầu chưa thể thực hiện.", response.status, details);
	}
	if (response.status === 204) return undefined as T;
	return await response.json() as T;
}

export type OrderStatus = "AWAITING_PAYMENT" | "AWAITING_LAB_CONFIRMATION" | "AWAITING_FILM" | "AWAITING_MACHINE_ASSIGNMENT" | "IN_PROCESSING" | "AWAITING_TOP_UP" | "READY_FOR_HANDOVER" | "DELIVERED" | "CLOSED" | "CANCELLED" | "SUSPENDED";
export type ProcessingStage = "RECEIVED" | "DEVELOPING" | "WASHING" | "DRYING" | "SCANNING" | "QC";
export type PageResponse<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number; hasNext: boolean };
export type OrderSummary = { id: number; orderCode: string; status: OrderStatus; serviceTier: string; filmHandoverMethod: string; paymentMethod: string; rollCount: number; estimatedTotalVnd: number | null; labResponseDueAt: string | null; expectedReturnAt: string | null; createdAt: string };
export type FilmRoll = { id: number; rollSequence: number; filmStockId: number | null; filmStockNameText: string | null; filmFormatId: number; filmProcessId: number; servicePackageId: number; servicePackageScanOptionId: number | null; exposureCount: number | null; shootingIso: number | null; pushPullStops: number | null; unitPriceVnd: number; scanOptionPriceVnd: number | null; pushPullSurchargeVnd: number | null; expressSurchargeVnd: number | null; status: string; previewScanCount: number | null; fullResolutionLink: string | null; scanProfile?: ScanPrintProfile["scan"] | null; scanProfileSource?: ProfileSource | null };
export type OrderPrintLine = { id: number; filmRollId: number | null; rollSequence: number | null; printSizeId: number; code: string; displayName: string; widthMm: number; heightMm: number; quantity: number; unitPriceVnd: number; amountVnd: number; billable: boolean; printProfile: { brightness: number; cyan: number; magenta: number; yellow: number; paperSurface: PaperSurface | null } | null; printProfileSource: ProfileSource | null };
export type StageRecord = { id?: number; stage: ProcessingStage; note?: string | null; recordedAt?: string; createdAt?: string };
export type FilmHandover = { id: number; handoverPoint: string; rollCount: number; note: string | null; performedByAccountId: number; performedByName: string; occurredAt: string; photos: { id: number; displayOrder: number; url: string }[] };
export type OrderDetail = OrderSummary & { specialRequest: string | null; customerAddressLine: string | null; customerDistrict: string | null; customerProvince: string | null; customerPhone: string | null; pickupWindowStartAt: string | null; pickupWindowEndAt: string | null; finalTotalVnd: number | null; printLines?: OrderPrintLine[]; printSubtotalVnd?: number; outstandingVnd?: number | null; filmReturnPending?: boolean; priceLockedAt: string | null; promisedReturnAt: string | null; acceptedAt: string | null; deliveredAt: string | null; photographer: { id?: number; accountId?: number; fullName?: string; phoneNumber?: string } | null; rolls: FilmRoll[]; handovers: FilmHandover[]; stages: StageRecord[]; keepNegativesAtLab: boolean };

export function fetchMachineIncidents(machineId: number, openOnly = false) {
	return labOwnerApi<MachineIncident[]>(`film-labs/me/machines/${machineId}/incidents?openOnly=${openOnly}`);
}

export type LabBookingSummary = { id: number; bookingCode: string; sellerAccountId: number; sellerName: string; slotStartAt: string; status: string; itemName: string };
export type PendingConsignmentOffer = { id: number; roundNumber: number; offeredByParty: string; priceVnd: number; justification: string; responseDueAt: string };
export type ConsignmentListingBrief = { id: number; status: string; priceVnd: number };
export type LabConsignmentItemOverview = {
	id: number;
	itemName: string;
	itemType: string;
	status: string;
	closingReason: string | null;
	filmLabId: number | null;
	labName: string | null;
	sellerAccountId: number | null;
	sellerName: string | null;
	grade: string | null;
	desiredPriceVnd: number;
	agreedPriceVnd: number | null;
	pendingOffer: PendingConsignmentOffer | null;
	listing: ConsignmentListingBrief | null;
	listingId: number | null;
	listingStatus: string | null;
	saleStatus: string | null;
	sellerPayoutVnd: number | null;
};
export type LabConsignmentItemDetail = {
	item: LabConsignmentItemOverview;
	sellerName: string;
	sellerPhone: string | null;
	sellerDescription: string | null;
	offers: {
		id: number;
		consignmentItemId: number;
		itemStatus: string | null;
		agreedPriceVnd: number | null;
		purpose: string;
		roundNumber: number;
		offeredByParty: string;
		priceVnd: number;
		justification: string;
		status: string;
		responseDueAt: string;
		createdAt: string;
	}[];
	conditionReport: {
		id: number;
		overallGrade: string | null;
		conclusion: string;
		declineReason: string | null;
		correctedItemName: string | null;
		discrepancyNote: string | null;
		filmExpiryDate: string | null;
		inspectedAt: string;
		checks: { checkCode: string; result: string; note: string | null }[];
		photos: { id: number; displayOrder: number; downloadUrl: string | null }[];
	} | null;
};
export type LabSaleSummary = {
	id: number;
	saleCode: string;
	itemName: string;
	buyerAccountId: number;
	buyerName: string;
	paymentMethod: string;
	handoverMethod: string;
	status: string;
	totalVnd: number;
	paymentDueAt: string;
};
export type LabConsignmentSettings = {
	filmLabId: number;
	isAcceptingConsignments: boolean;
	consignmentFeeRate: number | null;
	slotMinutes: number;
	appointmentsPerSlot: number;
	updatedAt: string;
};

function buildLabQuery(params: Record<string, string | number | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== undefined && value !== "") search.set(key, String(value));
	}
	const qs = search.toString();
	return qs ? `?${qs}` : "";
}

export function fetchLabConsignmentBookings(date?: string, status?: string) {
	return labOwnerApi<LabBookingSummary[]>(`lab/consignments/bookings${buildLabQuery({ date, status })}`);
}
export function checkInLabConsignmentBooking(bookingId: number) {
	return labOwnerApi<unknown>(`lab/consignments/bookings/${bookingId}/check-in`, { method: "POST" });
}
export function fetchLabConsignmentItems(status?: string, page = 0, size = 20) {
	return labOwnerApi<PageResponse<LabConsignmentItemOverview>>(`lab/consignments/items${buildLabQuery({ status, page, size })}`);
}
export function fetchLabConsignmentItem(itemId: number) {
	return labOwnerApi<LabConsignmentItemDetail>(`lab/consignments/items/${itemId}`);
}
export function recordLabConditionReport(itemId: number, body: FormData) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/condition-report`, { method: "POST", body });
}
export function createLabInitialOffer(itemId: number, payload: { priceVnd: number; justification: string }) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/offers`, { method: "POST", body: JSON.stringify(payload) });
}
export function publishLabListing(itemId: number, payload: { title: string; description: string; isPickupAtLab: boolean; isDeliveryAvailable: boolean }) {
	return labOwnerApi<unknown>(`lab/consignments/items/${itemId}/listing`, { method: "POST", body: JSON.stringify(payload) });
}
export function fetchLabConsignmentSales(status?: string, page = 0, size = 20) {
	return labOwnerApi<PageResponse<LabSaleSummary>>(`lab/consignments/sales${buildLabQuery({ status, page, size })}`);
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

export type PrintSizeOption = {
	id: number;
	code: string;
	displayName: string;
	description: string | null;
	widthMm: number;
	heightMm: number;
	status: "ACTIVE" | "DISCONTINUED" | string;
};
export type LabPrintPriceTier = { minQuantity: number; unitPriceVnd: number };
export type LabPrintSizePrice = { printSizeId: number; code: string; displayName: string; tiers: LabPrintPriceTier[] };
export type LabPrintPriceList = { sizes: LabPrintSizePrice[] };
export type LabDefaultProfileResponse = { profile: ScanPrintProfile | null };

export function fetchActivePrintSizes() {
	return labOwnerApi<PrintSizeOption[]>("print-sizes");
}
export function fetchMyPrintPrices() {
	return labOwnerApi<LabPrintPriceList>("film-labs/me/print-prices");
}
export function replaceMyPrintPrices(payload: { sizes: { printSizeId: number; tiers: { minQuantity: number; unitPriceVnd: number }[] }[] }) {
	return labOwnerApi<LabPrintPriceList>("film-labs/me/print-prices", { method: "PUT", body: JSON.stringify(payload) });
}
export function fetchScanPrintProfileRanges() {
	return labOwnerApi<ScanPrintProfileRanges>("ai/scan-print-profiles/ranges");
}
export function fetchMyDefaultProfile() {
	return labOwnerApi<LabDefaultProfileResponse>("film-labs/me/default-profile");
}
export function updateMyDefaultProfile(profile: ScanPrintProfile) {
	return labOwnerApi<LabDefaultProfileResponse>("film-labs/me/default-profile", { method: "PUT", body: JSON.stringify(profile) });
}
export type ScheduleProposal = { feasible: boolean; infeasibleReason: string | null; promisedReturnAt: string | null; tierCommitmentAt: string | null; allocations: { workDate: string; filmProcessId: number; filmFormatId: number; rollCount: number }[] };
export type ScanFile = { id: number; frameNumber: number; widthPx: number; heightPx: number; sizeBytes: number; url: string; createdAt: string };

export type MachineHour = { dayOfWeek: number; closed: boolean; opensAt: string | null; closesAt: string | null; dailyCapacityRolls?: number };
export type Machine = { id: number; filmLabId: number; machineCode: string; modelName: string | null; machineType: "PROCESSOR" | "SCANNER"; capacityPerHour: number; status: "ACTIVE" | "MAINTENANCE" | "DOWN"; dailyCapacityRolls: number; filmProcessIds: number[]; filmFormatIds: number[]; workingHours: MachineHour[]; createdAt: string; updatedAt: string };
export type CatalogOption = { id: number; code: string; displayName: string; status: string };
export type ScheduleChange = { id: number; serviceOrderId: number; stepApplied: string; oldPromisedAt: string | null; newPromisedAt: string | null; requiresResponse: boolean; responseDueAt: string | null };
export type MachineIncident = { id: number; machineId: number; machineCode: string; cause: string; description: string | null; unavailableFrom: string; expectedAvailableAt: string | null; machineStatusAfter: string; resolvedAt: string | null; affectedOrderCount: number; scheduleChanges: ScheduleChange[]; createdAt: string };

export const STATUS_LABELS: Record<string, string> = labelsOf(ORDER_STATUS_MAP);
export const STAGE_LABELS: Record<ProcessingStage, string> = labelsOf(PROCESSING_STAGE_MAP) as Record<ProcessingStage, string>;
export { formatDate, formatMoney } from "@/lib/format";
export function safeHttpUrl(value: string | null | undefined) { try { const url = new URL(value ?? ""); return ["http:", "https:"].includes(url.protocol) ? url.href : null; } catch { return null; } }
