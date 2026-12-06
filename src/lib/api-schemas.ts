import { z } from "zod";

export const PositiveIdSchema = z.number().int().positive();

export function createPageResponseSchema<T extends z.ZodType>(itemSchema: T) {
  return z
    .object({
      content: z.array(itemSchema),
      page: z.number().int().nonnegative().optional(),
      number: z.number().int().nonnegative().optional(),
      size: z.number().int().nonnegative().optional().default(0),
      totalElements: z.number().int().nonnegative().optional().default(0),
      totalPages: z.number().int().nonnegative().optional().default(0),
      hasNext: z.boolean().optional(),
    })
    .transform((raw) => {
      const page = raw.page ?? raw.number ?? 0;
      const hasNext = raw.hasNext ?? (raw.totalPages > 0 ? page + 1 < raw.totalPages : false);
      return {
        content: raw.content,
        page,
        size: raw.size,
        totalElements: raw.totalElements,
        totalPages: raw.totalPages,
        hasNext,
      };
    });
}

export const CatalogItemSchema = z
  .object({
    id: PositiveIdSchema,
    code: z.string().min(1),
    displayName: z.string().min(1),
    description: z.string().nullable().optional().default(null),
    status: z.string().min(1),
  });

export const CatalogRefSchema = z
  .object({
    id: PositiveIdSchema,
    code: z.string().min(1),
    displayName: z.string().min(1),
  });

export const FilmStockSchema = z
  .object({
    id: PositiveIdSchema,
    stockName: z.string().min(1),
    manufacturer: z.string(),
    iso: z.number().int().nullable().optional().default(null),
    defaultFilmProcessId: PositiveIdSchema.nullable().optional().default(null),
    defaultFilmProcessName: z.string().nullable().optional().default(null),
    status: z.string().min(1),
  });

export const ScanOptionSchema = z
  .object({
    id: PositiveIdSchema,
    resolutionLabel: z.string().min(1),
    priceVnd: z.number().int().nonnegative(),
  });

export const ServicePackageSchema = z
  .object({
    id: PositiveIdSchema,
    packageName: z.string().min(1),
    serviceType: CatalogRefSchema,
    filmProcess: CatalogRefSchema,
    filmFormat: CatalogRefSchema,
    priceVnd: z.number().int().nonnegative(),
    turnaroundDays: z.number().int().nonnegative(),
    pushPullAvailable: z.boolean(),
    pushPullSurchargePerStopVnd: z.number().int().nonnegative().nullable().optional().default(0),
    scanOptions: z.array(ScanOptionSchema),
  })
  .transform((pkg) => ({
    ...pkg,
    pushPullSurchargePerStopVnd: pkg.pushPullSurchargePerStopVnd ?? 0,
  }));

export const FilmLabSummarySchema = z
  .object({
    id: PositiveIdSchema,
    labName: z.string().min(1),
    addressLine: z.string(),
    district: z.string(),
    province: z.string(),
    coverImageUrl: z.string().nullable().optional().default(null),
    minPriceVnd: z.number().int().nonnegative(),
    distanceKm: z.number().nonnegative().nullable().optional().default(null),
  });

export const FilmLabSummaryPageSchema = createPageResponseSchema(FilmLabSummarySchema);

export const FilmLabOpeningHourSchema = z
  .object({
    dayOfWeek: z.union([z.number().int(), z.string()]).transform((val) =>
      typeof val === "number" ? val : Number.parseInt(val, 10) || 1,
    ),
    closed: z.boolean(),
    opensAt: z.string().nullable().optional().default(null),
    closesAt: z.string().nullable().optional().default(null),
  });

export const FilmLabImageSchema = z
  .object({
    id: PositiveIdSchema,
    displayOrder: z.number().int().nonnegative(),
    url: z.string().min(1),
  });

export const FilmLabSchema = z
  .object({
    id: PositiveIdSchema,
    labName: z.string().min(1),
    description: z.string().nullable().optional().default(null),
    addressLine: z.string(),
    district: z.string(),
    province: z.string(),
    latitude: z.number().nullable().optional().default(null),
    longitude: z.number().nullable().optional().default(null),
    openingHours: z.array(FilmLabOpeningHourSchema).optional().default([]),
    images: z.array(FilmLabImageSchema).optional().default([]),
    packages: z.array(ServicePackageSchema).optional().default([]),
  });

