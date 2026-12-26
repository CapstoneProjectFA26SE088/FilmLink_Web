import { createHash } from "node:crypto"

export const ALLOWED_BACKEND_PREFIXES = new Set([
  "accounts",
  "admin",
  "ai",
  "chatbot",
  "commission-debts",
  "commissions",
  "consignment-listings",
  "consignment-sales",
  "consignments",
  "content-reports",
  "delivery",
  "expert-applications",
  "expert-articles",
  "feed",
  "film-formats",
  "film-labs",
  "film-processes",
  "film-stocks",
  "forum",
  "lab",
  "me",
  "moderation",
  "notifications",
  "orders",
  "payments",
  "print-sizes",
  "public",
  "reviews",
  "service-types",
])

export function hasValidPathSegments(segments: string[]) {
  return (
    segments.length > 0 &&
    segments.every((part) => /^[A-Za-z0-9._~-]+$/.test(part) && part !== "." && part !== "..")
  )
}

export function isAllowedBackendPrefix(segments: string[]) {
  const prefix = segments[0]?.toLowerCase()
  return Boolean(prefix && ALLOWED_BACKEND_PREFIXES.has(prefix))
}

export function hasValidMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  switch (mimeType.toLowerCase()) {
    case "image/jpeg":
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    case "image/png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      )
    case "image/webp":
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      )
    case "image/tiff":
      return (
        bytes.length >= 4 &&
        ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
          (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
      )
    case "application/pdf":
      return (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      )
    default:
      return false
  }
}

function inferUploadedMimeType(item: File): string {
  const raw = item.type.split(";", 1)[0].trim().toLowerCase()
  if (raw === "image/jpg") return "image/jpeg"
  if (raw && raw !== "application/octet-stream") return raw
  const name = item.name.trim().toLowerCase()
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg"
  if (name.endsWith(".png")) return "image/png"
  if (name.endsWith(".tif") || name.endsWith(".tiff")) return "image/tiff"
  if (name.endsWith(".webp")) return "image/webp"
  if (name.endsWith(".pdf")) return "application/pdf"
  return raw
}

export async function isValidUploadedFile(
  item: FormDataEntryValue | null,
  maxBytes: number,
  allowedTypes: Set<string>
): Promise<boolean> {
  if (!(item instanceof File) || item.size === 0 || item.size > maxBytes) {
    return false
  }
  const normalizedType = inferUploadedMimeType(item)
  if (!allowedTypes.has(normalizedType)) {
    return false
  }
  try {
    const header = new Uint8Array(await item.slice(0, 16).arrayBuffer())
    return hasValidMagicBytes(header, normalizedType)
  } catch {
    return false
  }
}

export function validateSimulationMultipartFields(fields: {
  filmStockId: FormDataEntryValue | null
  formatPreset: FormDataEntryValue | null
  pushPullStops: FormDataEntryValue | null
}): { ok: true; filmStockId: string; formatPreset: string; pushPullStops: string } | { ok: false; message: string } {
  if (
    typeof fields.filmStockId !== "string" ||
    typeof fields.formatPreset !== "string" ||
    typeof fields.pushPullStops !== "string"
  ) {
    return { ok: false, message: "Thiếu thông tin dòng phim, khung ảnh hoặc mức push/pull." }
  }
  const filmStockId = fields.filmStockId.trim()
  const formatPreset = fields.formatPreset.trim()
  const pushPullStops = fields.pushPullStops.trim()
  if (!/^[1-9]\d*$/.test(filmStockId)) {
    return { ok: false, message: "Dòng phim giả lập không hợp lệ." }
  }
  if (!["35MM", "120_645", "120_66", "120_67"].includes(formatPreset)) {
    return { ok: false, message: "Khung ảnh phải thuộc 35MM, 120_645, 120_66 hoặc 120_67." }
  }
  if (!/^-?\d+$/.test(pushPullStops)) {
    return { ok: false, message: "Giá trị push/pull stop phải là số nguyên." }
  }
  return { ok: true, filmStockId, formatPreset, pushPullStops }
}

export async function hasInvalidFiles(
  files: FormDataEntryValue[],
  maxBytes: number,
  allowedTypes: Set<string>
): Promise<boolean> {
  for (const item of files) {
    if (!(await isValidUploadedFile(item, maxBytes, allowedTypes))) {
      return true
    }
  }
  return false
}

export function hashRefreshToken(refreshToken: string) {
  return createHash("sha256").update(refreshToken).digest("hex")
}

type CoalescedEntry<T> = {
  promise: Promise<T>
  expiresAt?: number
}

export function createSingleFlightRefresher<T extends { ok: boolean }>(graceMs = 5_000) {
  const inflight = new Map<string, CoalescedEntry<T>>()

  return async function run(refreshToken: string, executor: () => Promise<T>): Promise<T> {
    const key = hashRefreshToken(refreshToken)
    const now = Date.now()
    const existing = inflight.get(key)
    if (existing && (existing.expiresAt === undefined || existing.expiresAt > now)) {
      return existing.promise
    }

    const promise = executor().then(
      (result) => {
        if (result.ok) {
          const entry = inflight.get(key)
          if (entry && entry.promise === promise) {
            entry.expiresAt = Date.now() + graceMs
          }
          const timer = setTimeout(() => {
            const current = inflight.get(key)
            if (current && current.promise === promise) {
              inflight.delete(key)
            }
          }, graceMs)
          timer.unref?.()
        } else {
          const current = inflight.get(key)
          if (current && current.promise === promise) {
            inflight.delete(key)
          }
        }
        return result
      },
      (error) => {
        const current = inflight.get(key)
        if (current && current.promise === promise) {
          inflight.delete(key)
        }
        throw error
      }
    )

    inflight.set(key, { promise })
    return promise
  }
}

export type WriteBodyResolution =
  | { ok: true; body: string | undefined; contentType: string | null }
  | { ok: false; status: 413 | 415; message: string }

export function resolveJsonOrEmptyWriteBody(params: {
  contentLengthHeader: string | null
  contentTypeHeader: string | null
  bodyText: string
  maxBytes: number
}): WriteBodyResolution {
  const declaredLength = Number(params.contentLengthHeader || 0)
  if (!Number.isFinite(declaredLength) || declaredLength > params.maxBytes) {
    return { ok: false, status: 413, message: "Request body vượt quá giới hạn." }
  }
  if (new TextEncoder().encode(params.bodyText).byteLength > params.maxBytes) {
    return { ok: false, status: 413, message: "Request body vượt quá giới hạn." }
  }

  const rawContentType = params.contentTypeHeader?.trim() || null
  const mediaType = rawContentType ? rawContentType.toLowerCase().split(";", 1)[0].trim() : null

  if (params.bodyText.length === 0) {
    if (mediaType !== null && mediaType !== "application/json") {
      return { ok: false, status: 415, message: "BFF hiện chỉ nhận JSON; tải tệp cần endpoint chuyên biệt." }
    }
    return { ok: true, body: undefined, contentType: null }
  }

  if (mediaType !== "application/json") {
    return { ok: false, status: 415, message: "BFF hiện chỉ nhận JSON; tải tệp cần endpoint chuyên biệt." }
  }

  return { ok: true, body: params.bodyText, contentType: rawContentType }
}
