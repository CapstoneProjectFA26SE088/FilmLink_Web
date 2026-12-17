# Danh sách màn hình FilmLink Web

Cập nhật: 17/12/2026 · Nguồn: các file `page.tsx` trong `src/app`

Tài liệu liệt kê mọi màn hình của FilmLink Web theo vai trò người dùng. Đặc tả chi tiết từng màn hình nằm ở [screen-ui-spec.md](screen-ui-spec.md); ngôn ngữ thiết kế nằm ở [design.md](design.md).

## Cách đọc

- **Mã**: dùng để tham chiếu trong backlog, user story và test case (ví dụ `SCR-G01`).
- **Route**: đường dẫn trong ứng dụng. `[id]` là tham số động.
- **Giao diện**:
  - *Sổ ảnh phim*: đã làm lại theo hướng thiết kế mới (xem `design.md` mục 2).
  - *Workspace*: theo `DESIGN_SYSTEM.md` (nền trung tính, nút xanh).
  - *Auth*: khung xác thực có trình chiếu ảnh.
- **Đặc tả**: *Có* nghĩa là đã có đặc tả chi tiết trong `screen-ui-spec.md`; *Chưa* là cần bổ sung.

Tổng cộng: **54 file `page.tsx`** tương ứng **65 màn hình** trong bảng. Chênh lệch vì `/` chứa 4 mục trong cùng trang, `/marketplace/my-hub/[section]` có 8 mục, thêm 2 màn hình lỗi; còn `/marketplace/my-hub` chỉ chuyển hướng nên không tính.

## 1. Khách (chưa đăng nhập)

Trang `/` là một ứng dụng một trang: thanh bên trái chuyển giữa các mục mà không đổi URL. Mục cần tài khoản hiển thị màn hình "cần đăng nhập".

| Mã | Màn hình | Route / mục | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-G01 | Trang chủ | `/` → mục Trang chủ | Giới thiệu FilmLink, dải phim ảnh Việt Nam, danh sách lab, quy trình tráng, hỏi đáp | Sổ ảnh phim | Có |
| SCR-G02 | Đặt dịch vụ (khách) | `/` → mục Đặt dịch vụ | Xem và so sánh lab; bấm đặt sẽ chuyển tới đăng nhập | Workspace | Chưa |
| SCR-G03 | Cộng đồng (khách) | `/` → mục Cộng đồng | Đọc bài viết, lọc theo loại phim; đăng bài cần đăng nhập | Sổ ảnh phim | Có |
| SCR-G04 | Cần đăng nhập | `/` → Đơn hàng, Trợ lý AI, Tài khoản | Giải thích mục này cần tài khoản và dẫn tới đăng nhập | Workspace | Chưa |
| SCR-G05 | Mở Film Lab | `/open-lab` | Chủ lab nộp hồ sơ đăng ký đối tác | Workspace | Chưa |

## 2. Xác thực

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-A01 | Đăng nhập | `/login` | Đăng nhập bằng email và mật khẩu | Auth | Có (khung chung) |
| SCR-A02 | Đăng ký | `/register` | Tạo tài khoản người chụp | Auth | Có (khung chung) |
| SCR-A03 | Quên mật khẩu | `/forgot-password` | Nhận mã xác nhận qua email để đặt lại mật khẩu | Auth | Có (khung chung) |
| SCR-A04 | Đổi mật khẩu bắt buộc | `/change-password` | Tài khoản được cấp sẵn (ví dụ chủ lab) đặt mật khẩu riêng ở lần đầu | Auth | Có (khung chung) |

