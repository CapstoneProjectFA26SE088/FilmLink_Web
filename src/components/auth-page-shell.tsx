import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Film } from "lucide-react"
import { Button } from "@/components/ui/button"

export function AuthPageShell({
  backHref,
  backLabel,
  children,
}: {
  backHref: string
  backLabel: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-surface-muted/40 p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground hover:text-foreground"
            nativeButton={false}
            render={<Link href={backHref} />}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {backLabel}
          </Button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground hover:text-brand"
          >
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-brand text-brand-foreground">
              <Film className="size-3.5" aria-hidden="true" />
            </span>
            FilmLink
          </Link>
        </div>
        {children}
      </div>
    </div>
  )
}
