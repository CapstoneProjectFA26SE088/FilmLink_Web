import { AVATAR_SIZE, cropSquare, type Crop, type Size } from "./avatar";

export function loadImage(url: string) {
	return new Promise<HTMLImageElement>((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error("Image could not be decoded."));
		image.src = url;
	});
}

function canvasFile(draw: (context: CanvasRenderingContext2D) => void, type: "image/png" | "image/jpeg") {
	const canvas = document.createElement("canvas");
	canvas.width = AVATAR_SIZE;
	canvas.height = AVATAR_SIZE;
	const context = canvas.getContext("2d");
	if (!context) return Promise.reject(new Error("Canvas is unavailable."));
	context.imageSmoothingQuality = "high";
	// JPEG không có nền trong suốt: tô trắng để PNG trong suốt không bị nền đen.
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
	draw(context);
	return new Promise<File>((resolve, reject) => {
		canvas.toBlob(
			(blob) => blob
				? resolve(new File([blob], type === "image/png" ? "avatar.png" : "avatar.jpg", { type }))
				: reject(new Error("Canvas export failed.")),
			type,
			0.92,
		);
	});
}

/** API chỉ nhận JPG/PNG nên SVG của DiceBear được vẽ lại thành PNG ngay trên trình duyệt. */
export async function characterFile(url: string) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`DiceBear responded ${response.status}.`);
	const objectUrl = URL.createObjectURL(new Blob([await response.text()], { type: "image/svg+xml" }));
	try {
		const image = await loadImage(objectUrl);
		return await canvasFile((context) => context.drawImage(image, 0, 0, AVATAR_SIZE, AVATAR_SIZE), "image/png");
	} finally {
		URL.revokeObjectURL(objectUrl);
	}
}

/** Vẽ lại qua canvas cũng loại bỏ EXIF, gồm cả toạ độ GPS của ảnh chụp. */
export async function croppedFile(url: string, size: Size, crop: Crop) {
	const image = await loadImage(url);
	const { x, y, side } = cropSquare(size, crop);
	return canvasFile((context) => context.drawImage(image, x, y, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE), "image/jpeg");
}