## 3. Người chụp (Photographer, vai trò user)

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-U01 | Bảng điều khiển | `/dashboard` | Tổng quan cá nhân: đơn đang xử lý, lối tắt | Workspace | Chưa |
| SCR-U02 | Đặt dịch vụ | `/services` | Tìm lab, chọn gói, tạo đơn và khai báo cuộn phim | Workspace | Chưa |
| SCR-U03 | Đơn hàng | `/orders` | Danh sách đơn tráng/scan của tôi | Workspace | Chưa |
| SCR-U04 | Chi tiết đơn | `/orders/[id]` | Trạng thái từng chặng, thông tin cuộn, thanh toán | Workspace | Chưa |
| SCR-U05 | Kho ảnh số | `/archive` | Các cuộn đã scan, lưu thông số | Workspace | Chưa |
| SCR-U06 | Chi tiết cuộn trong kho | `/archive/[id]` | Xem và tải ảnh scan của một cuộn | Workspace | Chưa |
| SCR-U07 | Cộng đồng | `/community` | Như SCR-G03, có thêm ô đăng bài | Sổ ảnh phim | Có |
| SCR-U08 | Workshop & Photowalk | `/community/events` | Xem và giữ chỗ sự kiện chụp chung (dữ liệu prototype) | Workspace | Chưa |
| SCR-U09 | Trợ lý AI | `/ai-support` | Hỏi đáp về phim, cách chụp, cách gửi lab | Workspace | Chưa |
| SCR-U10 | Tài khoản | `/profile` | Thông tin cá nhân, cài đặt tài khoản | Workspace | Chưa |
| SCR-U11 | Đăng ký Expert | `/expert-application` | Nộp hồ sơ trở thành chuyên gia | Workspace | Chưa |
| SCR-U12 | Chợ ký gửi | `/marketplace` | Duyệt thiết bị ký gửi đang bán | Workspace | Chưa |
| SCR-U13 | Chi tiết sản phẩm ký gửi | `/marketplace/[id]` | Thông tin thiết bị, mua | Workspace | Chưa |
| SCR-U14 | Đặt lịch ký gửi | `/marketplace/my-hub/booking` | Đặt lịch mang thiết bị tới ký gửi | Workspace | Chưa |
| SCR-U15 | Duyệt giá đề xuất | `/marketplace/my-hub/offers` | Chấp nhận/từ chối giá lab đề xuất cho thiết bị | Workspace | Chưa |
| SCR-U16 | Tài khoản nhận tiền | `/marketplace/my-hub/balance` | Số dư và tài khoản nhận tiền ký gửi | Workspace | Chưa |
| SCR-U17 | Lịch hẹn gửi máy | `/marketplace/my-hub/bookings` | Theo dõi lịch hẹn ký gửi (trang mặc định của `/marketplace/my-hub`) | Workspace | Chưa |
| SCR-U18 | Thiết bị đang gửi | `/marketplace/my-hub/items` | Thiết bị đang ký gửi | Workspace | Chưa |
| SCR-U19 | Doanh số ký gửi | `/marketplace/my-hub/sales` | Thiết bị đã bán | Workspace | Chưa |
| SCR-U20 | Đơn mua của tôi | `/marketplace/my-hub/purchases` | Thiết bị tôi đã mua | Workspace | Chưa |
| SCR-U21 | Đợt chi trả | `/marketplace/my-hub/payouts` | Các đợt chi trả tiền ký gửi | Workspace | Chưa |

## 4. Chuyên gia (Expert)

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-E01 | Không gian chuyên gia | `/expert` | Tổng quan hoạt động của chuyên gia | Workspace | Chưa |
| SCR-E02 | Thư viện bài viết | `/expert-articles` | Viết bài theo chuyên mục (Hướng dẫn, Đánh giá film/camera/lens), đề xuất vào kho kiến thức | Workspace | Chưa |
| SCR-E03 | Sự kiện của chuyên gia | `/expert-events` | Tạo và quản lý workshop, photowalk | Workspace | Chưa |

## 5. Chủ Film Lab (Lab owner)

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-L01 | Bảng điều khiển Film Lab | `/lab-owner` | Tổng quan đơn, doanh thu, việc cần làm | Workspace | Chưa |
| SCR-L02 | Hàng đợi đơn | `/lab-owner/orders` | Danh sách đơn cần xử lý | Workspace | Chưa |
| SCR-L03 | Chi tiết đơn (lab) | `/lab-owner/orders/[orderId]` | Cập nhật trạng thái từng chặng | Workspace | Chưa |
| SCR-L04 | Tải ảnh scan | `/lab-owner/orders/[orderId]/scan` | Tải ảnh scan lên cho đơn | Workspace | Chưa |
| SCR-L05 | Dịch vụ & bảng giá | `/lab-owner/services` | Quản lý gói tráng/scan và giá | Workspace | Chưa |
| SCR-L06 | Máy và lập lịch | `/lab-owner/machines` | Quản lý máy và lịch xử lý | Workspace | Chưa |
| SCR-L07 | Khách hàng | `/lab-owner/customers` | Danh sách khách của lab | Workspace | Chưa |
| SCR-L08 | Kho hàng ký gửi | `/lab-owner/consignments` | Thiết bị khách gửi bán tại lab | Workspace | Chưa |
| SCR-L09 | Doanh thu | `/lab-owner/revenue` | Báo cáo doanh thu | Workspace | Chưa |
| SCR-L10 | Đối soát & công nợ | `/lab-owner/settlements` | Đối soát với nền tảng | Workspace | Chưa |
| SCR-L11 | Hồ sơ Film Lab | `/lab-owner/profile` | Thông tin, địa chỉ, ảnh bìa, toạ độ của lab | Workspace | Chưa |

