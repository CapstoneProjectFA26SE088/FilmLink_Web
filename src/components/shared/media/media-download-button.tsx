"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadMedia } from "@/lib/media-download";

export function MediaDownloadButton({ url, filename, label = "Tải xuống" }: { url: string; filename: string; label?: string }) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleClick() {
		setBusy(true);
		setError(null);
		try {
			await downloadMedia(url, filename);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Không tải được tệp.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<span className="inline-flex flex-wrap items-center gap-2">
			<Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void handleClick()}>
				{busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
				{label}
			</Button>
			{error ? <span role="alert" className="text-xs text-destructive">{error}</span> : null}
		</span>
	);
}
