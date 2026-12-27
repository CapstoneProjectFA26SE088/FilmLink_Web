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

export const PaperSurfaceSchema = z.enum(["GLOSS", "LUSTRE", "MATTE"]);
export const ProfileSourceSchema = z.enum(["AI", "LAB_DEFAULT", "NEUTRAL", "MANUAL"]);

export const ScanProfileSchema = z.object({
  temperature: z.number().int().min(-100).max(100),
  tint: z.number().int().min(-100).max(100),
  saturation: z.number().int().min(-100).max(100),
  contrast: z.number().int().min(-100).max(100),
  density: z.number().min(-2).max(2),
});

export const PrintProfileSchema = z.object({
  brightness: z.number().int().min(-100).max(100),
  cyan: z.number().int().min(-50).max(50),
  magenta: z.number().int().min(-50).max(50),
  yellow: z.number().int().min(-50).max(50),
  paperSurface: PaperSurfaceSchema.nullable().optional().default("LUSTRE"),
});

export const ScanPrintProfileSchema = z.object({
  scan: ScanProfileSchema,
  print: PrintProfileSchema,
});

export const PrintSizeSchema = z.object({
  id: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().nullable().optional().default(null),
  widthMm: z.number().int().positive(),
  heightMm: z.number().int().positive(),
  status: z.string().min(1),
});

export const PrintPriceTierSchema = z.object({
  minQuantity: z.number().int().min(1).max(500),
  unitPriceVnd: z.number().int().min(1),
});

export const PrintSizePriceSchema = z.object({
  printSizeId: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
  tiers: z.array(PrintPriceTierSchema),
});

export const PrintPriceListSchema = z.object({
  sizes: z.array(PrintSizePriceSchema),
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
    printPrices: z.array(PrintSizePriceSchema).optional().default([]),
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

export const ScheduleChangeResponseStatusSchema = z.enum([
  "NOT_REQUIRED",
  "PENDING",
  "WAIT",
  "CANCEL",
  "TRANSFER",
]);

export const ScheduleChangeSchema = z.object({
  id: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema,
  machineIncidentId: PositiveIdSchema.nullable().optional().default(null),
  stepApplied: z.string().min(1),
  oldPromisedAt: z.string().nullable().optional().default(null),
  newPromisedAt: z.string().nullable().optional().default(null),
  requiresResponse: z.boolean(),
  responseDueAt: z.string().nullable().optional().default(null),
  customerChoice: z.enum(["WAIT", "CANCEL", "TRANSFER"]).nullable().optional().default(null),
  // .catch(null): a status value added later by the backend must not break the whole order page.
  customerResponseStatus: ScheduleChangeResponseStatusSchema.nullable().optional().default(null).catch(null),
  customerNote: z.string().nullable().optional().default(null),
  respondedAt: z.string().nullable().optional().default(null),
  createdAt: z.string().nullable().optional().default(null),
});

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
    scheduleChanges: z.array(ScheduleChangeSchema).optional().default([]),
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
    scanProfile: ScanProfileSchema.nullable().optional().default(null),
    scanProfileSource: ProfileSourceSchema.nullable().optional().default(null),
    damageNote: z.string().nullable().optional().default(null),
    // .catch(null): chỉ để hiển thị, backend đổi trường này không được làm hỏng cả trang đơn.
    film: z
      .object({
        displayName: z.string().min(1),
        filmStock: z.object({ manufacturer: z.string(), name: z.string().min(1) }).nullable().optional().default(null),
        format: z.object({ code: z.string().min(1), displayName: z.string().min(1) }),
        process: z.object({ code: z.string().min(1), displayName: z.string().min(1) }),
      })
      .nullable()
      .optional()
      .default(null)
      .catch(null),
  });

