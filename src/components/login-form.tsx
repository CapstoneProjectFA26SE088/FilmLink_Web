"use client"

import { shouldOfferAvatar } from "@/lib/avatar"
import { accountHome } from "@/lib/expert-access"
import {
  formatCountdown,
  isTemporaryLockoutError,
  isUnverifiedAccountError,
  LOGIN_LOCKOUT_SECONDS,
  mapAuthProblemMessage,
} from "@/lib/auth-feedback"
import { useHydrated } from "@/hooks/use-hydrated"
import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { cn } from "cn"
import { ArrowUpRight, Eye, EyeOff, FlaskConical, LockKeyhole, Mail } from "lucide-react"

import { InlineMessage } from "@/components/shared/feedback/inline-message"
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type ApiError = { message?: string; errorCode?: string }
type AccountResponse = { id?: number; role?: string; mustChangePassword?: boolean; hasAvatar?: boolean }

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const hydrated = useHydrated()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [lockoutSeconds, setLockoutSeconds] = useState(0)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (lockoutSeconds <= 0) return
    const timer = window.setInterval(() => {
      setLockoutSeconds((current) => (current <= 1 ? 0 : current - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockoutSeconds])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lockoutSeconds > 0) return
    setPending(true)
    setError("")
    setUnverifiedEmail(null)

    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") || "").trim()
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password: form.get("password"),
        }),
      })
      const result = (await response.json().catch(() => ({}))) as ApiError

      if (!response.ok) {
        if (isTemporaryLockoutError(result.errorCode)) {
          setLockoutSeconds(LOGIN_LOCKOUT_SECONDS)
        }
        if (isUnverifiedAccountError(result.errorCode) && email) {
          setUnverifiedEmail(email)
        }
        setError(mapAuthProblemMessage(result.errorCode, result.message || "Không thể đăng nhập. Vui lòng thử lại."))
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
      if (account.mustChangePassword) {
        router.replace("/change-password")
        return
      }
      router.replace(shouldOfferAvatar(account) ? "/avatar" : accountHome(account.role))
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
          <CardTitle>Chào mừng trở lại</CardTitle>
          <CardDescription>
            Đăng nhập để theo dõi cuộn phim và đơn tráng của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="post" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <div className="relative" data-icon-input>
                  <Mail aria-hidden="true" className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="ban@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
                  <Link
                    href="/forgot-password"
                    className="ml-auto inline-block text-sm text-brand underline-offset-4 hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative" data-icon-input data-trailing-input>
                  <LockKeyhole aria-hidden="true" className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    aria-pressed={showPassword}
                    className="absolute top-1/2 right-0 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  </button>
                </div>
              </Field>
              {lockoutSeconds > 0 ? (
                <InlineMessage tone="error">
                  Tài khoản đang tạm khóa — vui lòng thử lại sau{" "}
                  <strong className="tabular-nums">{formatCountdown(lockoutSeconds)}</strong>.
                </InlineMessage>
              ) : error ? (
                <InlineMessage tone="error">{error}</InlineMessage>
              ) : null}
              {unverifiedEmail ? (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/register?verify=1&email=${encodeURIComponent(unverifiedEmail)}`} />}
                >
                  Xác thực email bằng mã OTP ngay
                </Button>
              ) : null}
              <Field>
                <Button type="submit" disabled={!hydrated || pending || lockoutSeconds > 0}>
                  {pending
                    ? "Đang đăng nhập…"
                    : lockoutSeconds > 0
                      ? `Tạm khóa (${formatCountdown(lockoutSeconds)})`
                      : "Đăng nhập"}
                </Button>
                <div className="my-2 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                  hoặc
                </div>
                <Button variant="outline" nativeButton={false} render={<Link href="/register" />}>
                  Tạo tài khoản mới
                </Button>
              </Field>
            </FieldGroup>
          </form>
          <Link
            href="/open-lab"
            className="group mt-8 flex items-center gap-3 rounded-xl border border-dashed border-border-strong p-3 text-foreground no-underline transition-colors hover:border-brand hover:bg-brand-soft/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <FlaskConical aria-hidden="true" className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <strong className="text-sm font-semibold">Bạn là chủ phòng lab?</strong>
              <small className="text-xs text-muted-foreground">Đăng ký Film Lab để nhận đơn tráng phim.</small>
            </span>
            <ArrowUpRight aria-hidden="true" className="ml-auto size-4 text-muted-foreground group-hover:text-brand" />
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
