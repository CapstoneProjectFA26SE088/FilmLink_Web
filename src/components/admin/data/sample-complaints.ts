/**
 * Dữ liệu mẫu, trường theo đúng bảng `complaints` của backend.
 * Khi có API thì xóa file này và gọi useAdminQuery trong complaints-page.
 */
export type ComplaintStatus = "OPEN" | "AWAITING_INFORMATION" | "RESOLVED";
export type ComplaintConclusion = "FULLY_UPHELD" | "PARTIALLY_UPHELD" | "DISMISSED";
export type Complaint = {
	id: number;
	complaintCode: string;
	complaintType: string;
	description: string;
	status: ComplaintStatus;
	raisedBy: { displayName: string; email: string };
	labName: string;
	subject: { kind: "ORDER" | "SALE"; code: string; paidVnd: number };
	evidence: { id: number; fileName: string; sizeBytes: number; uploadedBy: string }[];
	informationDueAt: string | null;
	conclusion: ComplaintConclusion | null;
	resolutionReason: string | null;
	refundAmountVnd: number | null;
	isCommissionWaived: boolean;
	resolvedAt: string | null;
	createdAt: string;
};

const HOUR = 3_600_000;
const now = Date.now();
const at = (hours: number) => new Date(now + hours * HOUR).toISOString();

const pending = { informationDueAt: null, conclusion: null, resolutionReason: null, refundAmountVnd: null, isCommissionWaived: false, resolvedAt: null };

