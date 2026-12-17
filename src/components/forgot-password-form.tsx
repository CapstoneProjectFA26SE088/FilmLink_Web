"use client"

import { useHydrated } from "@/hooks/use-hydrated"
import {
  formatCountdown,
  mapAuthProblemMessage,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
} from "@/lib/auth-feedback"
import Link from "next/link"
import { useEffect, useState, type FormEvent } from "react"
import { ArrowLeft, CheckCircle2 } from "lucide-react"
import { InlineMessage } from "@/components/shared/feedback/inline-message"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { REGEXP_ONLY_DIGITS } from "input-otp"

type Step = "email" | "otp" | "password" | "done"
type ApiError = { message?: string; errorCode?: string; resetToken?: string }

async function postJson(path: string, body: object) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as ApiError
  if (!response.ok) {
    throw new Error(mapAuthProblemMessage(data.errorCode, data.message || "Yêu cầu không thành công. Vui lòng thử lại."))
  }
  return data
}

export function ForgotPasswordForm() {
  const hydrated = useHydrated()
  const [step, setStep] = useState<Step>("email")
  const [email, setEmail] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [otpSeconds, setOtpSeconds] = useState(0)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [attemptsRemaining, setAttemptsRemaining] = useState(OTP_MAX_ATTEMPTS)
  const [pending, setPending] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    if (step !== "otp" || (otpSeconds <= 0 && resendCooldown <= 0)) return
    const timer = window.setInterval(() => {
      setOtpSeconds((current) => (current <= 1 ? 0 : current - 1))
      setResendCooldown((current) => (current <= 1 ? 0 : current - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [step, otpSeconds, resendCooldown])

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(""); setNotice("")
    try {
      await postJson("/api/auth/forgot-password", { email })
      setOtpSeconds(OTP_EXPIRY_SECONDS)
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setAttemptsRemaining(OTP_MAX_ATTEMPTS)
      setStep("otp")
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Có lỗi xảy ra.") }
    finally { setPending(false) }
  }

  async function submitOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (attemptsRemaining <= 0) return
    setPending(true); setError(""); setNotice("")
    const otp = String(new FormData(event.currentTarget).get("otp") || "")
    try {
      const data = await postJson("/api/auth/verify-password-reset-otp", { email, otp })
      if (!data.resetToken) throw new Error("Không nhận được mã đặt lại mật khẩu.")
      setResetToken(data.resetToken); setStep("password")
    } catch (reason) {
      setAttemptsRemaining((current) => Math.max(0, current - 1))
      setError(reason instanceof Error ? reason.message : "Có lỗi xảy ra.")
    }
    finally { setPending(false) }
  }

  async function resendResetOtp() {
    if (resendCooldown > 0) return
    setResending(true); setError(""); setNotice("")
    try {
      await postJson("/api/auth/forgot-password", { email })
      setOtpSeconds(OTP_EXPIRY_SECONDS)
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setAttemptsRemaining(OTP_MAX_ATTEMPTS)
      setNotice("Đã gửi lại mã OTP nếu email hợp lệ.")
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể gửi lại mã.") }
    finally { setResending(false) }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("")
    const form = new FormData(event.currentTarget)
    const password = String(form.get("password") || "")
    const confirmation = String(form.get("confirmation") || "")
    if (password !== confirmation) { setError("Mật khẩu xác nhận chưa khớp."); setPending(false); return }
    if (!/(?=.*[A-Za-z])(?=.*\d).{8,72}/.test(password)) { setError("Mật khẩu cần 8–72 ký tự, gồm chữ và số."); setPending(false); return }
    try {
      await postJson("/api/auth/reset-password", { resetToken, newPassword: password })
      setResetToken(""); setStep("done")
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Có lỗi xảy ra.") }
    finally { setPending(false) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{step === "done" ? "Đã đổi mật khẩu" : "Quên mật khẩu?"}</CardTitle>
        <CardDescription>
          {step === "email" && "Nhập email tài khoản FilmLink của bạn."}
          {step === "otp" && `Nếu ${email} thuộc một tài khoản đã xác thực, mã 6 số đã được gửi tới đó.`}
          {step === "password" && "Tạo mật khẩu mới để hoàn tất."}
          {step === "done" && "Bạn có thể đăng nhập bằng mật khẩu mới."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {step === "email" && <form method="post" onSubmit={submitEmail}><FieldGroup><Field><FieldLabel htmlFor="email">Email</FieldLabel><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>{error && <InlineMessage tone="error">{error}</InlineMessage>}<Button type="submit" disabled={!hydrated || pending}>{pending ? "Đang gửi..." : "Gửi mã OTP"}</Button><FieldDescription>Mã chỉ được gửi nếu email này thuộc một tài khoản đã xác thực.</FieldDescription></FieldGroup></form>}
        {step === "otp" && <form method="post" onSubmit={submitOtp}><FieldGroup><Field><FieldLabel htmlFor="otp">Mã OTP</FieldLabel><InputOTP id="otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern={REGEXP_ONLY_DIGITS} maxLength={6} required><InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((index) => <InputOTPSlot key={index} index={index} />)}</InputOTPGroup></InputOTP><FieldDescription>Hiệu lực còn {otpSeconds > 0 ? <strong className="tabular-nums">{formatCountdown(otpSeconds)}</strong> : <span className="text-destructive">đã hết</span>} · còn <strong className="tabular-nums">{attemptsRemaining}/{OTP_MAX_ATTEMPTS}</strong> lần thử.</FieldDescription></Field>{error && <InlineMessage tone="error">{error}</InlineMessage>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}<Button type="submit" disabled={!hydrated || pending || attemptsRemaining <= 0}>{pending ? "Đang xác minh..." : attemptsRemaining <= 0 ? "Hết lượt thử — hãy gửi lại" : "Xác minh OTP"}</Button><Button type="button" variant="outline" disabled={resending || resendCooldown > 0} onClick={() => void resendResetOtp()}>{resending ? "Đang gửi lại..." : resendCooldown > 0 ? `Gửi lại mã (${resendCooldown}s)` : "Gửi lại mã"}</Button><Button type="button" variant="ghost" onClick={() => { setStep("email"); setError(""); setNotice("") }}>Đổi email</Button></FieldGroup></form>}
        {step === "password" && <form method="post" onSubmit={submitPassword}><FieldGroup><Field><FieldLabel htmlFor="password">Mật khẩu mới</FieldLabel><Input id="password" name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /></Field><Field><FieldLabel htmlFor="confirmation">Xác nhận mật khẩu</FieldLabel><Input id="confirmation" name="confirmation" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /></Field>{error && <InlineMessage tone="error">{error}</InlineMessage>}<Button type="submit" disabled={!hydrated || pending}>{pending ? "Đang cập nhật..." : "Đặt lại mật khẩu"}</Button></FieldGroup></form>}
        {step === "done" && <div className="flex flex-col gap-4"><CheckCircle2 className="text-success" aria-hidden="true" /><Button nativeButton={false} render={<Link href="/login" />}>Đăng nhập ngay</Button></div>}
        {step !== "done" && <Link href="/login" className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" />Quay lại đăng nhập</Link>}
      </CardContent>
    </Card>
  )
}
