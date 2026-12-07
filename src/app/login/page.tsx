import Link from "next/link"
import { LoginForm } from "@/components/login-form"

export default function Page() {
  return (
    <div className="auth-form-page flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Về trang chủ
        </Link>
        <LoginForm />
      </div>
    </div>
  )
}
