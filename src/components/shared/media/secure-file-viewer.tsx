"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fetchMediaBlob } from "@/lib/media-download";

type Loaded = { objectUrl: string; isPdf: boolean };

/** Shows a signed image or PDF inside a dialog; the signed URL is never navigated to. */
export function SecureFileViewer({ url, title, label }: { url: string; title: string; label: string }) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
				{label}
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent overlayClassName="z-[60]" className="z-[60] flex max-h-[90vh] w-[95vw] flex-col sm:max-w-4xl">
					<DialogHeader className="pr-8">
						<DialogTitle>{title}</DialogTitle>
					</DialogHeader>
					{open ? <SecureFileBody url={url} title={title} /> : null}
				</DialogContent>
			</Dialog>
		</>
	);
}

function SecureFileBody({ url, title }: { url: string; title: string }) {
	const [file, setFile] = useState<Loaded | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let objectUrl: string | null = null;
		let cancelled = false;
		fetchMediaBlob(url)
			.then((blob) => {
				if (cancelled) return;
				objectUrl = URL.createObjectURL(blob);
				setFile({ objectUrl, isPdf: blob.type === "application/pdf" });
			})
			.catch((cause: unknown) => {
				if (!cancelled) setError(cause instanceof Error ? cause.message : "Không tải được tệp.");
			});
		return () => {
			cancelled = true;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [url]);

	if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
	if (!file) {
		return (
			<div role="status" className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
				<LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Đang tải tệp…
			</div>
		);
	}
	return file.isPdf ? (
		<iframe src={file.objectUrl} title={title} className="h-[70vh] w-full rounded-lg border border-border" />
	) : (
		// eslint-disable-next-line @next/next/no-img-element -- local blob URL
		<img
			src={file.objectUrl}
			alt={title}
			draggable={false}
			onContextMenu={(event) => event.preventDefault()}
			className="max-h-[70vh] w-full select-none rounded-lg object-contain"
		/>
	);
}
