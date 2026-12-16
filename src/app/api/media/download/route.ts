import { NextRequest, NextResponse } from "next/server"
import { csrfRejected, getSessionTokens, sameOriginRequest } from "@/lib/server/auth-bff"
import { isAllowedMediaUrl } from "@/lib/server/media-hosts"

const MAX_BYTES = 30 * 1024 * 1024
const CONTENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"])

function fail(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers: { "cache-control": "no-store" } })
}

/**
 * Downloads a signed media file through the app origin so the signed URL is never
 * opened as a page. POST keeps that URL out of access logs and browser history.
 */
export async function POST(request: NextRequest) {
  if (!sameOriginRequest(request)) return csrfRejected()
  const { accessToken } = await getSessionTokens(request)
  if (!accessToken) return fail("Bạn chưa đăng nhập.", 401)

  const body = (await request.json().catch(() => null)) as { url?: unknown } | null
  const url = typeof body?.url === "string" ? body.url : ""
  if (!isAllowedMediaUrl(url)) return fail("Liên kết tệp không hợp lệ.", 400)

  try {
    const upstream = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30_000) })
    if (!upstream.ok || !upstream.body) return fail("Liên kết đã hết hạn, vui lòng tải lại trang.", 502)
    const type = upstream.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() ?? ""
    if (!CONTENT_TYPES.has(type)) return fail("Định dạng tệp không được hỗ trợ.", 415)
    if (Number(upstream.headers.get("content-length") || 0) > MAX_BYTES) return fail("Tệp quá lớn để tải.", 413)
    return new NextResponse(upstream.body, {
      headers: { "content-type": type, "content-disposition": "attachment", "cache-control": "no-store" },
    })
  } catch {
    return fail("Không tải được tệp, vui lòng thử lại.", 502)
  }
}
