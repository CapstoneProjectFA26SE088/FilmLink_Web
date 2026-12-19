/**
 * Dữ liệu mẫu, trường theo đúng bảng `subscription_plans` và `lab_subscriptions` của backend.
 * Khi có API thì xóa file này và gọi useAdminQuery trong subscriptions-page.
 */
import type { ChartPoint } from "../shared/charts";

export type SubscriptionPlan = {
	id: number;
	planCode: string;
	planName: string;
	description: string;
	monthlyPriceVnd: number;
	hasDisplayPriority: boolean;
	status: "ACTIVE" | "INACTIVE";
};
export type LabSubscription = {
	id: number;
	labName: string;
	planId: number;
	startsAt: string;
	endsAt: string;
	status: "ACTIVE" | "EXPIRED" | "CANCELLED";
};

const DAY = 86_400_000;
const now = Date.now();
const day = (offset: number) => new Date(now + offset * DAY).toISOString();

export const SAMPLE_PLANS: SubscriptionPlan[] = [
	{ id: 1, planCode: "BASIC", planName: "Cơ bản", description: "Nhận đơn, quản lý máy và lịch xử lý.", monthlyPriceVnd: 0, hasDisplayPriority: false, status: "ACTIVE" },
	{ id: 2, planCode: "GROWTH", planName: "Phát triển", description: "Thêm báo cáo doanh thu và xuất dữ liệu đơn.", monthlyPriceVnd: 299_000, hasDisplayPriority: false, status: "ACTIVE" },
	{ id: 3, planCode: "PRO", planName: "Chuyên nghiệp", description: "Lab được ưu tiên hiển thị trong tìm kiếm và gợi ý.", monthlyPriceVnd: 599_000, hasDisplayPriority: true, status: "ACTIVE" },
];

export const SAMPLE_SUBSCRIPTIONS: LabSubscription[] = [
	{ id: 21, labName: "Mộc Lab", planId: 3, startsAt: day(-24), endsAt: day(6), status: "ACTIVE" },
	{ id: 20, labName: "Hanoi Darkroom", planId: 3, startsAt: day(-12), endsAt: day(18), status: "ACTIVE" },
	{ id: 19, labName: "Sài Gòn Film Lab", planId: 2, startsAt: day(-27), endsAt: day(3), status: "ACTIVE" },
	{ id: 18, labName: "Đà Nẵng Film House", planId: 2, startsAt: day(-8), endsAt: day(22), status: "ACTIVE" },
	{ id: 17, labName: "Lab 36", planId: 2, startsAt: day(-15), endsAt: day(15), status: "ACTIVE" },
	{ id: 16, labName: "Bạc Halide Studio", planId: 1, startsAt: day(-20), endsAt: day(10), status: "ACTIVE" },
	{ id: 14, labName: "Cần Thơ Analog", planId: 2, startsAt: day(-64), endsAt: day(-34), status: "EXPIRED" },
	{ id: 11, labName: "Phòng Tối Huế", planId: 3, startsAt: day(-50), endsAt: day(-20), status: "CANCELLED" },
];

/** Thu hằng tháng trong 6 tháng gần nhất. */
export const SAMPLE_REVENUE: ChartPoint[] = [598_000, 897_000, 1_196_000, 1_495_000, 1_794_000, 2_095_000].map((value, index) => {
	const date = new Date(now);
	date.setDate(1);
	date.setMonth(date.getMonth() - (5 - index));
	const month = date.getMonth() + 1;
	return { label: `Th ${month}`, fullLabel: `Tháng ${month}/${date.getFullYear()}`, value };
});