export const OrderPrintLineSchema = z.object({
  id: PositiveIdSchema,
  filmRollId: PositiveIdSchema.nullable().optional().default(null),
  rollSequence: z.number().int().positive().nullable().optional().default(null),
  printSizeId: PositiveIdSchema,
  code: z.string().min(1).nullable().optional().default(null),
  displayName: z.string().min(1).nullable().optional().default(null),
  widthMm: z.number().int().positive().nullable().optional().default(null),
  heightMm: z.number().int().positive().nullable().optional().default(null),
  quantity: z.number().int().positive(),
  unitPriceVnd: z.number().int().nonnegative(),
  amountVnd: z.number().int().nonnegative(),
  billable: z.boolean().optional().default(true),
  printProfile: PrintProfileSchema.nullable().optional().default(null),
  printProfileSource: ProfileSourceSchema.nullable().optional().default(null),
});

export const PrintLineQuoteSchema = z.object({
  printSizeId: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
  quantity: z.number().int().positive(),
  rollSequence: z.number().int().positive().nullable().optional().default(null),
  unitPriceVnd: z.number().int().nonnegative(),
  amountVnd: z.number().int().nonnegative(),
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
    filmReturnPending: z.boolean().optional().default(false),
    rolls: z.array(FilmRollSchema),
    printLines: z.array(OrderPrintLineSchema).optional().default([]),
    printSubtotalVnd: z.number().int().nonnegative().optional().default(0),
    outstandingVnd: z.number().int().nonnegative().nullable().optional().default(null),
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
    scheduleChanges: z.array(ScheduleChangeSchema).optional().default([]),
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
    printLines: z.array(PrintLineQuoteSchema).optional().default([]),
    printSubtotalVnd: z.number().int().nonnegative().optional().default(0),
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

export const ArchiveRollSchema = z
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
    exposureCount: z.number().int().positive(),
    fullResolutionLink: z.string().nullable().optional().default(null),
    linkVerifiedAt: z.string().nullable().optional().default(null),
    deliveredAt: z.string().min(1),
    camera: z.string().nullable().optional().default(null),
    lens: z.string().nullable().optional().default(null),
    shotOn: z.string().nullable().optional().default(null),
    location: z.string().nullable().optional().default(null),
    note: z.string().nullable().optional().default(null),
    frameCountDiscrepancyNote: z.string().nullable().optional().default(null),
    previews: z.array(
      z.object({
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

export const PaymentReturnSchema = z.object({
  transactionCode: z.string().nullable().optional().default(null),
  success: z.boolean(),
  responseCode: z.string().nullable().optional().default(null),
  message: z.string().nullable().optional().default(null),
  amountVnd: z.number().int().nonnegative().nullable().optional().default(null),
  serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
  consignmentSaleId: PositiveIdSchema.nullable().optional().default(null),
  paymentStatus: z.string().nullable().optional().default(null),
});

export const NotificationTypeSchema = z.enum([
  "SECURITY",
  "ORDER_STATUS",
  "PAYMENT",
  "COMMISSION_DEBT",
  "MARKETPLACE",
  "MODERATION",
  "COMMUNITY",
  "SYSTEM",
]);

export const NotificationResponseSchema = z.object({
  id: PositiveIdSchema,
  type: NotificationTypeSchema,
  title: z.string().min(1),
  content: z.string(),
  linkPath: z.string().nullable().optional().default(null),
  targetType: z.string().nullable().optional().default(null),
  targetId: PositiveIdSchema.nullable().optional().default(null),
  read: z.boolean(),
  readAt: z.string().nullable().optional().default(null),
  createdAt: z.string().min(1),
});

export const NotificationPageSchema = createPageResponseSchema(NotificationResponseSchema);

export const NotificationUnreadCountSchema = z.object({
  count: z.number().int().nonnegative(),
});

export const NotificationReadAllSchema = z.object({
  updated: z.number().int().nonnegative(),
});

export const FilmLabDefaultProfileResponseSchema = z.object({
  profile: ScanPrintProfileSchema.nullable().optional().default(null),
});

export const ProfileRangeSpecSchema = z.object({
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
});

export const ScanPrintProfileRangesResponseSchema = z.object({
  scan: z.record(z.string(), ProfileRangeSpecSchema),
  print: z.record(z.string(), ProfileRangeSpecSchema),
  paperSurfaces: z.array(PaperSurfaceSchema),
  defaultPaperSurface: PaperSurfaceSchema,
});

export const ScanPrintProfileResponseSchema = z.object({
  source: ProfileSourceSchema,
  profile: ScanPrintProfileSchema,
  explanations: z.record(z.string(), z.string()).optional().default({}),
  fallbackMessage: z.string().nullable().optional().default(null),
  clampedFields: z.array(z.string()).optional().default([]),
});

export const SimulationFormatPresetSchema = z.enum(["35MM", "120_645", "120_66", "120_67"]);

export const SimulationFilmStockSchema = z.object({
  filmStockId: PositiveIdSchema,
  manufacturer: z.string().min(1),
  stockName: z.string().min(1),
  iso: z.number().int().nullable().optional().default(null),
  monochrome: z.boolean(),
});

export const FilmSimulationResponseSchema = z.object({
  id: PositiveIdSchema,
  filmStockId: PositiveIdSchema,
  filmStockName: z.string().min(1),
  formatPreset: SimulationFormatPresetSchema,
  pushPullStops: z.number().int().min(-1).max(2),
  previewUrl: z.string().min(1),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  outputSha256: z.string().min(1),
  expiresAt: z.string().min(1),
  notice: z.string().min(1),
});

export const BuyerSaleListingBriefSchema = z.object({
  id: PositiveIdSchema,
  title: z.string().min(1).nullable().optional().default(null),
  thumbnailUrl: z.string().nullable().optional().default(null),
});

export const BuyerSaleResponseSchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  status: z.string().min(1),
  listing: BuyerSaleListingBriefSchema.nullable().optional().default(null),
  listingId: PositiveIdSchema.nullable().optional().default(null),
  listingTitle: z.string().nullable().optional().default(null),
  thumbnailUrl: z.string().nullable().optional().default(null),
  filmLabId: PositiveIdSchema.nullable().optional().default(null),
  labName: z.string().nullable().optional().default(null),
  paymentMethod: z.string().min(1),
  handoverMethod: z.string().min(1),
  totalVnd: z.number().int().nonnegative(),
  paymentDueAt: z.string().min(1),
  handedOverAt: z.string().nullable().optional().default(null),
  cancellationReason: z.string().nullable().optional().default(null),
});

export const BuyerSalePageSchema = createPageResponseSchema(BuyerSaleResponseSchema);

export const PendingOfferSchema = z.object({
  id: PositiveIdSchema,
  roundNumber: z.number().int().positive(),
  offeredByParty: z.string().min(1),
  priceVnd: z.number().int().nonnegative(),
  justification: z.string(),
  responseDueAt: z.string().min(1),
});

export const ListingBriefSchema = z.object({
  id: PositiveIdSchema,
  status: z.string().min(1),
  priceVnd: z.number().int().nonnegative(),
});

export const ConsignmentItemOverviewSchema = z.object({
  id: PositiveIdSchema,
  itemName: z.string().min(1),
  itemType: z.string().min(1),
  status: z.string().min(1),
  closingReason: z.string().nullable().optional().default(null),
  filmLabId: PositiveIdSchema.nullable().optional().default(null),
  labName: z.string().nullable().optional().default(null),
  sellerAccountId: PositiveIdSchema.nullable().optional().default(null),
  sellerName: z.string().nullable().optional().default(null),
  grade: z.string().nullable().optional().default(null),
  desiredPriceVnd: z.number().int().nonnegative().nullable().optional().default(null),
  agreedPriceVnd: z.number().int().nonnegative().nullable().optional().default(null),
  priceAgreedAt: z.string().nullable().optional().default(null),
  collectionDueAt: z.string().nullable().optional().default(null),
  pendingOffer: PendingOfferSchema.nullable().optional().default(null),
  listing: ListingBriefSchema.nullable().optional().default(null),
  listingId: PositiveIdSchema.nullable().optional().default(null),
  listingStatus: z.string().nullable().optional().default(null),
  saleStatus: z.string().nullable().optional().default(null),
  sellerPayoutVnd: z.number().int().nonnegative().nullable().optional().default(null),
});

export const ConsignmentItemOverviewPageSchema = createPageResponseSchema(ConsignmentItemOverviewSchema);

export const ConsignmentItemDetailSchema = z.object({
  item: ConsignmentItemOverviewSchema,
  sellerName: z.string().min(1).nullable().optional().default(null),
  sellerPhone: z.string().nullable().optional().default(null),
  sellerDescription: z.string().nullable().optional().default(null),
  offers: z.array(PriceOfferResponseSchema),
  conditionReport: ConsignmentListingDetailSchema.shape.conditionReport.nullable().optional().default(null),
});

export const SellerBookingSummarySchema = z.object({
  id: PositiveIdSchema,
  bookingCode: z.string().min(1),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1).nullable().optional().default(null),
  slotStartAt: z.string().min(1),
  slotEndAt: z.string().min(1),
  status: z.string().min(1),
  checkedInAt: z.string().nullable().optional().default(null),
  itemCount: z.number().int().nonnegative(),
});

export const SellerBookingSummaryPageSchema = createPageResponseSchema(SellerBookingSummarySchema);

export const SellerSaleSummarySchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  itemName: z.string().min(1).nullable().optional().default(null),
  status: z.string().min(1),
  itemPriceVnd: z.number().int().nonnegative(),
  consignmentFeeVnd: z.number().int().nonnegative(),
  commissionVnd: z.number().int().nonnegative(),
  sellerPayoutVnd: z.number().int().nonnegative(),
  handedOverAt: z.string().nullable().optional().default(null),
  returnWindowEndsAt: z.string().nullable().optional().default(null),
  payoutStatus: z.string().nullable().optional().default(null),
});

