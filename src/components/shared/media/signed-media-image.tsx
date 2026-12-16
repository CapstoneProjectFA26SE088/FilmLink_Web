"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import { isSafeHttpUrl } from "@/lib/photographer-api";

export const DEFAULT_SIGNED_MEDIA_TTL_MS = 10 * 60_000;

export type SignedMediaImageProps = {
  src: string | null | undefined;
  alt: string;
  sizes?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  decorative?: boolean;
  expiresAt?: string | null;
  ttlMs?: number;
  fallback?: ReactNode;
  onRefreshUrl?: () => Promise<void> | void;
};

function resolveConfiguredMediaHosts(): string[] {
  const raw = process.env.NEXT_PUBLIC_MEDIA_HOSTS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

function isConfiguredNextImageHost(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") return true;
    if (host.endsWith(".blob.core.windows.net")) return true;
    return resolveConfiguredMediaHosts().includes(host);
  } catch {
    return false;
  }
}

export function isSignedUrlNearExpiry(
  expiresAt: string | null | undefined,
  ttlMs = DEFAULT_SIGNED_MEDIA_TTL_MS,
  nowMs = Date.now(),
): boolean {
  if (!expiresAt) return false;
  const parsed = Date.parse(expiresAt);
  if (Number.isNaN(parsed)) return false;
  return parsed - nowMs <= Math.min(60_000, Math.floor(ttlMs / 10));
}

export function SignedMediaImage({
  src,
  alt,
  sizes = "(max-width: 760px) 100vw, 33vw",
  className,
  imgClassName,
  priority = false,
  decorative = false,
  expiresAt,
  ttlMs = DEFAULT_SIGNED_MEDIA_TTL_MS,
  fallback = null,
  onRefreshUrl,
}: SignedMediaImageProps) {
  const safeSrc = src && isSafeHttpUrl(src) ? src : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const refreshedSrcsRef = useRef<Set<string>>(new Set());

  async function handleError() {
    if (!safeSrc) return;
    if (!refreshedSrcsRef.current.has(safeSrc) && onRefreshUrl) {
      refreshedSrcsRef.current.add(safeSrc);
      try {
        await onRefreshUrl();
      } catch {
        // Fall through to mark this URL as failed so UI switches to fallback cleanly.
      }
    }
    setFailedSrc(safeSrc);
  }

  if (!safeSrc || failedSrc === safeSrc) {
    return fallback ? <>{fallback}</> : null;
  }

  const nearExpiry = isSignedUrlNearExpiry(expiresAt, ttlMs);

  return (
    <span
      className={cn("relative block size-full overflow-hidden select-none [-webkit-touch-callout:none]", className)}
      onContextMenu={(event) => event.preventDefault()}
      data-slot="signed-media-image"
      data-near-expiry={nearExpiry ? "true" : undefined}
    >
      <Image
        src={safeSrc}
        alt={decorative ? "" : alt}
        aria-hidden={decorative || undefined}
        fill
        draggable={false}
        sizes={sizes}
        priority={priority}
        unoptimized={!isConfiguredNextImageHost(safeSrc)}
        className={cn("object-cover", imgClassName)}
        onError={() => {
          void handleError();
        }}
      />
    </span>
  );
}
