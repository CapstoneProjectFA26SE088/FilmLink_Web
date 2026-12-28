/** Loại giấy tờ backend nhận khi nộp hồ sơ mở Film Lab; phải có ít nhất một giấy phép kinh doanh (UC08). */
export const LAB_DOCUMENT_TYPES = {
	BUSINESS_LICENSE: "Giấy phép kinh doanh",
	OTHER: "Giấy tờ khác",
} as const;

export type LabDocumentType = keyof typeof LAB_DOCUMENT_TYPES;

export function isLabDocumentType(value: unknown): value is LabDocumentType {
	return typeof value === "string" && Object.hasOwn(LAB_DOCUMENT_TYPES, value);
}

/**
 * Backend đọc phần `data` như JSON nên phần này phải mang kiểu `application/json`.
 * Gửi chuỗi trần thì bị trả 415 "Content-Type 'application/octet-stream' is not supported".
 * `documentTypes` đi theo đúng thứ tự của `documents`.
 */
export function buildLabApplicationBody(data: string, documents: File[], documentTypes: LabDocumentType[]): FormData {
	const body = new FormData();
	body.append("data", new Blob([data], { type: "application/json" }), "data.json");
	for (const file of documents) body.append("documents", file, file.name);
	for (const type of documentTypes) body.append("documentTypes", type);
	return body;
}
