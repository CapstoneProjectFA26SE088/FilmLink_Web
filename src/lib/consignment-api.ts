import { z } from "zod";
import {
  ConsignmentBookingResponseSchema,
  ConsignmentListingDetailSchema,
  ConsignmentListingPageSchema,
  ConsignmentSlotSchema,
  PaymentByCodeResponseSchema,
  PayoutAccountSchema,
  PriceOfferResponseSchema,
  ConsignmentSaleResponseSchema,
} from "@/lib/api-schemas";
import { PhotographerApiError, parseApiPayload } from "@/lib/photographer-api";

export type ConsignmentItemType = "CAMERA_BODY" | "LENS" | "FILM";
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

export const consignmentQueryKeys = {
  listings: (params: Record<string, string | number | null | undefined>) =>
    ["consignment-listings", params] as const,
  listingsRoot: ["consignment-listings"] as const,
  listing: (id: number) => ["consignment-listing", id] as const,
  slots: (labId: number, date: string) => ["consignment-slots", labId, date] as const,
  payoutAccount: ["me", "payout-account"] as const,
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

async function requestAuth<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  let response = await fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
  if (response.status === 401) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    response = await fetch(`/api/backend/${path}`, { cache: "no-store", ...init });
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string; errorCode?: string };
    throw new PhotographerApiError(response.status, body.message || "Không thể xử lý yêu cầu ký gửi.", body.errorCode);
  }
  const raw: unknown = await response.json();
  return parseApiPayload(schema, raw, path);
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

export function mapConsignmentErrorMessage(error: unknown): string {
  if (error instanceof PhotographerApiError) {
    switch (error.code) {
      case "CONSIGNMENT_NOT_ACCEPTING":
        return "Film Lab này hiện chưa mở nhận ký gửi.";
      case "CONSIGNMENT_SLOT_FULL":
        return "Khung giờ này đã kín lịch. Hãy chọn khung giờ khác.";
      case "CONSIGNMENT_BOOKING_LIMIT_EXCEEDED":
        return "Bạn đã đạt giới hạn lịch hẹn ký gửi đang chờ xử lý.";
      case "CONSIGNMENT_SELF_PURCHASE_FORBIDDEN":
        return "Bạn không thể tự mua sản phẩm ký gửi của chính mình.";
      case "CONSIGNMENT_LISTING_UNAVAILABLE":
      case "CONSIGNMENT_LISTING_NOT_FOUND":
        return "Sản phẩm vừa có người đặt mua hoặc đã ngừng bán.";
      case "CONSIGNMENT_OFFER_NOT_FOUND":
        return "Không tìm thấy đề nghị giá với mã vừa nhập.";
      case "CONSIGNMENT_STATUS_CONFLICT":
        return "Trạng thái ký gửi vừa thay đổi. Vui lòng kiểm tra lại.";
      case "PAYOUT_ACCOUNT_REQUIRED":
        return "Vui lòng cập nhật tài khoản ngân hàng nhận tiền trước khi chấp nhận ký gửi.";
      default:
        return error.message;
    }
  }
  return "Không thể kết nối máy chủ ký gửi. Vui lòng thử lại.";
}

export const consignmentApi = {
  listings: (params: { page?: number; size?: number; sort?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.page !== undefined) search.set("page", String(params.page));
    if (params.size !== undefined) search.set("size", String(params.size));
    if (params.sort) search.set("sort", params.sort);
    const qs = search.toString();
    return requestPublic(`consignment-listings${qs ? `?${qs}` : ""}`, ConsignmentListingPageSchema);
  },
  listing: (id: number) =>
    requestPublic(`consignment-listings/${id}`, ConsignmentListingDetailSchema),
  slots: (labId: number, date: string) =>
    requestPublic(`film-labs/${labId}/consignment-slots?date=${encodeURIComponent(date)}`, SlotListSchema),
  createBooking: (payload: CreateConsignmentBookingInput) =>
    requestAuth("consignments/bookings", ConsignmentBookingResponseSchema, jsonInit("POST", payload)),
  acceptOffer: (offerId: number) =>
    requestAuth(`consignments/offers/${offerId}/accept`, PriceOfferResponseSchema, jsonInit("POST", {})),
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
