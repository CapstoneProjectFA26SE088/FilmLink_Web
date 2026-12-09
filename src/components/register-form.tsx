"use client"

import { useHydrated } from "@/hooks/use-hydrated"
import { useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { cn } from "cn"

import { InlineMessage } from "@/components/shared/feedback/inline-message"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"

type ApiError = { message?: string }

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const hydrated = useHydrated()
  const router = useRouter()
  const [termsAccepted, setTermsAccepted] = useState(false)
  // Arriving from the login page for an account that has not verified its email yet.
  const verifyEmail = useSearchParams().get("verify")?.trim() ?? ""
  const [awaitingOtp, setAwaitingOtp] = useState(Boolean(verifyEmail))
  const [email, setEmail] = useState(verifyEmail)
  const [pending, setPending] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState(
    verifyEmail ? "Tài khoản chưa xác thực email. Nhập mã OTP đã gửi tới email, hoặc bấm gửi lại mã." : "",
  )

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setNotice("")

    const form = new FormData(event.currentTarget)
    const nextEmail = String(form.get("email") || "").trim()
    const password = String(form.get("password") || "")
    const confirmPassword = String(form.get("confirmPassword") || "")
    const fullName = String(form.get("fullName") || "").trim()

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.")
      return
    }
    if (password.length < 8 || password.length > 72 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
      setError("Mật khẩu cần từ 8 đến 72 ký tự, có ít nhất một chữ cái và một chữ số.")
      return
    }
    if (!termsAccepted) {
      setError("Bạn cần đồng ý với điều khoản sử dụng để đăng ký.")
      return
    }

    setPending(true)
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password, fullName, termsAccepted: true }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError

      if (!response.ok) {
        setError(result.message || "Không thể tạo tài khoản. Vui lòng thử lại.")
        return
      }

      setEmail(nextEmail)
      setAwaitingOtp(true)
      setNotice("Tài khoản đã được tạo. Hãy nhập mã 6 chữ số gửi đến email của bạn.")
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setPending(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError("")
    setNotice("")

    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, otp: form.get("otp") }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError

      if (!response.ok) {
        setError(result.message || "Mã xác thực không hợp lệ. Vui lòng thử lại.")
        return
      }

      router.replace("/dashboard")
      router.refresh()
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setPending(false)
    }
  }

  async function handleResend() {
    setResending(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, purpose: "EMAIL_VERIFICATION" }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError
      if (!response.ok) {
        setError(result.message || "Chưa thể gửi lại mã. Vui lòng thử sau.")
        return
      }
      setNotice("Đã yêu cầu gửi lại mã xác thực. Hãy kiểm tra email của bạn.")
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setResending(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>{awaitingOtp ? "Xác thực email" : "Tạo tài khoản"}</CardTitle>
          <CardDescription>
            {awaitingOtp
              ? `Nhập mã xác thực đã gửi tới ${email}`
              : "Nhập thông tin bên dưới để tạo tài khoản FilmLink."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {awaitingOtp ? (
            <form method="post" onSubmit={handleVerify}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="otp">Mã xác thực email</FieldLabel>
                  <Input
                    id="otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="123456"
                    required
                  />
                  <FieldDescription>Mã gồm 6 chữ số.</FieldDescription>
                </Field>
                {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
                {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
                <Field>
                  <Button type="submit" disabled={!hydrated || pending}>
                    {pending ? "Đang xác thực…" : "Xác thực email"}
                  </Button>
                  <Button type="button" variant="outline" disabled={resending} onClick={handleResend}>
                    {resending ? "Đang gửi…" : "Gửi lại mã"}
                  </Button>
                  <FieldDescription className="text-center">
                    Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          ) : (
            <form method="post" onSubmit={handleRegister}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="full-name">Họ và tên</FieldLabel>
                  <Input
                    id="full-name"
                    name="fullName"
                    type="text"
                    placeholder="Nguyễn Văn An"
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="m@example.com"
                    autoComplete="email"
                    maxLength={255}
                    required
                  />
                  <FieldDescription>
                    Chúng tôi dùng email này để xác thực tài khoản.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                  />
                  <FieldDescription>
                    Từ 8 đến 72 ký tự, có ít nhất một chữ cái và một chữ số.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="confirm-password">Xác nhận mật khẩu</FieldLabel>
                  <Input
                    id="confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                  />
                </Field>
                <Field orientation="horizontal">
                  <Checkbox
                    id="terms-accepted"
                    checked={termsAccepted}
                    onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor="terms-accepted">
                      Tôi đồng ý với điều khoản sử dụng.
                    </FieldLabel>
                  </FieldContent>
                </Field>
                {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
                {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
                <Field>
                  <Button type="submit" disabled={!hydrated || pending}>
                    {pending ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    disabled
                    aria-label="Đăng ký bằng Google chưa khả dụng"
                  >
                    Đăng ký bằng Google
                  </Button>
                  <FieldDescription className="text-center">
                    Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
