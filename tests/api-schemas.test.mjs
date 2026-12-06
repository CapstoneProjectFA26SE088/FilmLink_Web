import test from "node:test";
import assert from "node:assert/strict";

import {
  ArchiveSummaryPageSchema,
  CancellationQuoteSchema,
  ConsignmentListingDetailSchema,
  ConsignmentListingPageSchema,
  OrderDetailSchema,
  PayoutAccountSchema,
  ServiceOrderPaymentSchema,
  ServicePackageSchema,
} from "../src/lib/api-schemas.ts";

test("ServicePackageSchema defaults nullable pushPullSurchargePerStopVnd to 0", () => {
  const parsed = ServicePackageSchema.parse({
    id: 1,
    packageName: "C-41 Standard",
    serviceType: { id: 1, code: "DEV_SCAN", displayName: "Tráng & Scan" },
    filmProcess: { id: 2, code: "C41", displayName: "C-41" },
    filmFormat: { id: 3, code: "135", displayName: "35mm" },
    priceVnd: 90000,
    turnaroundDays: 2,
    pushPullAvailable: false,
    pushPullSurchargePerStopVnd: null,
    scanOptions: [{ id: 10, resolutionLabel: "4000x6000", priceVnd: 20000 }],
  });
  assert.equal(parsed.pushPullSurchargePerStopVnd, 0);
});

test("ServiceOrderPaymentSchema validates both PaymentLink and OrderPaymentSummaryResponse", () => {
  const link = ServiceOrderPaymentSchema.parse({
    paymentId: 12,
    transactionCode: "TX-100",
    paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=1",
    expiresAt: "2026-12-06T12:00:00Z",
  });
  assert.equal(link.paymentId, 12);

  const summary = ServiceOrderPaymentSchema.parse({
    paymentId: 13,
    transactionCode: "TX-101",
    purpose: "ORDER_PAYMENT",
    method: "VNPAY",
    status: "SUCCEEDED",
    amountVnd: 120000,
    netPaidVnd: 120000,
  });
  assert.equal(summary.paymentUrl, null);
  assert.equal(summary.netPaidVnd, 120000);
});

test("OrderDetailSchema accepts null payment and unknown passthrough fields", () => {
  const order = OrderDetailSchema.parse({
    id: 55,
    orderCode: "FL-2026-0055",
    status: "AWAITING_LAB_CONFIRMATION",
    lab: null,
    serviceTier: "STANDARD",
    filmHandoverMethod: "SELF_DROP_OFF",
    paymentMethod: "ONLINE",
    rolls: [],
    stages: [],
    handovers: [],
    payment: null,
    createdAt: "2026-12-06T10:00:00Z",
    extraServerField: "keep-compatible",
  });
  assert.equal(order.id, 55);
  assert.equal(order.payment, null);
});

test("ArchiveSummaryPageSchema accepts Spring number fallback and nullable filmFormatId", () => {
  const page = ArchiveSummaryPageSchema.parse({
    content: [
      {
        archiveRollId: 7,
        filmRollId: 9,
        rollSequence: 1,
        serviceOrderId: 55,
        orderCode: "FL-2026-0055",
        filmLabId: 3,
        labName: "Saigon Film Lab",
        filmFormatId: null,
        deliveredAt: "2026-12-06T11:00:00Z",
        previewCount: 24,
      },
    ],
    number: 0,
    size: 20,
    totalElements: 1,
    totalPages: 2,
  });
  assert.equal(page.page, 0);
  assert.equal(page.hasNext, true);
  assert.equal(page.content[0].filmFormatId, null);
});

test("CancellationQuoteSchema and Consignment/Payout schemas enforce required types", () => {
  const quote = CancellationQuoteSchema.parse({
    cancellable: true,
    netPaidVnd: 100000,
    feeRatePercent: 20,
    feeVnd: 20000,
    refundVnd: 80000,
    filmReturnRequired: true,
  });
  assert.equal(quote.refundVnd, 80000);

  const listings = ConsignmentListingPageSchema.parse({
    content: [
      {
        id: 101,
        consignmentItemId: 202,
        filmLabId: 3,
        title: "Canon AE-1 Program + 50mm f/1.8",
        priceVnd: 4500000,
        isPickupAtLab: true,
        isDeliveryAvailable: true,
        status: "ACTIVE",
        publishedAt: "2026-12-01T10:00:00Z",
        expiresAt: "2026-12-31T10:00:00Z",
      },
    ],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
    hasNext: false,
  });
  assert.equal(listings.content[0].id, 101);

  assert.throws(() =>
    ConsignmentListingDetailSchema.parse({
      id: -1,
      title: "",
    }),
  );

  const payout = PayoutAccountSchema.parse({
    bankName: "Vietcombank",
    accountNumber: "0123456789",
    accountHolderName: "NGUYEN VAN AN",
  });
  assert.equal(payout.bankBin, null);
});
