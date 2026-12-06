import assert from "node:assert/strict";
import test from "node:test";
import {
  ALLOWED_BACKEND_PREFIXES,
  createSingleFlightRefresher,
  hasValidMagicBytes,
  hasValidPathSegments,
  isAllowedBackendPrefix,
  isValidUploadedFile,
} from "../src/lib/server/bff-security.ts";

test("allows all 18 backend prefixes across 5 Web roles and rejects unknown prefixes", () => {
  const expected = [
    "accounts",
    "admin",
    "chatbot",
    "commission-debts",
    "commissions",
    "consignment-listings",
    "consignments",
    "delivery",
    "film-formats",
    "film-labs",
    "film-processes",
    "film-stocks",
    "lab",
    "me",
    "orders",
    "payments",
    "public",
    "service-types",
  ];
  assert.equal(ALLOWED_BACKEND_PREFIXES.size, expected.length);
  for (const prefix of expected) {
    assert.equal(isAllowedBackendPrefix([prefix, "123"]), true, `expected ${prefix} to be allowed`);
  }
  for (const forbidden of ["auth", "actuator", "internal", "swagger-ui", "graphql"]) {
    assert.equal(isAllowedBackendPrefix([forbidden]), false, `expected ${forbidden} to be rejected`);
  }
  assert.equal(hasValidPathSegments(["orders", "..", "admin"]), false);
  assert.equal(hasValidPathSegments(["orders", "123"]), true);
});

test("validates JPEG, PNG, WebP, and PDF magic bytes and rejects spoofed MIME types", async () => {
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const webpBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const htmlBytes = new TextEncoder().encode("<script>alert(1)</script>");

  assert.equal(hasValidMagicBytes(jpegBytes, "image/jpeg"), true);
  assert.equal(hasValidMagicBytes(pngBytes, "image/png"), true);
  assert.equal(hasValidMagicBytes(webpBytes, "image/webp"), true);
  assert.equal(hasValidMagicBytes(pdfBytes, "application/pdf"), true);

  assert.equal(hasValidMagicBytes(htmlBytes, "image/jpeg"), false);
  assert.equal(hasValidMagicBytes(pngBytes, "image/jpeg"), false);
  assert.equal(hasValidMagicBytes(jpegBytes, "application/pdf"), false);

  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
  assert.equal(
    await isValidUploadedFile(new File([jpegBytes], "ok.jpg", { type: "image/jpeg" }), 1024, allowed),
    true
  );
  assert.equal(
    await isValidUploadedFile(new File([pdfBytes], "receipt.pdf", { type: "application/pdf" }), 1024, allowed),
    true
  );
  assert.equal(
    await isValidUploadedFile(new File([htmlBytes], "spoof.jpg", { type: "image/jpeg" }), 1024, allowed),
    false
  );
});

test("coalesces concurrent refreshes per refresh token hash and evicts failed attempts", async () => {
  const coalesce = createSingleFlightRefresher(200);
  let calls = 0;

  const executor = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return { ok: true, token: `access-${calls}` };
  };

  const [r1, r2, r3] = await Promise.all([
    coalesce("refresh-token-A", executor),
    coalesce("refresh-token-A", executor),
    coalesce("refresh-token-A", executor),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(r1, { ok: true, token: "access-1" });
  assert.deepEqual(r2, r1);
  assert.deepEqual(r3, r1);

  const r4 = await coalesce("refresh-token-A", executor);
  assert.equal(calls, 1);
  assert.deepEqual(r4, r1);

  const otherUser = await coalesce("refresh-token-B", executor);
  assert.equal(calls, 2);
  assert.deepEqual(otherUser, { ok: true, token: "access-2" });

  let failCalls = 0;
  const failFirst = await coalesce("refresh-token-C", async () => {
    failCalls += 1;
    return { ok: false, status: 401 };
  });
  assert.equal(failFirst.ok, false);
  const retryAfterFail = await coalesce("refresh-token-C", async () => {
    failCalls += 1;
    return { ok: true, token: "recovered" };
  });
  assert.equal(failCalls, 2);
  assert.equal(retryAfterFail.ok, true);
});
