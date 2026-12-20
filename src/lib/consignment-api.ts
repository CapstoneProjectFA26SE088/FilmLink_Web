import { z } from "zod";
import { mergeConsignmentItemPages } from "@/lib/consignment-hub";
import { buildQuery } from "@/lib/format";
import {
  CONSIGNMENT_ERROR_MESSAGES_BY_CODE,
  computeConsignmentSplitPreview,
  isAllowedReceiptFile,
  validateConsignmentImages,
  type ConsignmentSplitPreview,
} from "@/lib/consignment-helpers";
import {
  BuyerSalePageSchema,
  BuyerSaleResponseSchema,
  ConsignmentBookingResponseSchema,
  ConsignmentItemDetailSchema,
  ConsignmentItemOverviewPageSchema,
  ConsignmentListingDetailSchema,
  ConsignmentListingPageSchema,
  ConsignmentSaleResponseSchema,
  ConsignmentSlotSchema,
  FilmLabSummaryPageSchema,
  PaymentByCodeResponseSchema,
  PayoutAccountSchema,
  PayoutPageSchema,
  PriceOfferResponseSchema,
  SellerBookingSummaryPageSchema,
  SellerSaleSummaryPageSchema,
} from "@/lib/api-schemas";
import { PhotographerApiError, parseApiPayload, requestBackend } from "@/lib/photographer-api";

export type ConsignmentItemType = "CAMERA_BODY" | "LENS" | "FILM";
export type ConsignmentConditionGrade = "A" | "B" | "C" | "D";
export type ConsignmentListingSort = "newest" | "price";
export type ConsignmentPaymentMethod = "ONLINE" | "PAY_AT_LAB";
export type ConsignmentHandoverMethod = "PICKUP_AT_LAB" | "DELIVERY";

export type ConsignmentListingSummary = z.infer<typeof ConsignmentListingPageSchema>["content"][number];
export type ConsignmentListingPage = z.infer<typeof ConsignmentListingPageSchema>;
export type ConsignmentListingDetail = z.infer<typeof ConsignmentListingDetailSchema>;
export type ConsignmentSlot = z.infer<typeof ConsignmentSlotSchema>;
export type ConsignmentBooking = z.infer<typeof ConsignmentBookingResponseSchema>;
export type PriceOffer = z.infer<typeof PriceOfferResponseSchema>;
export type ConsignmentSale = z.infer<typeof ConsignmentSaleResponseSchema>;
export type PayoutAccount = z.infer<typeof PayoutAccountSchema>;
export type PaymentByCode = z.infer<typeof PaymentByCodeResponseSchema>;
export type SellerBookingSummary = z.infer<typeof SellerBookingSummaryPageSchema>["content"][number];
export type SellerBookingPage = z.infer<typeof SellerBookingSummaryPageSchema>;
export type ConsignmentItemOverview = z.infer<typeof ConsignmentItemOverviewPageSchema>["content"][number];
export type ConsignmentItemOverviewPage = z.infer<typeof ConsignmentItemOverviewPageSchema>;
export type ConsignmentItemDetail = z.infer<typeof ConsignmentItemDetailSchema>;
export type SellerSaleSummary = z.infer<typeof SellerSaleSummaryPageSchema>["content"][number];
export type SellerSalePage = z.infer<typeof SellerSaleSummaryPageSchema>;
export type BuyerSale = z.infer<typeof BuyerSaleResponseSchema>;
export type BuyerSalePage = z.infer<typeof BuyerSalePageSchema>;
export type PayoutRecord = z.infer<typeof PayoutPageSchema>["content"][number];
export type PayoutPage = z.infer<typeof PayoutPageSchema>;

export type ConsignmentListingParams = {
  itemType?: string;
  grade?: string;
  filmLabId?: number;
  minPriceVnd?: number;
  maxPriceVnd?: number;
  sort?: ConsignmentListingSort;
  page?: number;
  size?: number;
};

export type CreateConsignmentBookingInput = {
  filmLabId: number;
  slotStartAt: string;
  item: {
    itemType: ConsignmentItemType;
    itemName: string;
    sellerDescription: string;
    desiredPriceVnd: number | null;
  };
};

export type CreateConsignmentPurchaseInput = {
  idempotencyKey: string;
  paymentMethod: ConsignmentPaymentMethod;
  handoverMethod: ConsignmentHandoverMethod;
  returnUrl?: string | null;
};

export type UpdatePayoutAccountInput = {
  bankName: string;
  bankAccountNumber: string;
  accountHolderName: string;
};

