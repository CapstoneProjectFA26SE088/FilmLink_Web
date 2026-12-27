export const FEED_IMAGES_MAX = 10;
export const FEED_IMAGE_BYTES = 10 * 1024 * 1024;

const isSameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** Adds the photos that can be uploaded; `notice` says which ones were left out and why. */
export function addFeedImages(current: readonly File[], incoming: Iterable<File>) {
	const files = [...current];
	const wrongType: string[] = [];
	const tooLarge: string[] = [];
	let overflow = 0;
	for (const file of incoming) {
		if (files.some((added) => isSameFile(added, file))) continue;
		if (!/^image\/(jpeg|png)$/.test(file.type)) wrongType.push(file.name);
		else if (file.size > FEED_IMAGE_BYTES) tooLarge.push(file.name);
		else if (files.length >= FEED_IMAGES_MAX) overflow += 1;
		else files.push(file);
	}
	const notice = [
		wrongType.length ? `Chỉ nhận ảnh JPG hoặc PNG nên đã bỏ qua ${wrongType.join(", ")}.` : "",
		tooLarge.length ? `Mỗi ảnh tối đa 10 MB nên đã bỏ qua ${tooLarge.join(", ")}.` : "",
		overflow ? `Mỗi bài tối đa ${FEED_IMAGES_MAX} ảnh nên đã bỏ qua ${overflow} ảnh cuối.` : "",
	].filter(Boolean).join(" ");
	return { files, notice: notice || null };
}