export const PaymentLinkSchema = z
  .object({
    paymentId: PositiveIdSchema,
    transactionCode: z.string().min(1),
    paymentUrl: z.string().min(1),
    expiresAt: z.string().min(1),
  });

export const OrderPaymentSummaryResponseSchema = z
  .object({
    paymentId: PositiveIdSchema,
    transactionCode: z.string().min(1),
    purpose: z.string().min(1),
    method: z.string().min(1),
    status: z.string().min(1),
    amountVnd: z.number().int().nonnegative(),
    netPaidVnd: z.number().int().nonnegative(),
    paymentUrl: z.string().nullable().optional().default(null),
    expiresAt: z.string().nullable().optional().default(null),
    succeededAt: z.string().nullable().optional().default(null),
  });

export const ServiceOrderPaymentSchema = z.union([
  OrderPaymentSummaryResponseSchema,
  PaymentLinkSchema,
]);

export const OrderPaymentRecordSchema = z
  .object({
    id: PositiveIdSchema,
    transactionCode: z.string().min(1),
    serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
    amountVnd: z.number().int().nonnegative(),
    purpose: z.string().min(1),
    method: z.string().min(1),
    status: z.string().min(1),
    createdAt: z.string().min(1),
  });

export const OrderStatusSchema = z.enum([
  "AWAITING_PAYMENT",
  "AWAITING_LAB_CONFIRMATION",
  "AWAITING_FILM",
  "AWAITING_MACHINE_ASSIGNMENT",
  "IN_PROCESSING",
  "AWAITING_TOP_UP",
  "READY_FOR_HANDOVER",
  "DELIVERED",
  "CLOSED",
  "CANCELLED",
  "SUSPENDED",
]);

export const OrderSummarySchema = z
  .object({
    id: PositiveIdSchema,
    orderCode: z.string().min(1),
    status: OrderStatusSchema,
    filmLabId: PositiveIdSchema,
    labName: z.string().nullable().optional().default(null),
    rollCount: z.number().int().nonnegative(),
    estimatedTotalVnd: z.number().int().nonnegative().nullable().optional().default(null),
    finalTotalVnd: z.number().int().nonnegative().nullable().optional().default(null),
    expectedReturnAt: z.string().nullable().optional().default(null),
    promisedReturnAt: z.string().nullable().optional().default(null),
    createdAt: z.string().min(1),
  });

export const OrderSummaryPageSchema = createPageResponseSchema(OrderSummarySchema);

export const FilmRollSchema = z
  .object({
    id: PositiveIdSchema,
    rollSequence: z.number().int().positive(),
    filmStockId: PositiveIdSchema.nullable().optional().default(null),
    filmStockNameText: z.string().nullable().optional().default(null),
    filmFormatId: PositiveIdSchema,
    filmProcessId: PositiveIdSchema,
    servicePackageId: PositiveIdSchema,
    servicePackageScanOptionId: PositiveIdSchema.nullable().optional().default(null),
    exposureCount: z.number().int().nonnegative(),
    shootingIso: z.number().int().nullable().optional().default(null),
    pushPullStops: z.number().int(),
    unitPriceVnd: z.number().int().nonnegative(),
    scanOptionPriceVnd: z.number().int().nonnegative(),
    pushPullSurchargeVnd: z.number().int().nonnegative(),
    expressSurchargeVnd: z.number().int().nonnegative().optional().default(0),
    status: z.string().min(1),
    archiveRollId: PositiveIdSchema.nullable().optional().default(null),
  });