export const CONSIGNMENT_ITEM_TYPE_LABELS: Record<string, string> = {
  CAMERA_BODY: "Thân máy ảnh",
  LENS: "Ống kính",
  FILM: "Cuộn phim",
};

export const CONSIGNMENT_GRADE_LABELS: Record<string, string> = {
  A: "Hạng A · Như mới",
  B: "Hạng B · Rất đẹp",
  C: "Hạng C · Khá",
  D: "Hạng D · Có dấu thời gian",
};

export const CONDITION_CHECK_LABELS: Record<string, string> = {
  SHUTTER: "Tốc độ màn trập",
  LIGHT_METERING: "Đo sáng",
  MIRROR: "Gương lật / Kính ngắm",
  BATTERY_COMPARTMENT: "Khay pin",
  LIGHT_SEALS: "Gioăng chắn sáng",
  FRAME_COUNTER: "Bộ đếm kiểu",
  FUNGUS: "Mốc kính / thân",
  SCRATCHES: "Trầy xước",
  HAZE: "Mù kính",
  APERTURE: "Vòng khẩu / Lá khẩu",
  FOCUS_RING: "Vòng lấy nét",
  MOUNT: "Ngàm ống kính",
  EXPIRY_DATE: "Hạn sử dụng phim",
  STORAGE_CONDITIONS: "Điều kiện bảo quản",
  FACTORY_SEAL: "Tem niêm phong hãng",
};

export const CONDITION_RESULT_LABELS: Record<string, string> = {
  PASS: "Đạt",
  DEFECTIVE: "Có lỗi",
  NOT_CHECKABLE: "Không kiểm tra được",
};

export const CONSIGNMENT_BOOKING_STATUS_LABELS: Record<string, string> = {
  BOOKED: "Đã đặt lịch",
  CHECKED_IN: "Đã tiếp nhận tại Lab",
  CANCELLED: "Đã hủy",
  MISSED: "Trễ hẹn",
};

export const CONSIGNMENT_ITEM_STATUS_LABELS: Record<string, string> = {
  AWAITING_DROP_OFF: "Chờ mang tới Lab",
  AWAITING_INSPECTION: "Đang kiểm định",
  AWAITING_SELLER_CONFIRMATION: "Chờ người bán chốt giá",
  NEGOTIATING: "Đang thương lượng",
  READY_TO_LIST: "Sẵn sàng đăng bán",
  LISTED: "Đang mở bán",
  SOLD: "Đã bán",
  AWAITING_COLLECTION: "Chờ nhận lại thiết bị",
  COLLECTED: "Đã nhận lại",
  CANCELLED: "Đã hủy",
  LOST_OR_DAMAGED: "Thất lạc / hư hỏng",
};

export const CONSIGNMENT_SALE_STATUS_LABELS: Record<string, string> = {
  AWAITING_PAYMENT: "Chờ thanh toán",
  AWAITING_HANDOVER: "Chờ bàn giao tại Lab",
  IN_DELIVERY: "Đang giao hàng",
  COMPLETED: "Đã hoàn tất",
  CANCELLED: "Đã hủy",
  RETURNED: "Đã hoàn trả",
};

export const PRICE_OFFER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ phản hồi",
  ACCEPTED: "Đã chấp nhận",
  COUNTERED: "Đã đề xuất lại",
  REJECTED: "Đã từ chối",
  EXPIRED: "Đã hết hạn",
  WITHDRAWN: "Đã rút đề xuất",
};

export const PRICE_OFFER_PARTY_LABELS: Record<string, string> = {
  LAB: "Film Lab",
  SELLER: "Người gửi",
};

export const PRICE_OFFER_PURPOSE_LABELS: Record<string, string> = {
  INITIAL: "Đề xuất ban đầu",
  PRICE_REDUCTION: "Điều chỉnh giảm giá",
  EXPIRY_REDUCTION: "Giảm giá cuối kỳ",
};

export const CONDITION_CONCLUSION_LABELS: Record<string, string> = {
  ACCEPTED: "Đạt kiểm định",
  DECLINED: "Từ chối nhận",
};

export const CONSIGNMENT_LISTING_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Bản nháp",
  ON_SALE: "Đang mở bán",
  LOCKED: "Đang giữ chỗ",
  SOLD: "Đã bán",
  HIDDEN: "Đang ẩn",
  AWAITING_COLLECTION: "Chờ nhận lại",
  REMOVED: "Đã gỡ tin",
};

