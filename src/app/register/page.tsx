import { Suspense } from "react"
import { AuthPageShell } from "@/components/auth-page-shell"
import { RegisterForm } from "@/components/register-form"

export default function Page() {
  return (
    <AuthPageShell backHref="/login" backLabel="Quay lại đăng nhập" scene="register">
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </AuthPageShell>
  )
}