export const OrderDetailSchema = z
  .object({
    id: PositiveIdSchema,
    orderCode: z.string().min(1),
    status: OrderStatusSchema,
    lab: z
      .object({
        id: PositiveIdSchema,
        labName: z.string().min(1),
        addressLine: z.string(),
        district: z.string(),
        province: z.string(),
      })
      .nullable()
      .optional()
      .default(null),
    serviceTier: z.string().min(1),
    filmHandoverMethod: z.string().min(1),
    paymentMethod: z.string().min(1),
    specialRequest: z.string().nullable().optional().default(null),
    customerAddressLine: z.string().nullable().optional().default(null),
    customerDistrict: z.string().nullable().optional().default(null),
    customerProvince: z.string().nullable().optional().default(null),
    customerPhone: z.string().nullable().optional().default(null),
    pickupWindowStartAt: z.string().nullable().optional().default(null),
    pickupWindowEndAt: z.string().nullable().optional().default(null),
    estimatedTotalVnd: z.number().int().nonnegative().nullable().optional().default(null),
    finalTotalVnd: z.number().int().nonnegative().nullable().optional().default(null),
    priceLockedAt: z.string().nullable().optional().default(null),
    expectedReturnAt: z.string().nullable().optional().default(null),
    promisedReturnAt: z.string().nullable().optional().default(null),
    acceptedAt: z.string().nullable().optional().default(null),
    deliveredAt: z.string().nullable().optional().default(null),
    closedAt: z.string().nullable().optional().default(null),
    cancelledAt: z.string().nullable().optional().default(null),
    cancellationReason: z.string().nullable().optional().default(null),
    cancellationFeeVnd: z.number().int().nonnegative().nullable().optional().default(null),
    keepNegativesAtLab: z.boolean().optional().default(false),
    rolls: z.array(FilmRollSchema),
    stages: z.array(
      z
        .object({
          stage: z.string().min(1),
          recordedAt: z.string().min(1),
          note: z.string().nullable().optional().default(null),
        }),
    ),
    handovers: z.array(
      z
        .object({
          id: PositiveIdSchema,
          handoverPoint: z.string().min(1),
          rollCount: z.number().int().nonnegative(),
          note: z.string().nullable().optional().default(null),
          occurredAt: z.string().min(1),
          photos: z.array(z.object({ id: PositiveIdSchema, url: z.string().min(1) })),
        }),
    ),
    payment: ServiceOrderPaymentSchema.nullable().optional().default(null),
    createdAt: z.string().min(1),
  });

export const OrderQuoteSchema = z
  .object({
    rolls: z.array(
      z
        .object({
          rollSequence: z.number().int().positive(),
          servicePackageId: PositiveIdSchema,
          packageName: z.string().min(1),
          servicePackageScanOptionId: PositiveIdSchema.nullable().optional().default(null),
          scanResolutionLabel: z.string().nullable().optional().default(null),
          pushPullStops: z.number().int(),
          unitPriceVnd: z.number().int().nonnegative(),
          scanOptionPriceVnd: z.number().int().nonnegative(),
          pushPullSurchargeVnd: z.number().int().nonnegative(),
          rollPriceVnd: z.number().int().nonnegative(),
        }),
    ),
    subtotalVnd: z.number().int().nonnegative(),
    expressSurchargeVnd: z.number().int().nonnegative(),
    deliveryFeeVnd: z.number().int().nonnegative(),
    estimatedTotalVnd: z.number().int().nonnegative(),
    expectedReturnAt: z.string().min(1),
  });

export const CreateOrderResponseSchema = z
  .object({
    id: PositiveIdSchema,
    orderCode: z.string().min(1),
  });

export const CancellationQuoteSchema = z
  .object({
    cancellable: z.boolean(),
    reasonIfNot: z.string().nullable().optional().default(null),
    netPaidVnd: z.number().int().nonnegative(),
    feeRatePercent: z.number().nonnegative(),
    feeVnd: z.number().int().nonnegative(),
    refundVnd: z.number().int().nonnegative(),
    filmReturnRequired: z.boolean(),
  });

export const ArchiveSummarySchema = z
  .object({
    archiveRollId: PositiveIdSchema,
    filmRollId: PositiveIdSchema,
    rollSequence: z.number().int().positive(),
    serviceOrderId: PositiveIdSchema,
    orderCode: z.string().min(1),
    filmLabId: PositiveIdSchema,
    labName: z.string().min(1),
    filmStockId: PositiveIdSchema.nullable().optional().default(null),
    filmStockName: z.string().nullable().optional().default(null),
    filmFormatId: PositiveIdSchema.nullable().optional().default(null),
    filmFormatName: z.string().nullable().optional().default(null),
    deliveredAt: z.string().min(1),
    previewCount: z.number().int().nonnegative(),
    coverPreviewUrl: z.string().nullable().optional().default(null),
  });

