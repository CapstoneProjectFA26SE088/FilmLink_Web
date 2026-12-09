import { AuthPageShell } from "@/components/auth-page-shell"
import { LoginForm } from "@/components/login-form"

export default function Page() {
  return (
    <AuthPageShell backHref="/" backLabel="Quay lại trang chủ">
      <LoginForm />
    </AuthPageShell>
  )
}
