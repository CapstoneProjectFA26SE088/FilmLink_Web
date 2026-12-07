"use client"

import { isExpertRole, nonExpertHome } from "@/lib/expert-access"
import { useHydrated } from "@/hooks/use-hydrated"
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type ApiError = { message?: string; errorCode?: string }

const UNVERIFIED_CODE = /NOT_VERIFIED|UNVERIFIED|EMAIL_VERIFICATION|VERIFICATION_REQUIRED|PENDING_VERIFICATION/i
const UNVERIFIED_MESSAGE = /chưa.*(xác thực|xác minh|kích hoạt)|not verified|unverified|not activated/i
type AccountResponse = { role?: string }

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const hydrated = useHydrated()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [unverifiedEmail, setUnverifiedEmail] = useState("")
  const [resending, setResending] = useState(false)
  const [notice, setNotice] = useState("")

  async function handleResendOtp() {
    setResending(true)
    setNotice("")
    try {
      const response = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: unverifiedEmail, purpose: "EMAIL_VERIFICATION" }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError
      setNotice(response.ok
        ? "Đã gửi lại mã OTP. Hãy kiểm tra email rồi bấm \"Nhập mã OTP\"."
        : result.message || "Chưa thể gửi lại mã. Vui lòng thử sau.")
    } catch {
      setNotice("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setResending(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError("")
    setNotice("")
    setUnverifiedEmail("")

    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError

      if (!response.ok) {
        const unverified =
          UNVERIFIED_CODE.test(result.errorCode ?? "") || UNVERIFIED_MESSAGE.test(result.message ?? "")
        setError(
          unverified
            ? "Tài khoản chưa xác thực email nên chưa thể đăng nhập. Hãy nhập mã OTP đã gửi tới email, hoặc gửi lại mã mới."
            : result.message || "Không thể đăng nhập. Vui lòng thử lại.",
        )
        setUnverifiedEmail(unverified ? String(form.get("email") || "").trim() : "")
        return
      }

      const accountResponse = await fetch("/api/auth/me", { cache: "no-store" })
      const account = accountResponse.ok
        ? ((await accountResponse.json()) as AccountResponse)
        : null

      if (!account?.role) {
        setError("Chưa tải được thông tin tài khoản. Vui lòng thử lại.")
        return
      }
      router.replace(isExpertRole(account.role) ? "/expert" : nonExpertHome(account.role))
      router.refresh()
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Đăng nhập FilmLink</CardTitle>
          <CardDescription>
            Sử dụng email đã đăng ký để tiếp tục.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="post" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="m@example.com"
                  autoComplete="email"
                  required
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
                  <Link
                    href="/forgot-password"
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              {unverifiedEmail ? (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <Button type="button" variant="outline" size="sm" disabled={resending} onClick={handleResendOtp}>
                    {resending ? "Đang gửi…" : "Gửi lại mã OTP"}
                  </Button>
                  <Link href={`/register?verify=${encodeURIComponent(unverifiedEmail)}`} className="underline underline-offset-4">
                    Nhập mã OTP
                  </Link>
                </div>
              ) : null}
              {notice ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {notice}
                </p>
              ) : null}
              <Field>
                <Button type="submit" disabled={!hydrated || pending}>
                  {pending ? "Đang đăng nhập…" : "Đăng nhập"}
                </Button>
                <FieldDescription className="text-center">
                  Chưa có tài khoản?{" "}
                  <Link href="/register">Đăng ký</Link>
                </FieldDescription>
                <FieldDescription className="text-center">
                  Bạn là chủ phòng lab?{" "}
                  <Link href="/open-lab">Đăng ký Film Lab</Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