export const ArchiveSummaryPageSchema = createPageResponseSchema(ArchiveSummarySchema);

export const ArchiveRollSchema = ArchiveSummarySchema.extend({
  exposureCount: z.number().int().positive(),
  fullResolutionLink: z.string().nullable().optional().default(null),
  linkVerifiedAt: z.string().nullable().optional().default(null),
  camera: z.string().nullable().optional().default(null),
  lens: z.string().nullable().optional().default(null),
  shotOn: z.string().nullable().optional().default(null),
  location: z.string().nullable().optional().default(null),
  note: z.string().nullable().optional().default(null),
  frameCountDiscrepancyNote: z.string().nullable().optional().default(null),
  previews: z.array(
    z
      .object({
        id: PositiveIdSchema,
        frameNumber: z.number().int().positive(),
        widthPx: z.number().int().positive(),
        heightPx: z.number().int().positive(),
        sizeBytes: z.number().int().nonnegative(),
        checksumSha256: z.string().min(1),
        url: z.string().min(1),
        createdAt: z.string().min(1),
      }),
  ),
});

export const ChatCitationSchema = z
  .object({
    articleId: PositiveIdSchema,
    title: z.string().min(1),
  });

export const ChatMessageSchema = z
  .object({
    id: PositiveIdSchema,
    sender: z.enum(["USER", "ASSISTANT"]),
    content: z.string(),
    citations: z.array(ChatCitationSchema).optional().default([]),
    createdAt: z.string().min(1),
  });

export const ChatMessagePageSchema = createPageResponseSchema(ChatMessageSchema);

export const ChatAnswerSchema = z
  .object({
    sessionId: PositiveIdSchema,
    answer: z.string(),
    citations: z.array(ChatCitationSchema).optional().default([]),
    fallback: z.boolean(),
  });

export const ConsignmentListingSummarySchema = z
  .object({
    id: PositiveIdSchema,
    consignmentItemId: PositiveIdSchema,
    filmLabId: PositiveIdSchema,
    labName: z.string().nullable().optional().default(null),
    itemType: z.string().nullable().optional().default(null),
    overallGrade: z.string().nullable().optional().default(null),
    title: z.string().min(1),
    priceVnd: z.number().int().nonnegative(),
    isPickupAtLab: z.boolean(),
    isDeliveryAvailable: z.boolean(),
    status: z.string().min(1),
    thumbnailUrl: z.string().nullable().optional().default(null),
    publishedAt: z.string().min(1),
    expiresAt: z.string().min(1),
  });

export const ConsignmentListingPageSchema = createPageResponseSchema(ConsignmentListingSummarySchema);

export const ConsignmentListingDetailSchema = z
  .object({
    id: PositiveIdSchema,
    consignmentItemId: PositiveIdSchema,
    itemStatus: z.string().min(1),
    filmLabId: PositiveIdSchema,
    labName: z.string().nullable().optional().default(null),
    labAddress: z.string().nullable().optional().default(null),
    itemType: z.string().min(1),
    itemName: z.string().min(1),
    title: z.string().min(1),
    description: z.string(),
    priceVnd: z.number().int().nonnegative(),
    isPickupAtLab: z.boolean(),
    isDeliveryAvailable: z.boolean(),
    status: z.string().min(1),
    consignmentStartedAt: z.string().nullable().optional().default(null),
    publishedAt: z.string().min(1),
    expiresAt: z.string().min(1),
    conditionReport: z
      .object({
        id: PositiveIdSchema,
        consignmentItemId: PositiveIdSchema,
        itemStatus: z.string().nullable().optional().default(null),
        overallGrade: z.string().nullable().optional().default(null),
        conclusion: z.string().min(1),
        declineReason: z.string().nullable().optional().default(null),
        correctedItemName: z.string().nullable().optional().default(null),
        discrepancyNote: z.string().nullable().optional().default(null),
        filmExpiryDate: z.string().nullable().optional().default(null),
        inspectorAccountId: PositiveIdSchema,
        inspectedAt: z.string().min(1),
        checks: z.array(
          z
            .object({
              checkCode: z.string().min(1),
              result: z.string().min(1),
              note: z.string().nullable().optional().default(null),
            }),
        ),
        photos: z.array(
          z
            .object({
              id: PositiveIdSchema,
              source: z.string().nullable().optional().default(null),
              displayOrder: z.number().int().nonnegative(),
              blobKey: z.string().min(1),
              downloadUrl: z.string().nullable().optional().default(null),
            }),
        ),
      }),
  });

