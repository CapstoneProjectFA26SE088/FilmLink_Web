export type ConsignmentSplitPreview = {
  listedPriceVnd: number;
  commissionRatePct: number;
  labFeeRatePct: number;
  platformCommissionVnd: number;
  labFeeVnd: number;
  sellerNetVnd: number;
};

export function computeConsignmentSplitPreview(
  listedPriceVnd: number,
  labFeeRatePct = 10,
  commissionRatePct = 5,
): ConsignmentSplitPreview {
  const safePrice = Number.isFinite(listedPriceVnd) && listedPriceVnd > 0 ? Math.round(listedPriceVnd) : 0;
  const safeLabRate = Number.isFinite(labFeeRatePct) && labFeeRatePct >= 0 ? labFeeRatePct : 10;
  const safeCommRate = Number.isFinite(commissionRatePct) && commissionRatePct >= 0 ? commissionRatePct : 5;
  const platformCommissionVnd = Math.round((safePrice * safeCommRate) / 100);
  const labFeeVnd = Math.round((safePrice * safeLabRate) / 100);
  const sellerNetVnd = Math.max(0, safePrice - platformCommissionVnd - labFeeVnd);
  return {
    listedPriceVnd: safePrice,
    commissionRatePct: safeCommRate,
    labFeeRatePct: safeLabRate,
    platformCommissionVnd,
    labFeeVnd,
    sellerNetVnd,
  };
}

const MAX_CONSIGNMENT_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_CONSIGNMENT_TOTAL_BYTES = 50 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_RECEIPT_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "application/pdf"]);

export function validateConsignmentImages(
  files: ReadonlyArray<Pick<File, "name" | "type" | "size">>,
  minCount: number,
  maxCount: number,
): string | null {
  if (files.length < minCount || files.length > maxCount) {
    return minCount > 0
      ? `Vui lòng chọn từ ${minCount} đến ${maxCount} ảnh JPG/PNG, tối đa 10 MB mỗi ảnh.`
      : `Chỉ được đính kèm tối đa ${maxCount} ảnh JPG/PNG, tối đa 10 MB mỗi ảnh.`;
  }
  let totalBytes = 0;
  for (const file of files) {
    const mime = file.type.split(";", 1)[0].trim().toLowerCase();
    const lowerName = file.name.toLowerCase();
    const extValid = lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || lowerName.endsWith(".png");
    if (!((mime && ALLOWED_IMAGE_MIME.has(mime)) || (!mime && extValid))) {
      return `Tệp "${file.name}" không phải ảnh JPG hoặc PNG hợp lệ.`;
    }
    if (file.size === 0 || file.size > MAX_CONSIGNMENT_IMAGE_BYTES) {
      return `Ảnh "${file.name}" phải lớn hơn 0 B và không vượt quá 10 MB.`;
    }
    totalBytes += file.size;
  }
  if (totalBytes > MAX_CONSIGNMENT_TOTAL_BYTES) {
    return "Tổng dung lượng ảnh tải lên không được vượt quá 50 MB.";
  }
  return null;
}

export function isAllowedReceiptFile(file: Pick<File, "name" | "type">): boolean {
  const mime = file.type.split(";", 1)[0].trim().toLowerCase();
  if (mime) {
    return ALLOWED_RECEIPT_MIME.has(mime);
  }
  const lowerName = file.name.toLowerCase();
  return (
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg") ||
    lowerName.endsWith(".png") ||
    lowerName.endsWith(".pdf")
  );
}

export const CONSIGNMENT_ERROR_MESSAGES_BY_CODE: Record<string, string> = {
  CONSIGNMENT_NOT_ACCEPTING: "Film Lab này hiện chưa mở nhận ký gửi.",
  CONSIGNMENT_SLOT_FULL: "Khung giờ này đã kín lịch. Hãy chọn khung giờ khác.",
  CONSIGNMENT_SLOT_INVALID: "Khung giờ bạn chọn không nằm trong lịch nhận ký gửi hợp lệ (tối đa 14 ngày tới).",
  CONSIGNMENT_BOOKING_NOT_FOUND: "Không tìm thấy lịch hẹn ký gửi.",
  CONSIGNMENT_BOOKING_LIMIT_EXCEEDED: "Bạn đã đạt giới hạn lịch hẹn ký gửi đang chờ xử lý.",
  CONSIGNMENT_SELF_PURCHASE_FORBIDDEN: "Bạn không thể tự mua sản phẩm ký gửi của chính mình.",
  CONSIGNMENT_LISTING_UNAVAILABLE: "Sản phẩm vừa có người đặt mua hoặc đã ngừng bán.",
  CONSIGNMENT_LISTING_NOT_FOUND: "Sản phẩm vừa có người đặt mua hoặc đã ngừng bán.",
  CONSIGNMENT_OFFER_NOT_FOUND: "Không tìm thấy đề nghị giá với mã vừa nhập.",
  CONSIGNMENT_CHECK_CODE_INVALID: "Mã tra cứu thanh toán không hợp lệ hoặc không khớp.",
  CONSIGNMENT_STATUS_CONFLICT: "Trạng thái ký gửi vừa thay đổi. Vui lòng kiểm tra lại.",
  PAYOUT_ACCOUNT_REQUIRED: "Vui lòng cập nhật tài khoản ngân hàng nhận tiền trước khi chấp nhận ký gửi.",
  PAYOUT_ACCOUNT_NOT_FOUND: "Bạn chưa thiết lập tài khoản ngân hàng nhận tiền ký gửi.",
};
