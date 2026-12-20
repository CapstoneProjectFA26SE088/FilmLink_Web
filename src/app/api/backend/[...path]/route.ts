import { NextRequest, NextResponse } from "next/server"
import { MAX_AVATAR_BYTES } from "@/lib/avatar"
import { validDamageNote } from "@/lib/roll-damage"
import {
  apiUrl,
  clearSessionCookies,
  forwardJson,
  getSessionTokens,
  isTokenPayload,
  publicBackendError,
  readJson,
  requestFailed,
  sameOriginRequest,
  storeSessionCookies,
  type TokenPayload,
} from "@/lib/server/auth-bff"
import {
  createSingleFlightRefresher,
  hasInvalidFiles,
  hasValidPathSegments,
  isAllowedBackendPrefix,
  isValidUploadedFile,
  resolveJsonOrEmptyWriteBody,
  validateSimulationMultipartFields,
} from "@/lib/server/bff-security"

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"])
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const MAX_JSON_BYTES = 1_000_000
const MAX_LAB_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_ORDER_MULTIPART_BYTES = 50 * 1024 * 1024
const HANDOVER_IMAGE_TYPES = new Set(["image/jpeg", "image/png"])
const LAB_GALLERY_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])
const SCAN_IMAGE_TYPES = new Set(["image/jpeg"])
const NEGATIVE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/tiff"])
const MAX_NEGATIVE_BYTES = 20 * 1024 * 1024
const PAYOUT_RECEIPT_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"])

type RefreshResult =
  | { ok: true; tokens: TokenPayload }
  | { ok: false; status: number; body: Record<string, unknown> }

const coalesceRefresh = createSingleFlightRefresher<RefreshResult>(5_000)

type RouteContext = { params: Promise<{ path: string[] }> }
type OrderUpload = "receipt" | "scans" | "film-return" | "damage"

type ConsignmentUpload = "condition-report" | "handover"

const MAX_CONSIGNMENT_PHOTOS = 20

type CommunityUpload = { photoKey: "photos" | "images"; minPhotos: number; maxPhotos: number; label: string }

/** Review and feed uploads: a JSON `data` part plus JPG/PNG photos, at most 10 MB each. */
function communityUploadFor(method: string, path: string): CommunityUpload | null {
  if (method === "POST" && /^orders\/\d+\/review$/.test(path)) {
    return { photoKey: "photos", minPhotos: 0, maxPhotos: 5, label: "Ảnh đánh giá" }
  }
  if (method === "PUT" && /^reviews\/\d+$/.test(path)) {
    return { photoKey: "photos", minPhotos: 0, maxPhotos: 5, label: "Ảnh đánh giá" }
  }
  if (method === "POST" && path === "feed/posts") {
    return { photoKey: "images", minPhotos: 1, maxPhotos: 10, label: "Ảnh bài đăng" }
  }
  return null
}

function consignmentUploadFor(path: string): ConsignmentUpload | null {
  if (/^lab\/consignments\/items\/\d+\/condition-report$/.test(path)) return "condition-report"
  if (/^lab\/consignments\/sales\/\d+\/handover$/.test(path)) return "handover"
  return null
}

function orderUploadFor(path: string): OrderUpload | null {
  if (/^lab\/orders\/\d+\/rolls\/\d+\/damage$/.test(path)) return "damage"
  if (/^lab\/orders\/\d+\/rolls\/\d+\/scans$/.test(path)) return "scans"
  const action = /^lab\/orders\/\d+\/(receipt|film-return)$/.exec(path)?.[1]
  return action === "receipt" || action === "film-return" ? action : null
}

function uploadError(message: string, status = 400) {
  return NextResponse.json({ message }, { status })
}

function tokenDisallowsLabRole(accessToken: string): boolean {
  const parts = accessToken.split(".")
  if (parts.length !== 3) return false
  try {
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8")
    const claims = JSON.parse(payloadJson) as { role?: unknown; roles?: unknown }
    if (typeof claims.role === "string" && claims.role.trim()) {
      return claims.role.trim().toUpperCase() !== "FILM_LAB_OWNER"
    }
    if (Array.isArray(claims.roles) && claims.roles.length > 0) {
      return !claims.roles.some((r) => typeof r === "string" && r.toUpperCase().includes("FILM_LAB_OWNER"))
    }
    return false
  } catch {
    return false
  }
}

