/** Same hosts next/image is allowed to load from (see next.config.ts). */
export function isAllowedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || url.username || url.password) return false
    const host = url.hostname.toLowerCase()
    if (host.endsWith(".blob.core.windows.net")) return true
    return (process.env.NEXT_PUBLIC_MEDIA_HOSTS ?? "")
      .split(",")
      .map((entry) => entry.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
      .filter(Boolean)
      .includes(url.host.toLowerCase())
  } catch {
    return false
  }
}
