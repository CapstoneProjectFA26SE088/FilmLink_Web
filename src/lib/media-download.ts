const EXTENSIONS: Record<string, string> = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
	"application/pdf": "pdf",
};

export async function fetchMediaBlob(url: string): Promise<Blob> {
	const response = await fetch("/api/media/download", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ url }),
	});
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string };
		throw new Error(body.message || "Không tải được tệp, vui lòng thử lại.");
	}
	return response.blob();
}

/** Saves a signed media file to the device without opening it in a new tab. */
export async function downloadMedia(url: string, baseName: string) {
	const blob = await fetchMediaBlob(url);
	const objectUrl = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = objectUrl;
	anchor.download = `${baseName}.${EXTENSIONS[blob.type] ?? "bin"}`;
	anchor.click();
	setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
}