async function readBoundedFormData(
  request: NextRequest,
  maxBytes: number,
  invalidTypeMsg: string,
  tooLargeMsg: string,
  invalidDataMsg: string
): Promise<FormData | NextResponse> {
  const contentType = request.headers.get("content-type")
  if (contentType?.split(";", 1)[0].trim().toLowerCase() !== "multipart/form-data") {
    return uploadError(invalidTypeMsg, 415)
  }
  if (Number(request.headers.get("content-length") || 0) > maxBytes) {
    return uploadError(tooLargeMsg, 413)
  }
  if (!request.body) return uploadError(invalidDataMsg)

  let count = 0
  const limitedBody = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      count += chunk.byteLength
      if (count > maxBytes) controller.error(new Error("Upload limit exceeded"))
      else controller.enqueue(chunk)
    },
  }))
  try {
    return await new Response(limitedBody, { headers: { "content-type": contentType } }).formData()
  } catch {
    return count > maxBytes ? uploadError(tooLargeMsg, 413) : uploadError(invalidDataMsg)
  }
}

async function readJsonDataPart(
  incoming: FormData
): Promise<{ ok: true; metadata: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  const data = incoming.get("data")
  if (
    !(data instanceof File) || data.type.split(";", 1)[0] !== "application/json"
    || data.size === 0 || data.size > 64_000 || incoming.getAll("data").length !== 1
  ) {
    return { ok: false, response: uploadError("Phần data JSON không hợp lệ.") }
  }
  try {
    const parsed: unknown = JSON.parse(await data.text())
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, response: uploadError("Phần data JSON không hợp lệ.") }
    }
    return { ok: true, metadata: parsed as Record<string, unknown> }
  } catch {
    return { ok: false, response: uploadError("Phần data JSON không hợp lệ.") }
  }
}

async function prepareOrderMultipart(request: NextRequest, action: OrderUpload) {
  // Damage reports allow ten 10 MiB photos plus the JSON part and multipart framing.
  const maxBytes = action === "damage" ? 10 * MAX_LAB_IMAGE_BYTES + 1024 * 1024 : MAX_ORDER_MULTIPART_BYTES
  const incoming = await readBoundedFormData(
    request,
    maxBytes,
    "Yêu cầu tải ảnh phải dùng multipart/form-data.",
    `Tổng dung lượng tải lên không được vượt quá ${maxBytes / 1024 / 1024} MB.`,
    "Dữ liệu tải lên không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  if (action === "scans") {
    const files = incoming.getAll("files")
    if ([...incoming.keys()].some((key) => key !== "files")) {
      return uploadError("Trường tải ảnh scan không hợp lệ.")
    }
    if (files.length < 1 || files.length > 40 || (await hasInvalidFiles(files, 5 * 1024 * 1024, SCAN_IMAGE_TYPES))) {
      return uploadError("Chọn 1–40 ảnh JPEG, tối đa 5 MB mỗi ảnh.")
    }
    return incoming
  }

  if ([...incoming.keys()].some((key) => key !== "data" && key !== "photos")) {
    return uploadError("Phần data JSON không hợp lệ.")
  }
  const jsonPart = await readJsonDataPart(incoming)
  if (!jsonPart.ok) return jsonPart.response
  const metadata = jsonPart.metadata
  if (action === "damage" && !validDamageNote(metadata.damageNote)) {
    return uploadError("Mô tả tình trạng hỏng phải có từ 1 đến 500 ký tự.")
  }
  const photos = incoming.getAll("photos")
  const needsPhotos = action === "receipt" || action === "damage" || metadata.keepNegativesAtLab === false
  if (
    (needsPhotos && photos.length === 0) || photos.length > 10
    || (await hasInvalidFiles(photos, MAX_LAB_IMAGE_BYTES, HANDOVER_IMAGE_TYPES))
  ) {
    return uploadError("Chọn từ 1–10 ảnh bằng chứng JPG/PNG, tối đa 10 MB mỗi ảnh.")
  }
  return incoming
}