export const CONSIGNMENT_CLOSING_REASON_LABELS: Record<string, string> = {
  DECLINED_AT_INSPECTION: "Từ chối khi kiểm định",
  GRADE_DISPUTED: "Chưa thống nhất phân hạng",
  NEGOTIATION_FAILED: "Thương lượng giá không thành công",
  WITHDRAWN_BY_SELLER: "Người gửi rút thiết bị",
  EXPIRED_NO_RESPONSE: "Hết hạn phản hồi đề xuất giá",
  TAKEN_BACK_AT_EXPIRY: "Nhận lại khi hết hạn ký gửi",
  REMOVED_BY_MODERATOR: "Đã gỡ bởi quản trị viên",
  BOOKING_MISSED: "Lịch hẹn bị trễ",
  RETURNED_BY_BUYER: "Người mua hoàn trả thiết bị",
  LOST_OR_DAMAGED_AT_LAB: "Thất lạc hoặc hư hỏng tại Lab",
};

export const consignmentQueryKeys = {
  listings: (params: Record<string, string | number | null | undefined>) =>
    ["consignment-listings", params] as const,
  listingsRoot: ["consignment-listings"] as const,
  listing: (id: number) => ["consignment-listing", id] as const,
  publicLabs: ["consignment-public-labs"] as const,
  slots: (labId: number, date: string) => ["consignment-slots", labId, date] as const,
  payoutAccount: ["me", "payout-account"] as const,
  myPayouts: (page = 0) => ["me", "payouts", page] as const,
  sellerBookings: (params: Record<string, string | number | null | undefined>) =>
    ["consignments", "seller-bookings", params] as const,
  sellerItems: (params: Record<string, string | number | null | undefined>) =>
    ["consignments", "seller-items", params] as const,
  sellerItemsGroup: (group: string, statuses: readonly string[]) =>
    ["consignments", "seller-items-group", group, ...statuses] as const,
  sellerPendingOffers: ["consignments", "seller-pending-offers"] as const,
  sellerItemDetail: (id: number) => ["consignments", "seller-item", id] as const,
  sellerSales: (page = 0) => ["consignments", "seller-sales", page] as const,
  buyerSales: (page = 0) => ["consignment-sales", "buyer", page] as const,
  buyerSaleDetail: (id: number) => ["consignment-sales", "buyer-detail", id] as const,
  paymentByCode: (code: string) => ["payment-by-code", code] as const,
};

async function requestPublic<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(`/api/public/${path}`, { cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
    throw new PhotographerApiError(response.status, body.message || "Không thể tải dữ liệu ký gửi.", body.errorCode);
  }
  const raw: unknown = await response.json();
  return parseApiPayload(schema, raw, path);
}

function requestAuth<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  return requestBackend(path, schema, init, "Không thể xử lý yêu cầu ký gửi.");
}

