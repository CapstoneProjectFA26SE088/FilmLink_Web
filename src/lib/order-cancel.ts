import type { CancellationQuote, OrderStatus } from "./photographer-api";

const vndFormatter = new Intl.NumberFormat("vi-VN");

function formatMoney(amountVnd: number): string {
  return `${vndFormatter.format(amountVnd)} ₫`;
}

export const CANCELLABLE_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "AWAITING_PAYMENT",
  "AWAITING_LAB_CONFIRMATION",
  "AWAITING_FILM",
  "AWAITING_MACHINE_ASSIGNMENT",
  "IN_PROCESSING",
  "AWAITING_TOP_UP",
]);

export const POST_RECEIPT_CANCEL_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "AWAITING_MACHINE_ASSIGNMENT",
  "IN_PROCESSING",
  "AWAITING_TOP_UP",
]);

export type CancellationQuoteSummary = {
  netPaidLabel: string;
  feeLabel: string;
  refundLabel: string;
};

export function isCancellableOrderStatus(status: OrderStatus): boolean {
  return CANCELLABLE_ORDER_STATUSES.has(status);
}

export function isPostReceiptCancelStatus(status: OrderStatus): boolean {
  return POST_RECEIPT_CANCEL_STATUSES.has(status);
}

export function validateCancelReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 10) {
    return "Lý do hủy đơn phải có ít nhất 10 ký tự.";
  }
  if (trimmed.length > 500) {
    return "Lý do hủy đơn không được vượt quá 500 ký tự.";
  }
  return null;
}

export function formatCancellationQuoteSummary(
  quote: CancellationQuote,
): CancellationQuoteSummary {
  return {
    netPaidLabel: formatMoney(quote.netPaidVnd),
    feeLabel: `${formatMoney(quote.feeVnd)} (${quote.feeRatePercent}%)`,
    refundLabel: formatMoney(quote.refundVnd),
  };
}
