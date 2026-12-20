import { stageLabel } from "@/components/shared/status/labels";
import { formatDate, formatDay, formatMoney } from "@/lib/format";
import type { OrderDetail } from "@/lib/photographer-api";
import { awaitingCustomerResponse } from "@/lib/schedule-change";

const STAGE_TITLE: Record<string, string> = {
	RECEIVED: "Lab đang chuẩn bị tráng phim",
	DEVELOPING: "Phim đang được tráng",
	WASHING: "Phim đang được rửa",
	DRYING: "Phim đang được sấy khô",
	SCANNING: "Phim đang được scan",
	QC: "Lab đang kiểm tra lần cuối",
};

export function labAddress(lab: OrderDetail["lab"]) {
	return lab ? [lab.addressLine, lab.district, lab.province].filter(Boolean).join(", ") : "";
}

function isPastDay(value: string, now = new Date()) {
	return new Date(value).setHours(23, 59, 59, 999) < now.getTime();
}

/** Câu đầu trang: đơn đang ở đâu và bước tiếp theo là gì, nói theo góc nhìn của khách. */
export function orderHeadline(order: OrderDetail): { title: string; detail: string } {
	const lab = order.lab?.labName ?? "Film Lab";
	const address = labAddress(order.lab) || lab;
	const rolls = `${order.rolls.length} cuộn phim`;
	const due = order.promisedReturnAt ?? order.expectedReturnAt;
	const changePending = order.scheduleChanges.some((change) => awaitingCustomerResponse(change));
	const overdue = Boolean(due) && isPastDay(due!);
	const dueText = changePending
		? "Lab xin dời ngày trả phim, hãy trả lời ở bên dưới."
		: due
			? overdue
				? `Đã quá ngày hẹn trả ${formatDay(due)}. Liên hệ ${lab} để hỏi ngày mới.`
				: `Hẹn trả phim ${formatDay(due)}.`
			: "Lab chưa báo ngày trả phim.";

	switch (order.status) {
		case "AWAITING_PAYMENT":
			return {
				title: "Chờ bạn thanh toán",
				detail: `Thanh toán xong, đơn mới được gửi đến ${lab}. Đơn chưa thanh toán sẽ tự hủy sau một thời gian.`,
			};
		case "AWAITING_LAB_CONFIRMATION":
			return {
				title: "Chờ lab xác nhận đơn",
				detail: `${lab} đang xem đơn của bạn. Hãy giữ phim lại cho đến khi lab xác nhận.`,
			};
		case "AWAITING_FILM":
			if (order.filmHandoverMethod === "PICKUP") {
				const pickup = order.pickupWindowStartAt
					? `Lab hẹn đến lấy từ ${formatDate(order.pickupWindowStartAt)} đến ${formatDate(order.pickupWindowEndAt)}.`
					: "Lab sẽ đến lấy theo địa chỉ bạn đã ghi.";
				return { title: "Chờ lab đến lấy phim", detail: `Chuẩn bị sẵn ${rolls}. ${pickup}` };
			}
			return {
				title: order.filmHandoverMethod === "PARCEL_SHIPPING" ? "Gửi phim đến lab" : "Mang phim đến lab",
				detail: `${lab} đã xác nhận đơn. Đưa ${rolls} đến ${address} và báo mã đơn ${order.orderCode}.`,
			};
		case "AWAITING_MACHINE_ASSIGNMENT":
			return { title: "Lab đã nhận phim", detail: `Phim đang chờ đến lượt vào máy tráng. ${dueText}` };
		case "IN_PROCESSING": {
			const stage = order.stages.at(-1)?.stage;
			return {
				title: stage ? (STAGE_TITLE[stage] ?? stageLabel(stage)) : "Lab đang xử lý phim",
				detail: changePending || overdue ? dueText : `Bạn chưa cần làm gì. ${dueText}`,
			};
		}
		case "AWAITING_TOP_UP":
			return {
				title: "Đơn có chi phí phát sinh",
				detail: `${order.outstandingVnd ? `Cần thanh toán thêm ${formatMoney(order.outstandingVnd)}. ` : ""}Liên hệ ${lab} để được hướng dẫn.`,
			};
		case "READY_FOR_HANDOVER":
			return { title: "Phim đã xong, mời bạn đến nhận", detail: `Ảnh scan đã xem được. Nhận lại phim tại ${address}.` };
		case "DELIVERED":
			return order.keepNegativesAtLab
				? {
						title: "Bạn đã nhận đủ ảnh scan chưa?",
						detail: "Lab đã giao ảnh scan và giữ âm bản giúp bạn. Kiểm tra đủ ảnh rồi hãy xác nhận để đóng đơn.",
					}
				: {
						title: "Bạn đã nhận đủ phim chưa?",
						detail: `${lab} ghi nhận đã trả phim cho bạn. Kiểm tra đủ ${rolls} rồi hãy xác nhận để đóng đơn.`,
					};
		case "CLOSED":
			return {
				title: "Đơn đã hoàn tất",
				detail: order.keepNegativesAtLab ? `Âm bản đang được ${lab} giữ giúp bạn.` : "Bạn đã nhận lại đủ phim.",
			};
		case "CANCELLED":
			return {
				title: "Đơn đã hủy",
				detail: order.filmReturnPending
					? `Lab vẫn đang giữ phim của bạn. Hãy đến ${address} để nhận lại.`
					: "Đơn này không được xử lý tiếp.",
			};
		case "SUSPENDED":
			return {
				title: "Đơn đang tạm ngưng",
				detail: `${lab} đang bị tạm khóa nên chưa thể làm tiếp. Đơn của bạn không bị hủy.`,
			};
		default:
			return { title: "Đơn đang được xử lý", detail: dueText };
	}
}