export const SAMPLE_COMPLAINTS: Complaint[] = [
	{
		...pending,
		id: 108,
		complaintCode: "KN-2612-0108",
		complaintType: "SCAN_QUALITY",
		description: "Bản scan cuộn Portra 400 bị ám xanh toàn bộ và có vệt xước ngang ở 12 khung. Tôi đã nhờ scan lại một lần nhưng kết quả không đổi.",
		status: "OPEN",
		raisedBy: { displayName: "Nguyễn Minh Anh", email: "minhanh@example.test" },
		labName: "Mộc Lab",
		subject: { kind: "ORDER", code: "FL-2611-0412", paidVnd: 160_000 },
		evidence: [
			{ id: 1, fileName: "khung-07.jpg", sizeBytes: 2_410_000, uploadedBy: "Người gửi" },
			{ id: 2, fileName: "khung-12.jpg", sizeBytes: 2_280_000, uploadedBy: "Người gửi" },
		],
		createdAt: at(-5),
	},
	{
		...pending,
		id: 107,
		complaintCode: "KN-2612-0107",
		complaintType: "ROLL_COUNT_DISPUTE",
		description: "Tôi gửi 4 cuộn phim nhưng lab chỉ xác nhận đã nhận 3 cuộn. Tôi có ảnh chụp lúc đóng gói và phiếu gửi hàng.",
		status: "OPEN",
		raisedBy: { displayName: "Trần Quốc Bảo", email: "quocbao@example.test" },
		labName: "Hanoi Darkroom",
		subject: { kind: "ORDER", code: "FL-2611-0398", paidVnd: 420_000 },
		evidence: [{ id: 3, fileName: "dong-goi.jpg", sizeBytes: 1_930_000, uploadedBy: "Người gửi" }],
		createdAt: at(-29),
	},
	{
		...pending,
		id: 105,
		complaintCode: "KN-2612-0105",
		complaintType: "ITEM_CONDITION",
		description: "Máy Nikon FM2 nhận về bị kẹt màn trập ở tốc độ 1/1000, trong khi tin đăng ghi hoạt động tốt ở mọi tốc độ.",
		status: "AWAITING_INFORMATION",
		raisedBy: { displayName: "Lê Thu Hà", email: "thuha@example.test" },
		labName: "Sài Gòn Film Lab",
		subject: { kind: "SALE", code: "KG-2611-0031", paidVnd: 5_400_000 },
		evidence: [{ id: 4, fileName: "kiem-tra-man-trap.jpg", sizeBytes: 3_120_000, uploadedBy: "Người gửi" }],
		informationDueAt: at(52),
		createdAt: at(-120),
	},
	{
		...pending,
		id: 102,
		complaintCode: "KN-2612-0102",
		complaintType: "DAMAGED_FILM",
		description: "Một cuộn Tri-X bị cháy nửa cuộn cuối. Lab báo do máy tráng gặp sự cố nhưng chỉ đề nghị giảm giá lần sau.",
		status: "AWAITING_INFORMATION",
		raisedBy: { displayName: "Phạm Gia Huy", email: "giahuy@example.test" },
		labName: "Mộc Lab",
		subject: { kind: "ORDER", code: "FL-2611-0377", paidVnd: 210_000 },
		evidence: [],
		informationDueAt: at(-6),
		createdAt: at(-190),
	},
	{
		id: 99,
		complaintCode: "KN-2611-0099",
		complaintType: "PAYMENT_DISPUTE",
		description: "Tài khoản bị trừ tiền hai lần cho cùng một đơn. Ngân hàng xác nhận cả hai giao dịch đều thành công.",
		status: "RESOLVED",
		raisedBy: { displayName: "Đỗ Khánh Linh", email: "khanhlinh@example.test" },
		labName: "Hanoi Darkroom",
		subject: { kind: "ORDER", code: "FL-2611-0311", paidVnd: 180_000 },
		evidence: [{ id: 5, fileName: "sao-ke.png", sizeBytes: 640_000, uploadedBy: "Người gửi" }],
		informationDueAt: null,
		conclusion: "FULLY_UPHELD",
		resolutionReason: "Đối soát VNPay cho thấy đơn bị thu hai lần. Hoàn lại toàn bộ giao dịch thứ hai cho khách.",
		refundAmountVnd: 180_000,
		isCommissionWaived: false,
		resolvedAt: at(-250),
		createdAt: at(-310),
	},
	{
		id: 96,
		complaintCode: "KN-2611-0096",
		complaintType: "SCAN_QUALITY",
		description: "Ảnh scan có độ phân giải thấp hơn gói đã đặt. Tôi đặt gói 6K nhưng file giao chỉ khoảng 3K.",
		status: "RESOLVED",
		raisedBy: { displayName: "Vũ Hoàng Long", email: "hoanglong@example.test" },
		labName: "Sài Gòn Film Lab",
		subject: { kind: "ORDER", code: "FL-2611-0287", paidVnd: 260_000 },
		evidence: [],
		informationDueAt: null,
		conclusion: "PARTIALLY_UPHELD",
		resolutionReason: "Lab giao sai độ phân giải ở một trong hai cuộn. Hoàn phần chênh lệch của cuộn bị ảnh hưởng.",
		refundAmountVnd: 60_000,
		isCommissionWaived: true,
		resolvedAt: at(-400),
		createdAt: at(-480),
	},
	{
		id: 91,
		complaintCode: "KN-2611-0091",
		complaintType: "REFUND_REQUEST",
		description: "Tôi muốn hủy đơn và hoàn tiền vì đổi ý, dù lab đã tráng xong phim của tôi từ hôm trước.",
		status: "RESOLVED",
		raisedBy: { displayName: "Bùi Ngọc Mai", email: "ngocmai@example.test" },
		labName: "Mộc Lab",
		subject: { kind: "ORDER", code: "FL-2611-0254", paidVnd: 150_000 },
		evidence: [],
		informationDueAt: null,
		conclusion: "DISMISSED",
		resolutionReason: "Lab đã hoàn thành công đoạn tráng trước khi khách yêu cầu hủy nên không đủ điều kiện hoàn tiền.",
		refundAmountVnd: null,
		isCommissionWaived: false,
		resolvedAt: at(-560),
		createdAt: at(-600),
	},
];
