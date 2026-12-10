"use client"

import { isExpertRole, nonExpertHome } from "@/lib/expert-access"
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
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type ApiError = { message?: string; errorCode?: string }
type AccountResponse = { role?: string; mustChangePassword?: boolean }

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
      <Card className="border-border/80 bg-surface shadow-sm">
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
                    className="ml-auto inline-block text-sm text-brand underline-offset-4 hover:underline"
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
                <FieldDescription className="text-center">
                  Chưa có tài khoản?{" "}
                  <Link href="/register" className="text-brand underline-offset-4 hover:underline">
                    Đăng ký
                  </Link>
                </FieldDescription>
                <FieldDescription className="text-center">
                  Bạn là chủ phòng lab?{" "}
                  <Link href="/open-lab" className="text-brand underline-offset-4 hover:underline">
                    Đăng ký Film Lab
                  </Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
