import test from "node:test";
import assert from "node:assert/strict";

import {
  formatCountdown,
  isTemporaryLockoutError,
  isUnverifiedAccountError,
  isValidOptionalVnPhone,
  LOGIN_LOCKOUT_SECONDS,
  mapAuthProblemMessage,
  OTP_EXPIRY_SECONDS,
} from "../src/lib/auth-feedback.ts";
import {
  buildLabComparisonResult,
  filterLabsBySearchQuery,
  parseCompareIdsParam,
  serializeCompareIdsParam,
  toggleCompareId,
} from "../src/lib/lab-compare.ts";

test("auth feedback helpers handle lockout duration, VN phones, and error codes", () => {
  assert.equal(formatCountdown(LOGIN_LOCKOUT_SECONDS), "15:00");
  assert.equal(formatCountdown(OTP_EXPIRY_SECONDS), "05:00");
  assert.equal(isValidOptionalVnPhone(""), true);
  assert.equal(isValidOptionalVnPhone("0912345678"), true);
  assert.equal(isValidOptionalVnPhone("+84912345678"), true);
  assert.equal(isValidOptionalVnPhone("12345"), false);
  assert.equal(isUnverifiedAccountError("ACCOUNT_NOT_VERIFIED"), true);
  assert.equal(isTemporaryLockoutError("ACCOUNT_TEMPORARILY_LOCKED"), true);
  assert.match(mapAuthProblemMessage("ACCOUNT_OTP_INVALID"), /OTP/);
});

test("parseCompareIdsParam and toggleCompareId enforce 1..3 unique positive ids", () => {
  assert.deepEqual(parseCompareIdsParam("3, 1, 3, -4, abc, 7, 9"), [3, 1, 7]);
  assert.equal(serializeCompareIdsParam([3, 1, 7, 9]), "3,1,7");

  const added = toggleCompareId([1, 2], 3);
  assert.deepEqual(added, { ids: [1, 2, 3], limitReached: false });

  const blocked = toggleCompareId([1, 2, 3], 4);
  assert.deepEqual(blocked, { ids: [1, 2, 3], limitReached: true });

  const removed = toggleCompareId([1, 2, 3], 2);
  assert.deepEqual(removed, { ids: [1, 3], limitReached: false });
});

test("filterLabsBySearchQuery normalizes Vietnamese diacritics across name and address", () => {
  const labs = [
    {
      id: 1,
      labName: "Sài Gòn Analog Lab",
      addressLine: "12 Nguyễn Huệ",
      district: "Quận 1",
      province: "TP.HCM",
      coverImageUrl: null,
      minPriceVnd: 95000,
      distanceKm: 1.2,
    },
    {
      id: 2,
      labName: "Hanoi Film House",
      addressLine: "45 Hàng Bông",
      district: "Hoàn Kiếm",
      province: "Hà Nội",
      coverImageUrl: null,
      minPriceVnd: 110000,
      distanceKm: 4.5,
    },
  ];
  assert.equal(filterLabsBySearchQuery(labs, "sai gon quan 1").length, 1);
  assert.equal(filterLabsBySearchQuery(labs, "hoan kiem").length, 1);
  assert.equal(filterLabsBySearchQuery(labs, "").length, 2);
});

test("buildLabComparisonResult marks cheapest/fastest only when specs align", () => {
  const pkgA = {
    id: 10,
    packageName: "C-41 Scan",
    serviceType: { id: 1, code: "DEV_SCAN", displayName: "Tráng & Scan" },
    filmProcess: { id: 1, code: "C41", displayName: "C-41" },
    filmFormat: { id: 1, code: "135", displayName: "35mm" },
    priceVnd: 90000,
    turnaroundDays: 3,
    pushPullAvailable: true,
    pushPullSurchargePerStopVnd: 15000,
    scanOptions: [{ id: 100, resolutionLabel: "4000px", priceVnd: 20000 }],
  };
  const pkgB = {
    ...pkgA,
    id: 20,
    priceVnd: 110000,
    turnaroundDays: 1,
    pushPullAvailable: false,
    scanOptions: [],
  };

  const aligned = buildLabComparisonResult(
    [
      {
        labId: 1,
        summary: null,
        detail: {
          id: 1,
          labName: "Lab A",
          description: null,
          addressLine: "1 A",
          district: "Q1",
          province: "HCM",
          latitude: null,
          longitude: null,
          openingHours: [{ dayOfWeek: 6, closed: false, opensAt: "09:00:00", closesAt: "18:00:00" }],
          images: [],
          packages: [pkgA],
        },
        isLoading: false,
        errorMessage: null,
      },
      {
        labId: 2,
        summary: null,
        detail: {
          id: 2,
          labName: "Lab B",
          description: null,
          addressLine: "2 B",
          district: "Q3",
          province: "HCM",
          latitude: null,
          longitude: null,
          openingHours: [{ dayOfWeek: 6, closed: true, opensAt: null, closesAt: null }],
          images: [],
          packages: [pkgB],
        },
        isLoading: false,
        errorMessage: null,
      },
    ],
    { serviceTypeId: null, processId: null, formatId: null },
  );

  assert.equal(aligned.specsAligned, true);
  assert.equal(aligned.columns[0].isCheapest, true);
  assert.equal(aligned.columns[0].isFastest, false);
  assert.equal(aligned.columns[0].openWeekend, true);
  assert.equal(aligned.columns[1].isCheapest, false);
  assert.equal(aligned.columns[1].isFastest, true);
  assert.equal(aligned.columns[1].openWeekend, false);
});