async function prepareConsignmentMultipart(request: NextRequest, action: ConsignmentUpload) {
  const maxBytes = MAX_CONSIGNMENT_PHOTOS * MAX_LAB_IMAGE_BYTES + 1024 * 1024
  const incoming = await readBoundedFormData(
    request,
    maxBytes,
    "Yêu cầu tải ảnh ký gửi phải dùng multipart/form-data.",
    `Tổng dung lượng tải lên không được vượt quá ${maxBytes / 1024 / 1024} MB.`,
    "Dữ liệu tải lên không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  if ([...incoming.keys()].some((key) => key !== "data" && key !== "photos")) {
    return uploadError("Trường dữ liệu ký gửi không hợp lệ.")
  }

  const data = incoming.get("data")
  let metadata: Record<string, unknown> = {}
  if (action === "condition-report" || data !== null) {
    const jsonPart = await readJsonDataPart(incoming)
    if (!jsonPart.ok) return jsonPart.response
    metadata = jsonPart.metadata
  }

  const photos = incoming.getAll("photos")
  if (action === "condition-report") {
    const isAccepted = metadata.conclusion === "ACCEPTED"
    if (
      (isAccepted && photos.length < 4)
      || photos.length > MAX_CONSIGNMENT_PHOTOS
      || (await hasInvalidFiles(photos, MAX_LAB_IMAGE_BYTES, HANDOVER_IMAGE_TYPES))
    ) {
      return uploadError(
        isAccepted
          ? "Biên bản ACCEPTED bắt buộc đính kèm từ 4 đến 20 ảnh JPG/PNG, tối đa 10 MB mỗi ảnh."
          : "Số lượng ảnh kiểm định tối đa 20 ảnh JPG/PNG, tối đa 10 MB mỗi ảnh.",
      )
    }
    return incoming
  }

  if (
    photos.length < 1
    || photos.length > 10
    || (await hasInvalidFiles(photos, MAX_LAB_IMAGE_BYTES, HANDOVER_IMAGE_TYPES))
  ) {
    return uploadError("Bàn giao thiết bị ký gửi bắt buộc đính kèm 1–10 ảnh JPG/PNG, tối đa 10 MB mỗi ảnh.")
  }
  return incoming
}

