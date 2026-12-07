# Kế hoạch hotfix/service

Nguồn: Google Sheet "Test" (TC001-TC023), đối chiếu với source FE.

## Nhóm 1 (lỗi chặn nghiệp vụ)
- TC018/TC020: machines-page.tsx chỉ giữ sự cố trong state phiên; sau F5 mất bảng và nút "Giải quyết sự cố". Sự cố mới đè sự cố cũ (Record theo machineId). Máy Scan hiển thị "cuộn/giờ". Chưa hiện giờ bắt đầu/dự kiến sửa xong.
  Sửa: nạp openIncidents từ API khi load; state là mảng theo incident.id; đơn vị theo machineType; hiện khung giờ.
- TC023: schedule-change-answer.tsx bắt khách gõ mã #id. Sửa: liệt kê phiếu đổi lịch nếu API trả về; giữ nhập tay làm phương án dự phòng.
- TC014: không có chọn máy phía khách trong FE; cần backend kiểm tra. Chỉ ghi chú.

## Nhóm 2 (cần chốt nghiệp vụ): TC017, TC013, TC019
## Nhóm 3 (hiển thị/dữ liệu): TC012, TC016, TC006, TC015
## Nhóm 4 (tài khoản/đăng ký): TC002, TC003, TC004, TC007, TC021
