import { Suspense } from "react"
import { RegisterForm } from "@/components/register-form"

export default function Page() {
  return (
    <div className="auth-form-page flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Suspense fallback={null}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  )
}