async function prepareCommunityMultipart(request: NextRequest, upload: CommunityUpload) {
  const maxBytes = upload.maxPhotos * MAX_LAB_IMAGE_BYTES + 1024 * 1024
  const incoming = await readBoundedFormData(
    request,
    maxBytes,
    "Yêu cầu tải ảnh phải dùng multipart/form-data.",
    `Tổng dung lượng tải lên không được vượt quá ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    "Dữ liệu tải lên không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  if ([...incoming.keys()].some((key) => key !== "data" && key !== upload.photoKey)) {
    return uploadError("Trường dữ liệu tải lên không hợp lệ.")
  }
  const jsonPart = await readJsonDataPart(incoming)
  if (!jsonPart.ok) return jsonPart.response

  const photos = incoming.getAll(upload.photoKey)
  if (
    photos.length < upload.minPhotos
    || photos.length > upload.maxPhotos
    || (await hasInvalidFiles(photos, MAX_LAB_IMAGE_BYTES, HANDOVER_IMAGE_TYPES))
  ) {
    const range = upload.minPhotos > 0 ? `${upload.minPhotos}–${upload.maxPhotos}` : `tối đa ${upload.maxPhotos}`
    return uploadError(`${upload.label}: ${range} ảnh JPG/PNG, mỗi ảnh tối đa 10 MB.`)
  }
  return incoming
}

async function prepareSimulationMultipart(request: NextRequest) {
  const maxBytes = MAX_LAB_IMAGE_BYTES + 64 * 1024
  const incoming = await readBoundedFormData(
    request,
    maxBytes,
    "Yêu cầu giả lập film phải dùng multipart/form-data.",
    "Ảnh giả lập không được vượt quá 10 MB.",
    "Dữ liệu tải ảnh giả lập không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  const allowedKeys = new Set(["file", "filmStockId", "formatPreset", "pushPullStops"])
  if ([...incoming.keys()].some((key) => !allowedKeys.has(key)) || incoming.getAll("file").length !== 1) {
    return uploadError("Dữ liệu biểu mẫu giả lập film không hợp lệ.")
  }

  const fieldsCheck = validateSimulationMultipartFields({
    filmStockId: incoming.get("filmStockId"),
    formatPreset: incoming.get("formatPreset"),
    pushPullStops: incoming.get("pushPullStops"),
  })
  if (!fieldsCheck.ok) {
    return uploadError(fieldsCheck.message)
  }

  const file = incoming.get("file")
  if (file instanceof File && file.size > MAX_LAB_IMAGE_BYTES) {
    return uploadError("Ảnh giả lập không được vượt quá 10 MB.", 413)
  }
  if (!(file instanceof File) || !(await isValidUploadedFile(file, MAX_LAB_IMAGE_BYTES, HANDOVER_IMAGE_TYPES))) {
    return uploadError("Vui lòng chọn một ảnh JPG hoặc PNG hợp lệ tối đa 10 MB.")
  }

  const outgoing = new FormData()
  outgoing.append("filmStockId", fieldsCheck.filmStockId)
  outgoing.append("formatPreset", fieldsCheck.formatPreset)
  outgoing.append("pushPullStops", fieldsCheck.pushPullStops)
  outgoing.append("file", file, file.name)
  return outgoing
}

async function prepareNegativeConversionMultipart(request: NextRequest) {
  const incoming = await readBoundedFormData(
    request,
    MAX_NEGATIVE_BYTES + 64 * 1024,
    "Yêu cầu chuyển âm bản phải dùng multipart/form-data.",
    "Ảnh âm bản không được vượt quá 20 MB.",
    "Dữ liệu tải ảnh âm bản không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  const allowedKeys = new Set(["file", "filmType"])
  if ([...incoming.keys()].some((key) => !allowedKeys.has(key)) || incoming.getAll("file").length !== 1) {
    return uploadError("Dữ liệu biểu mẫu chuyển âm bản không hợp lệ.")
  }
  const filmType = incoming.get("filmType")
  if (filmType !== "C41" && filmType !== "BW") {
    return uploadError("Loại phim phải là C41 hoặc BW.")
  }
  const file = incoming.get("file")
  if (!(file instanceof File) || !(await isValidUploadedFile(file, MAX_NEGATIVE_BYTES, NEGATIVE_IMAGE_TYPES))) {
    return uploadError("Vui lòng chọn một ảnh JPG, PNG hoặc TIFF hợp lệ tối đa 20 MB.")
  }

  const outgoing = new FormData()
  outgoing.append("filmType", filmType)
  outgoing.append("file", file, file.name)
  return outgoing
}

async function prepareAvatarMultipart(request: NextRequest) {
  const incoming = await readBoundedFormData(
    request,
    MAX_AVATAR_BYTES + 64 * 1024,
    "Yêu cầu đổi ảnh đại diện phải dùng multipart/form-data.",
    "Ảnh đại diện không được vượt quá 5 MB.",
    "Dữ liệu tải ảnh đại diện không hợp lệ."
  )
  if (incoming instanceof NextResponse) return incoming

  const file = incoming.get("file")
  if (
    [...incoming.keys()].length !== 1 || !(file instanceof File)
    || !(await isValidUploadedFile(file, MAX_AVATAR_BYTES, HANDOVER_IMAGE_TYPES))
  ) {
    return uploadError("Vui lòng chọn một ảnh JPG hoặc PNG hợp lệ tối đa 5 MB.")
  }
  const outgoing = new FormData()
  outgoing.append("file", file, file.name)
  return outgoing
}

async function callBackend(
  url: URL,
  method: string,
  accessToken: string,
  contentType: string | null,
  body: BodyInit | undefined
) {
  const headers = new Headers({
    authorization: `Bearer ${accessToken}`,
    accept: "application/json",
  })
  if (contentType) headers.set("content-type", contentType)

  return fetch(url, {
    method,
    headers,
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(body instanceof FormData ? 60_000 : 20_000),
  })
}

async function proxy(request: NextRequest, context: RouteContext) {
  const method = request.method.toUpperCase()
  if (!METHODS.has(method)) {
    return NextResponse.json({ message: "Phương thức không được hỗ trợ." }, { status: 405 })
  }
  if (WRITE_METHODS.has(method) && !sameOriginRequest(request)) {
    return NextResponse.json(
      { errorCode: "CSRF_REJECTED", message: "Yêu cầu không hợp lệ." },
      { status: 403 }
    )
  }

  const { path } = await context.params
  if (!hasValidPathSegments(path) || path[0]?.toLowerCase() === "auth") {
    return NextResponse.json({ message: "Đường dẫn API không hợp lệ." }, { status: 404 })
  }
  if (!isAllowedBackendPrefix(path)) {
    return NextResponse.json(
      { errorCode: "FORBIDDEN_BACKEND_PATH", message: "Đường dẫn API không được phép truy cập." },
      { status: 403 }
    )
  }

  const { accessToken, refreshToken } = await getSessionTokens(request)
  if (!accessToken) {
    return NextResponse.json(
      { errorCode: "AUTHENTICATION_REQUIRED", message: "Bạn chưa đăng nhập." },
      { status: 401 }
    )
  }

  let body: BodyInit | undefined
  let contentType: string | null = null
  if (WRITE_METHODS.has(method)) {
    const backendPath = path.join("/")
    const orderUpload = method === "POST" ? orderUploadFor(backendPath) : null
    const consignmentUpload = method === "POST" ? consignmentUploadFor(backendPath) : null
    const communityUpload = communityUploadFor(method, backendPath)
    if (communityUpload) {
      const prepared = await prepareCommunityMultipart(request, communityUpload)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (orderUpload) {
      const prepared = await prepareOrderMultipart(request, orderUpload)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (consignmentUpload) {
      if (tokenDisallowsLabRole(accessToken)) {
        return NextResponse.json(
          { errorCode: "FORBIDDEN", message: "Chỉ tài khoản Film Lab Owner mới có quyền tải ảnh ký gửi." },
          { status: 403 }
        )
      }
      const prepared = await prepareConsignmentMultipart(request, consignmentUpload)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (method === "POST" && /^admin\/payouts\/\d+\/paid$/.test(backendPath)) {
      const length = Number(request.headers.get("content-length") || 0)
      if (length > MAX_LAB_IMAGE_BYTES + 64 * 1024) {
        return NextResponse.json({ message: "Biên lai không được vượt quá 10 MB." }, { status: 413 })
      }
      let incoming: FormData
      try {
        incoming = await request.formData()
      } catch {
        return NextResponse.json({ message: "Dữ liệu tải biên lai không hợp lệ." }, { status: 400 })
      }
      const receipt = incoming.get("receipt")
      if (!(receipt instanceof File) || receipt.size === 0) {
        return NextResponse.json(
          { message: "Vui lòng chọn tệp biên lai chi trả (JPG, PNG hoặc PDF)." },
          { status: 400 }
        )
      }
      if (receipt.size > MAX_LAB_IMAGE_BYTES) {
        return NextResponse.json({ message: "Biên lai không được vượt quá 10 MB." }, { status: 413 })
      }
      if (!(await isValidUploadedFile(receipt, MAX_LAB_IMAGE_BYTES, PAYOUT_RECEIPT_TYPES))) {
        return NextResponse.json(
          { message: "Biên lai chỉ nhận tệp JPG, PNG hoặc PDF hợp lệ tối đa 10 MB." },
          { status: 400 }
        )
      }
      const outgoing = new FormData()
      outgoing.append("receipt", receipt, receipt.name)
      body = outgoing
    } else if (method === "POST" && backendPath === "ai/simulations") {
      const prepared = await prepareSimulationMultipart(request)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (method === "POST" && backendPath === "ai/negative-conversions") {
      const prepared = await prepareNegativeConversionMultipart(request)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (method === "PUT" && backendPath === "accounts/me/avatar") {
      const prepared = await prepareAvatarMultipart(request)
      if (prepared instanceof NextResponse) return prepared
      body = prepared
    } else if (method === "POST" && backendPath === "film-labs/me/images") {
      const length = Number(request.headers.get("content-length") || 0)
      if (length > MAX_LAB_IMAGE_BYTES + 64 * 1024) {
        return NextResponse.json({ message: "Ảnh không được vượt quá 10 MB." }, { status: 413 })
      }
      let incoming: FormData
      try {
        incoming = await request.formData()
      } catch {
        return NextResponse.json({ message: "Dữ liệu tải ảnh không hợp lệ." }, { status: 400 })
      }
      const file = incoming.get("file")
      if (file instanceof File && file.size > MAX_LAB_IMAGE_BYTES) {
        return NextResponse.json({ message: "Ảnh không được vượt quá 10 MB." }, { status: 413 })
      }
      if (!(await isValidUploadedFile(file, MAX_LAB_IMAGE_BYTES, LAB_GALLERY_IMAGE_TYPES)) || !(file instanceof File)) {
        return NextResponse.json(
          { message: "Vui lòng chọn một ảnh JPG, PNG hoặc WebP hợp lệ tối đa 10 MB." },
          { status: 400 }
        )
      }
      const outgoing = new FormData()
      outgoing.append("file", file, file.name)
      body = outgoing
    } else {
      const length = Number(request.headers.get("content-length") || 0)
      if (!Number.isFinite(length) || length > MAX_JSON_BYTES) {
        return NextResponse.json({ message: "Request body vượt quá giới hạn." }, { status: 413 })
      }
      const resolved = resolveJsonOrEmptyWriteBody({
        contentLengthHeader: request.headers.get("content-length"),
        contentTypeHeader: request.headers.get("content-type"),
        bodyText: await request.text(),
        maxBytes: MAX_JSON_BYTES,
      })
      if (!resolved.ok) {
        return NextResponse.json({ message: resolved.message }, { status: resolved.status })
      }
      body = resolved.body
      contentType = resolved.contentType
    }
  }

  try {
    const target = apiUrl(`/api/v1/${path.map(encodeURIComponent).join("/")}`)
    target.search = request.nextUrl.search
    let backendResponse = await callBackend(target, method, accessToken, contentType, body)
    let rotatedTokens = null

    if (backendResponse.status === 401 && refreshToken) {
      const refreshResult = await coalesceRefresh(refreshToken, async () => {
        const refreshResponse = await forwardJson("/api/v1/auth/refresh", { refreshToken })
        const refreshData = await readJson(refreshResponse)
        if (refreshResponse.ok && isTokenPayload(refreshData)) {
          return { ok: true, tokens: refreshData }
        }
        return { ok: false, status: refreshResponse.status, body: refreshData }
      })
      if (refreshResult.ok) {
        rotatedTokens = refreshResult.tokens
        backendResponse = await callBackend(
          target,
          method,
          refreshResult.tokens.accessToken,
          contentType,
          body
        )
      } else {
        const response = publicBackendError(
          new Response(null, { status: refreshResult.status }),
          refreshResult.body
        )
        if (refreshResult.status === 401) clearSessionCookies(response)
        return response
      }
    }

    if (!backendResponse.ok) {
      const response = publicBackendError(backendResponse, await readJson(backendResponse))
      if (backendResponse.status === 401) clearSessionCookies(response)
      if (rotatedTokens && backendResponse.status !== 401) {
        await storeSessionCookies(response, rotatedTokens)
      }
      return response
    }

    const headers = new Headers({ "cache-control": "no-store" })
    for (const header of ["content-type", "content-disposition"]) {
      const value = backendResponse.headers.get(header)
      if (value) headers.set(header, value)
    }
    const response = new NextResponse(
      backendResponse.status === 204 || backendResponse.status === 304
        ? null
        : backendResponse.body,
      { status: backendResponse.status, headers }
    )
    const passwordChanged =
      method === "PUT" && path.join("/") === "accounts/me/password" && backendResponse.ok
    if (passwordChanged) {
      clearSessionCookies(response)
    } else if (rotatedTokens) {
      await storeSessionCookies(response, rotatedTokens)
    }
    return response
  } catch {
    return requestFailed()
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxy(request, context)
}