const jsonInit = (method: "POST" | "PUT", body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const SlotListSchema = z.array(ConsignmentSlotSchema);

export function filterConsignmentListings(
  listings: readonly ConsignmentListingSummary[],
  search: string,
  itemType: string,
): ConsignmentListingSummary[] {
  const needle = search.trim().toLocaleLowerCase("vi-VN");
  return listings.filter((item) => {
    const matchesType = itemType === "ALL" || !itemType || item.itemType === itemType;
    if (!matchesType) return false;
    if (!needle) return true;
    const haystack = [item.title, item.labName ?? "", item.itemType ?? "", item.overallGrade ?? ""]
      .join(" ")
      .toLocaleLowerCase("vi-VN");
    return haystack.includes(needle);
  });
}

export {
  computeConsignmentSplitPreview,
  isAllowedReceiptFile,
  validateConsignmentImages,
  type ConsignmentSplitPreview,
};

function extractErrorCodeAndDetail(error: unknown): { code?: string; message?: string } {
  if (error instanceof PhotographerApiError) {
    return { code: error.code, message: error.message };
  }
  if (error && typeof error === "object" && "details" in error) {
    const details = (error as { details?: unknown }).details;
    if (details && typeof details === "object") {
      const rec = details as Record<string, unknown>;
      const code = typeof rec.errorCode === "string" ? rec.errorCode : undefined;
      const msg =
        typeof rec.detail === "string" && rec.detail.trim()
          ? rec.detail
          : typeof rec.message === "string" && rec.message.trim()
            ? rec.message
            : error instanceof Error
              ? error.message
              : undefined;
      return { code, message: msg };
    }
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return {};
}

export function mapConsignmentErrorMessage(error: unknown): string {
  const { code, message } = extractErrorCodeAndDetail(error);
  if (code && code in CONSIGNMENT_ERROR_MESSAGES_BY_CODE) {
    return CONSIGNMENT_ERROR_MESSAGES_BY_CODE[code];
  }
  return message || "Không thể kết nối máy chủ ký gửi. Vui lòng thử lại.";
}

export const consignmentApi = {
  listings: (params: ConsignmentListingParams = {}) =>
    requestPublic(
      `consignment-listings${buildQuery(params)}`,
      ConsignmentListingPageSchema,
    ),
  publicLabs: () =>
    requestPublic("film-labs?page=0&size=50", FilmLabSummaryPageSchema),
  listing: (id: number) =>
    requestPublic(`consignment-listings/${id}`, ConsignmentListingDetailSchema),
  slots: (labId: number, date: string) =>
    requestPublic(`film-labs/${labId}/consignment-slots?date=${encodeURIComponent(date)}`, SlotListSchema),
  createBooking: (payload: CreateConsignmentBookingInput) =>
    requestAuth("consignments/bookings", ConsignmentBookingResponseSchema, jsonInit("POST", payload)),
  sellerBookings: (params: { status?: string; page?: number; size?: number } = {}) =>
    requestAuth(
      `consignments/bookings${buildQuery({ page: 0, size: 20, ...params })}`,
      SellerBookingSummaryPageSchema,
    ),
  sellerItems: (params: { status?: string; page?: number; size?: number } = {}) =>
    requestAuth(
      `consignments/items${buildQuery({ page: 0, size: 20, ...params })}`,
      ConsignmentItemOverviewPageSchema,
    ),
  sellerItem: (itemId: number) =>
    requestAuth(`consignments/items/${itemId}`, ConsignmentItemDetailSchema),
  sellerSales: (params: { page?: number; size?: number } = {}) =>
    requestAuth(
      `consignments/sales${buildQuery({ page: 0, size: 20, ...params })}`,
      SellerSaleSummaryPageSchema,
    ),
  buyerSales: (params: { page?: number; size?: number } = {}) =>
    requestAuth(
      `consignment-sales${buildQuery({ page: 0, size: 20, ...params })}`,
      BuyerSalePageSchema,
    ),
  buyerSale: (saleId: number) =>
    requestAuth(`consignment-sales/${saleId}`, BuyerSaleResponseSchema),
  myPayouts: (params: { page?: number; size?: number } = {}) =>
    requestAuth(`me/payouts${buildQuery({ page: 0, size: 20, ...params })}`, PayoutPageSchema),
  acceptOffer: (offerId: number) =>
    requestAuth(`consignments/offers/${offerId}/accept`, PriceOfferResponseSchema, jsonInit("POST", {})),
  counterOffer: (offerId: number, payload: { priceVnd: number; justification: string }) =>
    requestAuth(`consignments/offers/${offerId}/counter`, PriceOfferResponseSchema, jsonInit("POST", payload)),
  rejectOffer: (offerId: number, reason?: string) =>
    requestAuth(
      `consignments/offers/${offerId}/reject`,
      PriceOfferResponseSchema,
      jsonInit("POST", reason ? { reason } : {}),
    ),
  createPurchase: (listingId: number, payload: CreateConsignmentPurchaseInput) =>
    requestAuth(
      `consignment-listings/${listingId}/purchases`,
      ConsignmentSaleResponseSchema,
      jsonInit("POST", payload),
    ),
  paymentByCode: (transactionCode: string) =>
    requestAuth(
      `payments/by-code/${encodeURIComponent(transactionCode)}`,
      PaymentByCodeResponseSchema,
    ),
  getPayoutAccount: async (): Promise<PayoutAccount | null> => {
    try {
      return await requestAuth("me/payout-account", PayoutAccountSchema);
    } catch (cause) {
      if (cause instanceof PhotographerApiError && cause.status === 404) {
        return null;
      }
      throw cause;
    }
  },
  updatePayoutAccount: (payload: UpdatePayoutAccountInput) =>
    requestAuth("me/payout-account", PayoutAccountSchema, jsonInit("PUT", payload)),
};

export async function fetchSellerItemsByStatuses(
  statuses: readonly string[],
  size = 50,
): Promise<ConsignmentItemOverview[]> {
  if (statuses.length === 0) {
    const page = await consignmentApi.sellerItems({ page: 0, size });
    return mergeConsignmentItemPages([page]);
  }
  const pages = await Promise.all(
    statuses.map((status) => consignmentApi.sellerItems({ status, page: 0, size })),
  );
  return mergeConsignmentItemPages(pages);
}