export const SellerSaleSummaryPageSchema = createPageResponseSchema(SellerSaleSummarySchema);

export const LabBookingSummarySchema = z.object({
  id: PositiveIdSchema,
  bookingCode: z.string().min(1),
  sellerAccountId: PositiveIdSchema,
  sellerName: z.string().min(1).nullable().optional().default(null),
  slotStartAt: z.string().min(1),
  status: z.string().min(1),
  itemName: z.string().min(1).nullable().optional().default(null),
});

export const LabSaleSummarySchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  itemName: z.string().min(1).nullable().optional().default(null),
  buyerAccountId: PositiveIdSchema,
  buyerName: z.string().min(1).nullable().optional().default(null),
  paymentMethod: z.string().min(1),
  handoverMethod: z.string().min(1),
  status: z.string().min(1),
  totalVnd: z.number().int().nonnegative(),
  paymentDueAt: z.string().min(1),
});

export const LabSaleSummaryPageSchema = createPageResponseSchema(LabSaleSummarySchema);

export const PayoutItemSchema = z.object({
  id: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
  consignmentSaleId: PositiveIdSchema.nullable().optional().default(null),
  amountVnd: z.number().int(),
});

export const PayoutResponseSchema = z.object({
  id: PositiveIdSchema,
  payoutCode: z.string().min(1),
  recipientType: z.string().min(1),
  filmLabId: PositiveIdSchema.nullable().optional().default(null),
  recipientAccountId: PositiveIdSchema.nullable().optional().default(null),
  amountVnd: z.number().int().nonnegative(),
  status: z.string().min(1),
  bankName: z.string().nullable().optional().default(null),
  bankAccountNumber: z.string().nullable().optional().default(null),
  accountHolderName: z.string().nullable().optional().default(null),
  receiptBlobKey: z.string().nullable().optional().default(null),
  receiptUrl: z.string().nullable().optional().default(null),
  executedByAccountId: PositiveIdSchema.nullable().optional().default(null),
  paidAt: z.string().nullable().optional().default(null),
  failureReason: z.string().nullable().optional().default(null),
  version: z.number().int().nonnegative(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  items: z.array(PayoutItemSchema).optional().default([]),
});

export const PayoutPageSchema = createPageResponseSchema(PayoutResponseSchema);

export const MachineIncidentSchema = z.object({
  id: PositiveIdSchema,
  machineId: PositiveIdSchema,
  machineCode: z.string().min(1),
  cause: z.string().min(1),
  description: z.string().nullable().optional().default(null),
  unavailableFrom: z.string().min(1),
  expectedAvailableAt: z.string().nullable().optional().default(null),
  machineStatusAfter: z.string().min(1),
  reportedByAccountId: PositiveIdSchema,
  resolvedAt: z.string().nullable().optional().default(null),
  affectedOrderCount: z.number().int().nonnegative(),
  scheduleChanges: z.array(ScheduleChangeSchema).optional().default([]),
  createdAt: z.string().min(1),
});

// --- UC73: lịch công suất máy và đơn trong từng ngày ---
const RollCountSchema = z.number().int().nonnegative();

export const LabScheduleDaySchema = z.object({
  date: z.string().min(1),
  workingDay: z.boolean(),
  capacityRolls: RollCountSchema,
  allocatedRolls: RollCountSchema,
  expressCapacityRolls: RollCountSchema,
  expressAllocatedRolls: RollCountSchema,
  standardAllocatedRolls: RollCountSchema,
  reducedByIncident: z.boolean(),
  byProcessFormat: z.array(
    z.object({
      filmProcessId: PositiveIdSchema,
      filmProcessName: z.string(),
      filmFormatId: PositiveIdSchema,
      filmFormatName: z.string(),
      capacityRolls: RollCountSchema,
      allocatedRolls: RollCountSchema,
    }),
  ),
  atRiskOrderCount: RollCountSchema,
});

export const LabScheduleSchema = z.object({
  from: z.string().min(1),
  days: z.number().int().positive(),
  expressDailyCapPercent: z.number().int().nullable(),
  items: z.array(LabScheduleDaySchema),
});

export const LabScheduleOrderListSchema = z.array(
  z.object({
    orderId: PositiveIdSchema,
    orderCode: z.string().min(1),
    serviceTier: z.string().min(1),
    rollCount: RollCountSchema,
    filmProcessName: z.string(),
    filmFormatName: z.string(),
    promisedReturnAt: z.string().nullable(),
    atRisk: z.boolean(),
  }),
);

// --- UC14: khách hàng của lab ---
export const LabCustomerPageSchema = createPageResponseSchema(
  z.object({
    accountId: PositiveIdSchema,
    displayName: z.string(),
    orderCount: z.number().int().nonnegative(),
    totalServiceValueVnd: z.number().int().nonnegative(),
    lastOrderAt: z.string().min(1),
    accountLocked: z.boolean(),
    contactPhone: z.string().nullable(),
  }),
);

export const LabCustomerOrderPageSchema = createPageResponseSchema(
  z.object({
    orderId: PositiveIdSchema,
    orderCode: z.string().min(1),
    status: z.string().min(1),
    createdAt: z.string().min(1),
    rollCount: RollCountSchema,
    totalVnd: z.number().int().nonnegative(),
  }),
);

// --- UC78: chuyển âm bản thành dương bản ---
export const ColorBalanceSchema = z.object({
  temperature: z.number().int(),
  tint: z.number().int(),
  explanation: z.string().nullish(),
});

export const NegativeFilmTypeSchema = z.enum(["C41", "BW"]);

export const NegativeConversionSchema = z.object({
  id: PositiveIdSchema,
  filmType: NegativeFilmTypeSchema,
  frameDetected: z.boolean(),
  width: z.number().int().nullish(),
  height: z.number().int().nullish(),
  neutralUrl: z.string().nullish(),
  suggestedUrl: z.string().nullish(),
  invertedSha256: z.string().nullish(),
  suggestedBalance: ColorBalanceSchema.nullish(),
  balanceSource: z.string().nullish(),
  messageCode: z.string().nullish(),
  expiresAt: z.string().nullish(),
  savedAt: z.string().nullish(),
  savedUrl: z.string().nullish(),
  savedSha256: z.string().nullish(),
  savedBalance: ColorBalanceSchema.nullish(),
});

export const NegativeConversionPageSchema = createPageResponseSchema(NegativeConversionSchema);

// --- UC18: AI gợi ý Film Lab ---
export const LabRecommendationItemSchema = z.object({
  labId: PositiveIdSchema,
  name: z.string(),
  address: z.string().nullish(),
  distanceKm: z.number().nullish(),
  score: z.number(),
  reason: z.string().nullish(),
  sponsored: z.boolean().nullish(),
  averageRating: z.number().nullish(),
  onTimeRate: z.number().nullish(),
  minPriceVnd: z.number().nullish(),
});

export const LabRecommendationResponseSchema = z.object({
  items: z.array(LabRecommendationItemSchema),
  fallback: z.boolean().nullish(),
  messageCode: z.string().nullish(),
  coldStart: z.boolean().nullish(),
  radiusKm: z.number().nullish(),
  radiusExpandedTo: z.number().nullish(),
  notice: z.string().nullish(),
  generatedAt: z.string().nullish(),
  cached: z.boolean().nullish(),
});

// --- UC17: so sánh Film Lab ---
export const FilmLabOfferSchema = z.object({
  filmFormat: CatalogRefSchema,
  filmProcess: CatalogRefSchema,
  minPriceVnd: z.number().nonnegative(),
  minTurnaroundDays: z.number().int().nonnegative().nullish(),
});

export const FilmLabComparisonItemSchema = z.object({
  id: PositiveIdSchema,
  labName: z.string(),
  addressLine: z.string().nullish(),
  district: z.string().nullish(),
  province: z.string().nullish(),
  distanceKm: z.number().nullish(),
  filmFormats: z.array(CatalogRefSchema).default([]),
  filmProcesses: z.array(CatalogRefSchema).default([]),
  offers: z.array(FilmLabOfferSchema).default([]),
  printAvailable: z.boolean().nullish(),
  standardTurnaroundDaysMin: z.number().int().nullish(),
  standardTurnaroundDaysMax: z.number().int().nullish(),
  expressCommitmentWorkingDays: z.number().int().nullish(),
  averageRating: z.number().nullish(),
  reviewCount: z.number().int().nullish(),
  onTimeRate: z.number().nullish(),
  acceptingOrders: z.boolean().nullish(),
});

export const FilmLabComparisonSchema = z.object({
  labs: z.array(FilmLabComparisonItemSchema),
});

// --- Geocoding ---
export const GeocodeSchema = z.object({
  formattedAddress: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  placeId: z.string().nullish(),
  /** Backend-parsed administrative units; district/ward follow the pre-2025 boundaries. */
  province: z.string().nullish(),
  district: z.string().nullish(),
  ward: z.string().nullish(),
});

export const AddressSuggestionSchema = z.object({
  placeId: z.string().min(1),
  description: z.string(),
  mainText: z.string().nullish(),
  secondaryText: z.string().nullish(),
});


// ---- Lab reviews (UC37, UC38) ----
export const CommunityPhotoSchema = z.object({
  id: z.number().int(),
  displayOrder: z.number().int().nullish(),
  url: z.string().min(1),
});

export const LabReviewStatusSchema = z.enum(["VISIBLE", "HIDDEN", "REMOVED"]);

export const LabReviewSchema = z.object({
  id: z.number().int(),
  serviceOrderId: z.number().int().nullish(),
  orderCode: z.string().nullish(),
  filmLabId: z.number().int().nullish(),
  labName: z.string().nullish(),
  rating: z.number().int().min(1).max(5),
  content: z.string(),
  photos: z.array(CommunityPhotoSchema).nullish().transform((photos) => photos ?? []),
  status: LabReviewStatusSchema.nullish(),
  author: z
    .object({ id: z.number().int().nullish(), displayName: z.string().nullish(), avatarUrl: z.string().nullish() })
    .nullish(),
  labReply: z.string().nullish(),
  labRepliedAt: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string().nullish(),
  editableUntil: z.string().nullish(),
});
export const LabReviewPageSchema = createPageResponseSchema(LabReviewSchema);

export const LabReviewSummarySchema = z.object({
  averageRating: z.number().nullish(),
  reviewCount: z.number().int().nonnegative(),
  distribution: z.record(z.string(), z.number().int().nonnegative()).nullish(),
});

// ---- Content reports (UC49) ----
export const ReportTargetTypeSchema = z.enum([
  "PHOTO_FEED_POST",
  "PHOTO_FEED_COMMENT",
  "LAB_REVIEW",
  "FORUM_THREAD",
  "FORUM_ANSWER",
  "CONSIGNMENT_LISTING",
]);
export const ViolationTypeSchema = z.enum([
  "SPAM",
  "FRAUD",
  "INAPPROPRIATE_CONTENT",
  "MISINFORMATION",
  "COPYRIGHT_INFRINGEMENT",
  "OTHER",
]);
export const MyContentReportSchema = z.object({
  id: z.number().int(),
  targetType: z.string(),
  targetId: z.number().int(),
  violationType: z.string(),
  description: z.string().nullish(),
  status: z.string(),
  outcome: z.string().nullish(),
  createdAt: z.string(),
  handledAt: z.string().nullish(),
});
export const MyContentReportPageSchema = createPageResponseSchema(MyContentReportSchema);

// ---- AI image analysis (UC40) ----
const ImageAnalysisFilmStockSchema = z.object({ id: z.number().int(), name: z.string().nullish() });
export const ImageAnalysisSchema = z.object({
  id: z.number().int(),
  scanFileId: z.number().int(),
  status: z.enum(["PENDING", "RETRYING", "COMPLETED", "FAILED"]),
  attemptCount: z.number().int().nullish(),
  suggestedFilmStock: ImageAnalysisFilmStockSchema.nullish(),
  confidence: z.number().nullish(),
  lowConfidence: z.boolean().nullish(),
  styleTags: z.array(z.string()).nullish().transform((tags) => tags ?? []),
  description: z.string().nullish(),
  confirmed: z.boolean().nullish(),
  confirmedStyleTags: z.array(z.string()).nullish(),
  correctedFilmStock: ImageAnalysisFilmStockSchema.nullish(),
  confirmedAt: z.string().nullish(),
  correctedAt: z.string().nullish(),
});
export const SimilarImageSchema = z.object({
  analysisId: z.number().int(),
  scanFileId: z.number().int(),
  archiveRollId: z.number().int(),
  previewUrl: z.string().nullish(),
  similarity: z.number(),
  filmStock: ImageAnalysisFilmStockSchema.nullish(),
});

// ---- Lab recommendation criteria (UC18) ----
export const LabRecommendationCriteriaSchema = z.object({
  scoreRange: z.string().nullish(),
  deterministic: z.boolean().nullish(),
  criteria: z
    .array(z.object({ code: z.string().nullish(), label: z.string().nullish(), weight: z.number().nullish(), description: z.string().nullish() }))
    .nullish()
    .transform((items) => items ?? []),
  neutralValue: z.number().nullish(),
  neutralRule: z.string().nullish(),
  missingLocationRule: z.string().nullish(),
  hardFilters: z.array(z.string()).nullish(),
  exclusions: z.array(z.string()).nullish(),
  notUsed: z.array(z.string()).nullish(),
  tieBreak: z.string().nullish(),
  aiRole: z.string().nullish(),
});

// ---- Lab order progress tree (UC22, N-10) ----
const ProgressStateSchema = z.enum(["DONE", "CURRENT", "UPCOMING", "SKIPPED", "CANCELLED"]);
export const LabOrderProgressSchema = z.object({
  orderId: z.number().int(),
  orderCode: z.string().nullish(),
  status: z.string(),
  currentStep: z.string().nullish(),
  blocked: z.object({ reason: z.string().nullish(), statusBeforeSuspension: z.string().nullish() }).nullish(),
  steps: z
    .array(
      z.object({
        code: z.string(),
        label: z.string().nullish(),
        state: ProgressStateSchema,
        at: z.string().nullish(),
        dueAt: z.string().nullish(),
        overdue: z.boolean().nullish(),
        note: z.string().nullish(),
        children: z
          .array(z.object({ code: z.string(), label: z.string().nullish(), state: ProgressStateSchema, at: z.string().nullish() }))
          .nullish(),
      }),
    )
    .nullish()
    .transform((steps) => steps ?? []),
  rollSummary: z
    .object({
      total: z.number().int().nullish(),
      received: z.number().int().nullish(),
      notReceived: z.number().int().nullish(),
      damaged: z.number().int().nullish(),
      readyForDelivery: z.number().int().nullish(),
    })
    .nullish(),
  actions: z
    .array(z.object({ code: z.string(), label: z.string().nullish(), enabled: z.boolean().nullish(), disabledReason: z.string().nullish() }))
    .nullish()
    .transform((actions) => actions ?? []),
  generatedAt: z.string().nullish(),
});