## 6. Kiểm duyệt viên (Moderator)

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-M01 | Không gian Mod | `/moderation` | Tổng quan việc cần duyệt | Workspace | Chưa |
| SCR-M02 | Hàng đợi báo cáo nội dung | `/moderation/reports` | Xử lý nội dung bị báo cáo | Workspace | Chưa |
| SCR-M03 | Theo dõi cộng đồng | `/moderation/community` | Giám sát bài viết cộng đồng | Workspace | Chưa |
| SCR-M04 | Duyệt đề xuất kiến thức | `/moderation/knowledge-base` | Duyệt bài Expert đề xuất vào kho kiến thức | Workspace | Chưa |
| SCR-M05 | Tài khoản Mod | `/moderation/account` | Thông tin tài khoản kiểm duyệt viên | Workspace | Chưa |

## 7. Quản trị viên (Admin)

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-X01 | Tổng quan FilmLink | `/admin` | Số liệu nền tảng, lối tắt duyệt hồ sơ | Workspace | Chưa |
| SCR-X02 | Người dùng & vai trò | `/admin/users` | Quản lý tài khoản, tạo tài khoản | Workspace | Chưa |
| SCR-X03 | Duyệt hồ sơ Film Lab | `/admin/labs` | Duyệt đơn đăng ký mở lab | Workspace | Chưa |
| SCR-X04 | Duyệt hồ sơ chuyên gia | `/admin/experts` | Xác minh hoặc từ chối Expert | Workspace | Chưa |
| SCR-X05 | Hàng đợi đơn (admin) | `/admin/orders` | Theo dõi mọi đơn trên nền tảng | Workspace | Chưa |
| SCR-X06 | Thanh toán & công nợ | `/admin/payments` | Đối soát giao dịch, payout | Workspace | Chưa |
| SCR-X07 | Gói đăng ký | `/admin/subscriptions` | Quản lý gói đăng ký của lab | Workspace | Chưa |
| SCR-X08 | Khiếu nại | `/admin/complaints` | Xử lý khiếu nại khi đặt và xử lý dịch vụ | Workspace | Chưa |
| SCR-X09 | Kiểm duyệt nội dung | `/admin/moderation` | Ẩn hoặc bỏ qua nội dung bị báo cáo | Workspace | Chưa |
| SCR-X10 | Knowledge Base | `/admin/knowledge-base` | Biên tập, duyệt bài hướng dẫn; đánh lại chỉ mục | Workspace | Chưa |
| SCR-X11 | Dữ liệu danh mục | `/admin/catalog` | Master data (loại phim, quy trình…) | Workspace | Chưa |
| SCR-X12 | Cấu hình hệ thống | `/admin/settings` | Tham số hệ thống | Workspace | Chưa |
| SCR-X13 | Nhật ký hoạt động | `/admin/audit-logs` | Lịch sử thao tác quản trị | Workspace | Chưa |

## 8. Màn hình hệ thống

| Mã | Màn hình | Route | Mục đích | Giao diện | Đặc tả |
|---|---|---|---|---|---|
| SCR-S01 | Kết quả thanh toán VNPay | `/payments/vnpay-return` | Xác nhận kết quả thanh toán khi VNPay chuyển về | Workspace | Chưa |
| SCR-S02 | Lỗi trang | `error.tsx` (mọi route) | Báo lỗi bằng tiếng Việt, có nút thử lại | Workspace | Chưa |
| SCR-S03 | Lỗi toàn ứng dụng | `global-error.tsx` | Dự phòng khi cả layout gặp lỗi | Workspace | Chưa |

## Việc cần làm với danh sách này

- Bổ sung đặc tả cho các màn hình đánh dấu *Chưa*, ưu tiên luồng chính: SCR-U02 → U03 → U04 → U06 (đặt tráng đến nhận ảnh) và SCR-L02 → L03 → L04 (lab xử lý đơn).
- Xác nhận với nhóm phân quyền thực tế từng route (route group `(user)`, `(lab-owner)`… mới cho biết nhóm giao diện, không đảm bảo đã chặn quyền).
- Khi thêm hoặc xoá `page.tsx`, cập nhật bảng tương ứng.
