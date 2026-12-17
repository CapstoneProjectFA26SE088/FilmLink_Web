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
import { Check, Circle, Eye, EyeOff } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { REGEXP_ONLY_DIGITS } from "input-otp"

import { InlineMessage } from "@/components/shared/feedback/inline-message"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import styles from "./register-form.module.css"

type ApiError = { message?: string; errorCode?: string }

/** id của ô nhập; thứ tự ở đây là thứ tự trên form, dùng để đưa con trỏ về ô sai đầu tiên. */
const FIELD_IDS = ["full-name", "phone-number", "email", "password", "confirm-password", "terms-accepted"] as const
type FieldId = (typeof FIELD_IDS)[number]
type FieldErrors = Partial<Record<FieldId, string>>

const PASSWORD_RULES = [
  { label: "8–72 ký tự", test: (value: string) => value.length >= 8 && value.length <= 72 },
  { label: "Có chữ cái", test: (value: string) => /\p{L}/u.test(value) },
  { label: "Có chữ số", test: (value: string) => /\d/.test(value) },
] as const

export function RegisterForm() {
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState(
    startAtVerify ? "Chưa có mã? Bấm Gửi lại mã để nhận mã mới." : "",
  )

  useEffect(() => {
    if (!awaitingOtp || (otpSeconds <= 0 && resendCooldown <= 0)) return
    const timer = window.setInterval(() => {
      setOtpSeconds((current) => (current <= 1 ? 0 : current - 1))
      setResendCooldown((current) => (current <= 1 ? 0 : current - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [awaitingOtp, otpSeconds, resendCooldown])

  function clearFieldError(id: FieldId) {
    setFieldErrors((current) => (current[id] ? { ...current, [id]: undefined } : current))
  }

  function showFieldErrors(errors: FieldErrors) {
    setFieldErrors(errors)
    const first = FIELD_IDS.find((id) => errors[id])
    if (first) document.getElementById(first)?.focus()
  }

  /** Đổi bước: đưa con trỏ lên tiêu đề để trình đọc màn hình biết nội dung đã đổi. */
  function goToStep(otpStep: boolean) {
    setAwaitingOtp(otpStep)
    setError("")
    setFieldErrors({})
    window.requestAnimationFrame(() => titleRef.current?.focus())
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setNotice("")

    const form = new FormData(event.currentTarget)
    const nextEmail = String(form.get("email") || "").trim()
    const confirmPassword = String(form.get("confirmPassword") || "")
    const fullName = String(form.get("fullName") || "").trim()
    const rawPhone = String(form.get("phoneNumber") || "")

    const errors: FieldErrors = {}
    if (fullName.length < 2) errors["full-name"] = "Nhập họ tên, ít nhất 2 ký tự."
    if (!isValidOptionalVnPhone(rawPhone)) errors["phone-number"] = "Nhập số di động Việt Nam, ví dụ 0912345678."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) errors.email = "Nhập email đầy đủ, ví dụ ban@example.com."
    if (!PASSWORD_RULES.every((rule) => rule.test(password))) errors.password = "Mật khẩu chưa đủ các điều kiện bên dưới."
    if (!confirmPassword) errors["confirm-password"] = "Nhập lại mật khẩu."
    else if (password !== confirmPassword) errors["confirm-password"] = "Hai mật khẩu chưa giống nhau."
    if (!termsAccepted) errors["terms-accepted"] = "Bạn cần đồng ý với điều khoản sử dụng để tạo tài khoản."
    showFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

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
        if (result.errorCode === "ACCOUNT_EMAIL_ALREADY_EXISTS") {
          showFieldErrors({ email: mapAuthProblemMessage(result.errorCode) })
          return
        }
        setError(mapAuthProblemMessage(result.errorCode, result.message || "Không thể tạo tài khoản. Vui lòng thử lại."))
        return
      }

      setEmail(nextEmail)
      setPassword("")
      setShowPassword(false)
      goToStep(true)
      setOtpSeconds(OTP_EXPIRY_SECONDS)
      setResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setAttemptsRemaining(OTP_MAX_ATTEMPTS)
      setNotice("")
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
      setNotice("Đã gửi mã mới. Mã cũ không còn dùng được.")
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại sau.")
    } finally {
      setResending(false)
    }
  }

  function errorProps(id: FieldId, hintId?: string) {
    const describedBy = [fieldErrors[id] ? `${id}-error` : "", hintId ?? ""].filter(Boolean).join(" ")
    return {
      "aria-invalid": fieldErrors[id] ? true : undefined,
      "aria-describedby": describedBy || undefined,
    }
  }

  function fieldError(id: FieldId) {
    return fieldErrors[id] ? <p id={`${id}-error`} className={styles.error}>{fieldErrors[id]}</p> : null
  }

  return (
    <div className={styles.sheet}>
      <ol className={styles.steps} aria-label="Các bước tạo tài khoản">
        <li data-state={awaitingOtp ? "done" : "current"} aria-current={awaitingOtp ? undefined : "step"}>
          <i aria-hidden="true">{awaitingOtp ? <Check /> : 1}</i>
          Điền thông tin
        </li>
        <li data-state={awaitingOtp ? "current" : "next"} aria-current={awaitingOtp ? "step" : undefined}>
          <i aria-hidden="true">2</i>
          Xác thực email
        </li>
      </ol>

      {awaitingOtp ? (
        <>
          <h1 ref={titleRef} tabIndex={-1}>Kiểm tra email của bạn</h1>
          <p className={styles.lead}>Nhập mã 6 chữ số đã gửi tới <strong>{email}</strong></p>

          <form method="post" className={styles.form} onSubmit={handleVerify}>
            <div className={styles.field}>
              <label htmlFor="otp">Mã xác thực</label>
              <InputOTP
                id="otp"
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern={REGEXP_ONLY_DIGITS}
                maxLength={6}
                pushPasswordManagerStrategy="none"
                aria-describedby="otp-hint"
                required
              >
                <InputOTPGroup className={styles.otp}>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot key={index} index={index} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              <p id="otp-hint" className={styles.otpHint}>
                {otpSeconds > 0 ? (
                  <span>Mã còn hiệu lực <strong>{formatCountdown(otpSeconds)}</strong></span>
                ) : (
                  <span className={styles.error}>Mã đã hết hạn, hãy gửi lại mã.</span>
                )}
                <span>Còn <strong>{attemptsRemaining}</strong> lần thử</span>
              </p>
            </div>
            {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary} disabled={!hydrated || pending || attemptsRemaining <= 0}>
                {pending ? "Đang xác thực…" : attemptsRemaining <= 0 ? "Hết lượt thử, hãy gửi lại mã" : "Xác thực email"}
              </button>
              <button type="button" className={styles.secondary} disabled={resending || resendCooldown > 0} onClick={handleResend}>
                {resending ? "Đang gửi lại…" : resendCooldown > 0 ? `Gửi lại mã sau ${resendCooldown} giây` : "Gửi lại mã"}
              </button>
            </div>
            <p className={styles.switch}>
              Không thấy thư? Xem cả mục thư rác, hoặc{" "}
              <button
                type="button"
                onClick={() => {
                  setNotice("")
                  setTermsAccepted(false)
                  goToStep(false)
                }}
              >
                đăng ký bằng email khác
              </button>
            </p>
          </form>
        </>
      ) : (
        <>
          <h1 ref={titleRef} tabIndex={-1}>Tạo tài khoản</h1>
          <p className={styles.lead}>Để gửi phim tới lab và theo dõi đơn tráng của bạn.</p>

          <form method="post" className={styles.form} onSubmit={handleRegister} noValidate>
            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="full-name">Họ và tên</label>
                <Input
                  id="full-name"
                  name="fullName"
                  type="text"
                  placeholder="Nguyễn Văn An"
                  autoComplete="name"
                  maxLength={100}
                  required
                  onChange={() => clearFieldError("full-name")}
                  {...errorProps("full-name")}
                />
                {fieldError("full-name")}
              </div>
              <div className={styles.field}>
                <label htmlFor="phone-number">Số điện thoại <small>(không bắt buộc)</small></label>
                <Input
                  id="phone-number"
                  name="phoneNumber"
                  type="tel"
                  placeholder="0912345678"
                  autoComplete="tel"
                  maxLength={15}
                  onChange={() => clearFieldError("phone-number")}
                  {...errorProps("phone-number")}
                />
                {fieldError("phone-number")}
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="ban@example.com"
                autoComplete="email"
                maxLength={255}
                required
                onChange={() => clearFieldError("email")}
                {...errorProps("email", "email-hint")}
              />
              {fieldError("email")}
              <p id="email-hint" className={styles.hint}>Mã xác thực và tin về đơn tráng sẽ gửi tới đây.</p>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="password">Mật khẩu</label>
                <div className={styles.password}>
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    maxLength={72}
                    required
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      clearFieldError("password")
                    }}
                    {...errorProps("password", "password-rules")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label="Hiện mật khẩu"
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </div>
                {fieldError("password")}
              </div>
              <div className={styles.field}>
                <label htmlFor="confirm-password">Nhập lại mật khẩu</label>
                <Input
                  id="confirm-password"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  maxLength={72}
                  required
                  onChange={() => clearFieldError("confirm-password")}
                  {...errorProps("confirm-password")}
                />
                {fieldError("confirm-password")}
              </div>
              <ul id="password-rules" className={styles.rules} aria-label="Điều kiện mật khẩu">
                {PASSWORD_RULES.map((rule) => {
                  const met = rule.test(password)
                  return (
                    <li key={rule.label} data-met={met}>
                      {met ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
                      {rule.label}
                      {met ? <span className="sr-only"> (đạt)</span> : null}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className={styles.field}>
              <label className={styles.terms} htmlFor="terms-accepted">
                <Checkbox
                  id="terms-accepted"
                  checked={termsAccepted}
                  onCheckedChange={(checked) => {
                    setTermsAccepted(checked === true)
                    clearFieldError("terms-accepted")
                  }}
                  {...errorProps("terms-accepted")}
                />
                Tôi đồng ý với điều khoản sử dụng
              </label>
              {fieldError("terms-accepted")}
            </div>

            {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary} disabled={!hydrated || pending}>
                {pending ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
              </button>
            </div>
            <p className={styles.switch}>
              Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
            </p>
          </form>
        </>
      )}
    </div>
  )
}
