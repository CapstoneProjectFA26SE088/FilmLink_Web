import { redirect } from "next/navigation"
import { AuthPageShell } from "@/components/auth-page-shell"
import { ForcedPasswordChange } from "@/components/forced-password-change"
import { getSessionTokens } from "@/lib/server/auth-bff"

export default async function ChangePasswordPage() {
  const { accessToken, refreshToken } = await getSessionTokens()
  if (!accessToken || !refreshToken) redirect("/login")

  return (
    <AuthPageShell backHref="/login" backLabel="Đăng nhập tài khoản khác" scene="setup">
      <ForcedPasswordChange />
    </AuthPageShell>
  )
}