export const ConsignmentSlotSchema = z
  .object({
    slotStartAt: z.string().min(1),
    slotEndAt: z.string().min(1),
    capacity: z.number().int().nonnegative(),
    bookedCount: z.number().int().nonnegative(),
    available: z.boolean(),
  });

export const ConsignmentBookingResponseSchema = z.object({
  id: PositiveIdSchema,
  bookingCode: z.string().min(1),
  sellerAccountId: PositiveIdSchema,
  filmLabId: PositiveIdSchema,
  slotStartAt: z.string().min(1),
  slotEndAt: z.string().min(1),
  status: z.string().min(1),
  checkedInAt: z.string().nullable().optional().default(null),
  item: z
    .object({
      id: PositiveIdSchema,
      bookingId: PositiveIdSchema,
      itemType: z.string().min(1),
      itemName: z.string().min(1),
      sellerDescription: z.string(),
      desiredPriceVnd: z.number().int().nonnegative().nullable().optional().default(null),
      status: z.string().min(1),
      agreedPriceVnd: z.number().int().nonnegative().nullable().optional().default(null),
      createdAt: z.string().min(1),
    })
    .nullable()
    .optional()
    .default(null),
  createdAt: z.string().min(1),
});

export const PriceOfferResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.string().nullable().optional().default(null),
  agreedPriceVnd: z.number().int().nonnegative().nullable().optional().default(null),
  purpose: z.string().min(1),
  roundNumber: z.number().int().positive(),
  offeredByParty: z.string().min(1),
  offeredByAccountId: PositiveIdSchema,
  priceVnd: z.number().int().nonnegative(),
  justification: z.string(),
  status: z.string().min(1),
  responseDueAt: z.string().min(1),
  respondedAt: z.string().nullable().optional().default(null),
  createdAt: z.string().min(1),
});

export const ConsignmentSaleResponseSchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  consignmentListingId: PositiveIdSchema,
  listingStatus: z.string().min(1),
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.string().min(1),
  filmLabId: PositiveIdSchema,
  buyerAccountId: PositiveIdSchema,
  paymentMethod: z.string().min(1),
  handoverMethod: z.string().min(1),
  status: z.string().min(1),
  itemPriceVnd: z.number().int().nonnegative(),
  shippingFeeVnd: z.number().int().nonnegative(),
  totalVnd: z.number().int().nonnegative(),
  consignmentFeeRate: z.number().nonnegative(),
  consignmentFeeVnd: z.number().int().nonnegative(),
  commissionRate: z.number().nonnegative(),
  commissionVnd: z.number().int().nonnegative(),
  sellerPayoutVnd: z.number().int().nonnegative(),
  paymentDueAt: z.string().min(1),
  handedOverAt: z.string().nullable().optional().default(null),
  returnWindowEndsAt: z.string().nullable().optional().default(null),
  paymentLink: PaymentLinkSchema.nullable().optional().default(null),
  createdAt: z.string().min(1),
});

export const PayoutAccountSchema = z.object({
  id: PositiveIdSchema.optional(),
  filmLabId: PositiveIdSchema.nullable().optional().default(null),
  bankName: z.string().min(1),
  bankAccountNumber: z.string().min(1),
  accountHolderName: z.string().min(1),
  updatedAt: z.string().nullable().optional().default(null),
});

export const PaymentByCodeResponseSchema = z.object({
  id: PositiveIdSchema,
  transactionCode: z.string().min(1),
  purpose: z.string().min(1),
  direction: z.string().min(1),
  method: z.string().min(1),
  status: z.string().min(1),
  amountVnd: z.number().int().nonnegative(),
  serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
  paymentUrl: z.string().nullable().optional().default(null),
  succeededAt: z.string().nullable().optional().default(null),
  failureReason: z.string().nullable().optional().default(null),
  createdAt: z.string().min(1),
});

export const VnpaySandboxUrlSchema = z
  .object({
    paymentUrl: z.string().min(1),
  });
