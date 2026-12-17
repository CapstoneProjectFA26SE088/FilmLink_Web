"use client"

import { useHydrated } from "@/hooks/use-hydrated"
import {
  formatCountdown,
  isValidOptionalVnPhone,
  mapAuthProblemMessage,
  normalizeOptionalPhone,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
} from "@/lib/auth-feedback"
import { useEffect, useState, type FormEvent } from "react"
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
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { Checkbox } from "@/components/ui/checkbox"

type ApiError = { message?: string; errorCode?: string }

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const hydrated = useHydrated()
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialEmail = searchParams.get("email")?.trim() || ""
  const startAtVerify = searchParams.get("verify") === "1" && Boolean(initialEmail)

  const [termsAccepted, setTermsAccepted] = useState(false)
  const [awaitingOtp, setAwaitingOtp] = useState(startAtVerify)
  const [email, setEmail] = useState(initialEmail)
  const [otpSeconds, setOtpSeconds] = useState(startAtVerify ? OTP_EXPIRY_SECONDS : 0)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [attemptsRemaining, setAttemptsRemaining] = useState(OTP_MAX_ATTEMPTS)
  const [pending, setPending] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState(
    startAtVerify ? "Nhập mã 6 chữ số đã gửi đến email hoặc bấm Gửi lại mã." : "",
  )

  useEffect(() => {
    if (!awaitingOtp || (otpSeconds <= 0 && resendCooldown <= 0)) return
    const timer = window.setInterval(() => {
      setOtpSeconds((current) => (current <= 1 ? 0 : current - 1))
      setResendCooldown((current) => (current <= 1 ? 0 : current - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [awaitingOtp, otpSeconds, resendCooldown])

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setNotice("")

    const form = new FormData(event.currentTarget)
    const nextEmail = String(form.get("email") || "").trim()
    const password = String(form.get("password") || "")
    const confirmPassword = String(form.get("confirmPassword") || "")
    const fullName = String(form.get("fullName") || "").trim()
    const rawPhone = String(form.get("phoneNumber") || "")

    if (!isValidOptionalVnPhone(rawPhone)) {
      setError("Số điện thoại Việt Nam chưa đúng định dạng (ví dụ 0912345678 hoặc +84912345678).")
      return
    }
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

    const phoneNumber = normalizeOptionalPhone(rawPhone)
    setPending(true)
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: nextEmail,
          password,
          fullName,
          ...(phoneNumber ? { phoneNumber } : {}),
          termsAccepted: true,
        }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError

      if (!response.ok) {
        setError(mapAuthProblemMessage(result.errorCode, result.message || "Không thể tạo tài khoản. Vui lòng thử lại."))
        return
      }

      setEmail(nextEmail)
      setAwaitingOtp(true)
      setOtpSeconds(OTP_EXPIRY_SECONDS)
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setAttemptsRemaining(OTP_MAX_ATTEMPTS)
      setNotice("Tài khoản đã được tạo. Hãy nhập mã 6 chữ số gửi đến email của bạn.")
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setPending(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (attemptsRemaining <= 0) return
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
        setAttemptsRemaining((current) => Math.max(0, current - 1))
        setError(mapAuthProblemMessage(result.errorCode, result.message || "Mã xác thực không hợp lệ. Vui lòng thử lại."))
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
    if (resendCooldown > 0) return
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
        setError(mapAuthProblemMessage(result.errorCode, result.message || "Chưa thể gửi lại mã. Vui lòng thử sau."))
        return
      }
      setOtpSeconds(OTP_EXPIRY_SECONDS)
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setAttemptsRemaining(OTP_MAX_ATTEMPTS)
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
              : "Chỉ mất một phút. Sau đó chọn lab và gửi cuộn phim đầu tiên."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {awaitingOtp ? (
            <form method="post" onSubmit={handleVerify}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="otp">Mã xác thực email</FieldLabel>
                  <InputOTP
                    id="otp"
                    name="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern={REGEXP_ONLY_DIGITS}
                    maxLength={6}
                    required
                  >
                    <InputOTPGroup>
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot key={index} index={index} />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                  <FieldDescription>
                    Mã gồm 6 chữ số ·{" "}
                    {otpSeconds > 0 ? (
                      <span className="tabular-nums">hiệu lực còn {formatCountdown(otpSeconds)}</span>
                    ) : (
                      <span className="text-destructive">mã có thể đã hết hạn — hãy gửi lại</span>
                    )}{" "}
                    · còn <strong className="tabular-nums">{attemptsRemaining}/{OTP_MAX_ATTEMPTS}</strong> lần thử.
                  </FieldDescription>
                </Field>
                {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
                {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
                <Field>
                  <Button type="submit" disabled={!hydrated || pending || attemptsRemaining <= 0}>
                    {pending ? "Đang xác thực…" : attemptsRemaining <= 0 ? "Hết lượt thử — hãy gửi lại mã" : "Xác thực email"}
                  </Button>
                  <Button type="button" variant="outline" disabled={resending || resendCooldown > 0} onClick={handleResend}>
                    {resending
                      ? "Đang gửi lại…"
                      : resendCooldown > 0
                        ? `Gửi lại mã (${resendCooldown}s)`
                        : "Gửi lại mã"}
                  </Button>
                  <FieldDescription className="text-center">
                    Đã có tài khoản?{" "}
                    <Link href="/login" className="text-brand underline-offset-4 hover:underline">
                      Đăng nhập
                    </Link>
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
                    placeholder="ban@example.com"
                    autoComplete="email"
                    maxLength={255}
                    required
                  />
                  <FieldDescription>
                    Địa chỉ này dùng để xác thực tài khoản và nhận thông báo đơn hàng.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="phone-number">Số điện thoại (không bắt buộc)</FieldLabel>
                  <Input
                    id="phone-number"
                    name="phoneNumber"
                    type="tel"
                    placeholder="0912345678"
                    autoComplete="tel"
                    maxLength={15}
                  />
                  <FieldDescription>
                    Dùng để lab liên hệ khi lấy hoặc giao cuộn phim.
                  </FieldDescription>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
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
                </div>
                <FieldDescription className="-mt-2">
                  Mật khẩu dài 8–72 ký tự, gồm ít nhất một chữ cái và một chữ số.
                </FieldDescription>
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
                  <FieldDescription className="text-center">
                    Đã có tài khoản?{" "}
                    <Link href="/login" className="text-brand underline-offset-4 hover:underline">
                      Đăng nhập
                    </Link>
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
