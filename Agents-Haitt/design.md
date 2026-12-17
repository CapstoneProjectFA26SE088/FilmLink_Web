# Thiết kế giao diện FilmLink Web

Cập nhật: 17/12/2026

Tài liệu mô tả ngôn ngữ thiết kế của FilmLink Web: hai phong cách đang dùng, token màu và chữ, các thành phần đặc trưng, quy tắc trợ năng và nguồn tài nguyên. Danh sách màn hình ở [screen-list.md](screen-list.md), đặc tả từng màn hình ở [screen-ui-spec.md](screen-ui-spec.md).

## 1. Hai phong cách trong cùng sản phẩm

FilmLink hiện có hai phong cách, mỗi phong cách cho một loại màn hình:

| Phong cách | Dùng cho | Tinh thần | Nguồn chuẩn |
|---|---|---|---|
| **Sổ ảnh phim** | Trang chủ, Cộng đồng (các trang giới thiệu và giao lưu) | Ấm, trẻ, tự tay làm: giấy, dải phim, ảnh in dán băng keo, chữ viết tay | Tài liệu này, mục 2–5 |
| **Workspace** | Các màn hình làm việc: đặt dịch vụ, đơn hàng, quản trị lab, kiểm duyệt, admin | Gọn, trung tính, dễ quét thông tin; màu xanh cho hành động chính | [`DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) |

Lý do tách: trang giới thiệu và cộng đồng cần cá tính để người mới nhớ tới FilmLink, còn màn hình nghiệp vụ cần ổn định và dày thông tin. Cả hai dùng chung thanh bên (sidebar), thanh trên cùng và quy tắc trợ năng.

> **Cần nhóm quyết định:** có đưa một phần ngôn ngữ Sổ ảnh phim (font Mali cho tiêu đề, màu vàng cam) vào màn hình Workspace của người chụp hay không. Hiện người dùng đi từ Trang chủ sang Đặt dịch vụ sẽ thấy đổi phong cách khá rõ.

## 2. Sổ ảnh phim: nguyên tắc

1. **Lấy chất liệu từ chính đồ vật của nghề phim**: dải phim có lỗ, hộp phim, ảnh in viền trắng, băng keo, chữ ghi tay trên nhãn. Không dùng trang trí chung chung (gradient, ngôi sao lấp lánh vô nghĩa).
2. **Chỉ một điểm nhấn táo bạo mỗi trang.** Trang chủ: dải phim ảnh Việt Nam. Cộng đồng: thẻ bài viết kiểu sticker. Phần còn lại giữ yên.
3. **Chữ tay cho giọng nói, chữ thường cho nội dung dài.** Tiêu đề, nút, nhãn dùng Mali; đoạn văn dùng Plus Jakarta Sans để dễ đọc ở cỡ nhỏ.
4. **Thông tin thật, không số liệu bịa.** Con số chỉ hiện khi lấy từ hệ thống (ví dụ số Film Lab). Thẻ minh hoạ phải ghi rõ "Minh họa".
5. **Viết câu bình thường (sentence case).** Không viết hoa toàn bộ nhãn, trừ chữ viết tay mô phỏng ghi chú máy ảnh trong dải phim.

## 3. Token

### 3.1 Màu

| Tên | Mã | Dùng cho |
|---|---|---|
| Giấy | `#fdf7ec` | Nền trang chủ |
| Giấy thẻ | `#fffdf8` / `#fbf8f2` | Nền thẻ, tấm trong dải phim |
| Giấy kraft | `#f5ead6` | Nền dải xen kẽ |
| Mực | `#2f2c28` | Chữ chính, viền đậm, bóng đổ cứng |
| Mực nhạt | `#5f5446` | Chữ phụ trên nền giấy |
| Dải phim | `#34322f` / `#3a3936` | Dải phim, nền danh sách lab, chân trang |
| Vàng cam (marigold) | `#f3a11b` | Màu nhấn chính, chip đang chọn, nút phụ |
| Cam đỏ (persimmon) | `#d93d14` | Nút hành động chính (chữ trắng, đạt AA) |
| Vàng nhạt | `#ffd25a` | Nhãn giá, nút trên nền tối |
| Hồng | `#ffb3c7` | Cộng đồng: vé sự kiện, nút đã thích |
| Xanh bạc hà | `#9ee0c6` | Cộng đồng: thẻ gợi ý lab, nhãn Expert |
| Xanh trời | `#a9cbf5` | Cộng đồng: avatar, biểu tượng trợ lý |

Chế độ tối: nền chuyển sang `#1d1b18` (giấy) và `#25221e` (kraft), chữ `#f1ebe0`, cam đỏ sáng lên `#ff7a52`. Thẻ giấy trong dải phim và thẻ bài viết giữ màu sáng như một vật thể thật đặt trên nền tối.

Hồng, bạc hà và xanh trời chỉ dùng ở trang Cộng đồng, để trang này trẻ hơn trang chủ mà vẫn cùng họ.

### 3.2 Chữ

| Font | Độ đậm | Vai trò | File |
|---|---|---|---|
| **Mali** | 500, 600, 700 | Font đại diện: tiêu đề, nút, tên lab, tên phim, con số | `src/app/fonts/mali-*.woff2` |
| **Patrick Hand** | 400 | Ghi chú viết tay nhỏ: thông số trên dải phim, chú thích ảnh in | `src/app/fonts/patrick-hand-*.woff2` |
| **Plus Jakarta Sans** | 200–800 | Đoạn văn, mô tả, nội dung dài | `src/app/fonts/plus-jakarta-*.woff2` |

Cả ba đều có bộ ký tự tiếng Việt và được tự host (khai báo trong `src/app/fonts/handwritten.css` và `plus-jakarta.css`).

Thang chữ trên trang chủ (desktop):

| Vai trò | Cỡ | Font |
|---|---|---|
| Tiêu đề hero | `clamp(2.6rem, 7vw, 5.6rem)`, line-height 1.08 | Mali 700 |
| Tiêu đề phần | `clamp(1.7rem, 2.8vw, 2.4rem)` | Mali 700 |
| Tiêu đề thẻ | `1.1–1.25rem` | Mali 600–700 |
| Đoạn văn | `0.92–1rem`, line-height 1.6–1.7 | Plus Jakarta |
| Ghi chú tay | `1–1.05rem` | Patrick Hand |

Không viết hoa toàn bộ tiêu đề bằng Mali: dấu tiếng Việt (ỷ, ệ) bị chồng chéo khi viết hoa.

### 3.3 Hình khối

| Thành phần | Giá trị |
|---|---|
| Viền đậm | `2px solid` màu mực |
| Bóng đổ cứng (nút, thẻ nổi) | `0.2–0.4rem` lệch phải-dưới, màu mực, không làm mờ |
| Bo góc thẻ | `1–1.25rem`; tấm trong dải phim `1rem`; hộp quy trình `0.6rem` |
| Nút | dạng viên thuốc (`999px`) |
| Độ nghiêng | ảnh in `±1–2°`, vé sự kiện `-1.5°`; không nghiêng nội dung cần đọc dài |

## 4. Thành phần đặc trưng

| Thành phần | Mô tả | File |
|---|---|---|
| **Dải phim Ký ức Việt Nam** | Carousel 7 tấm giấy, dải phim vẽ tay chạy xuyên qua, mỗi tấm hai khung ảnh cùng kích thước và cùng độ cao. Tấm đầu có hộp phim FILMLINK 200 đè lên đầu dải; tấm cuối kết thúc bằng khung trống và nút "Gửi phim đi tráng". Desktop hiện vừa 3 tấm, tablet 2, điện thoại 1 tấm và lộ mép tấm sau | `src/components/guest/dashboard/vietnam-film-reel.tsx` |
| **Dải nền phim** | Nền than có hàng lỗ phim ở mép trên và dưới; dùng cho danh sách lab và chân trang | `home-section.module.css` (`.filmBand`) |
| **Ảnh in** | Viền trắng, miếng băng keo, nghiêng nhẹ, chú thích viết tay | `.print` |
| **Thẻ theo dõi cuộn phim** | Danh sách chặng có dấu tích; chặng hiện tại tô vàng | `.tracker` |
| **Hộp quy trình** | Thẻ viền mực, phần đầu tô màu theo quy trình (C-41 vàng cam, đen trắng mực, ECN-2 cam đỏ) | `.processes` |
| **Thẻ bài viết cộng đồng** | Thẻ giấy viền mực, khung phim minh hoạ có tên phim; phim đen trắng dùng khung mực | `src/components/shared/community/community-section.tsx` |
| **Vé sự kiện** | Viền đứt, khuyết tròn hai bên, nền hồng | `.ticket` |
| **Chip lọc** | Viên thuốc; đang chọn thì nền vàng cam viền mực, có `aria-pressed` | `.chips` |
| **Nút chính** | Viên thuốc cam đỏ, bóng đổ cứng; nhấn thì bóng thu lại | `.solid`, `.post` |

## 5. Chuyển động

- Chỉ dùng chuyển động có ý nghĩa: sao lấp lánh nhẹ trên dải phim, chấm REC nhấp nháy, chặng hiện tại phát sáng, tim nảy lên khi bấm thích, ảnh phóng nhẹ khi rê chuột vào tấm phim.
- Không thêm hiệu ứng trượt vào cho từng phần khi cuộn trang.
- Mọi chuyển động tắt khi hệ điều hành bật **giảm chuyển động** (`prefers-reduced-motion`).

## 6. Trợ năng

- Tương phản chữ đạt WCAG AA. Nút cam đỏ `#d93d14` với chữ trắng; nút vàng dùng chữ mực.
- Mọi nút chỉ có biểu tượng đều có `aria-label` (ví dụ "Tấm tiếp theo", "Xem thêm Film Lab").
- Ảnh có `alt` tiếng Việt mô tả nội dung; hình trang trí có `aria-hidden`.
- Chip lọc và nút thích dùng `aria-pressed`; thẻ theo dõi đánh dấu chặng hiện tại bằng `aria-current="step"`.
- Vòng focus `2px` dùng token `--ring`, luôn nhìn thấy khi dùng bàn phím.
- Vùng chạm tối thiểu `44px` cho nút trên điện thoại.

## 7. Bố cục và responsive

| Điểm chuyển | Thay đổi chính |
|---|---|
| `> 1100px` | Dải phim 3 tấm; lưới 3–4 cột |
| `≤ 1100px` | Dải phim 2 tấm |
| `≤ 1000px` | Cộng đồng: cột phải xuống dưới bảng tin |
| `≤ 900px` | Trang chủ: các khối ảnh–chữ chuyển 1 cột; quy trình 1 cột; danh sách lab 2 cột |
| `≤ 760px` | Lề trang `1.25rem`; dải phim tràn mép, mỗi lần thấy 1 tấm và lộ mép tấm sau |
| `≤ 640px` | Cộng đồng: rút gọn nút đăng nhập, khung phim tỉ lệ 4:3 |

Nội dung giới hạn chiều rộng `68rem` (trang chủ) và `64rem` (cộng đồng); đoạn văn tối đa khoảng `34–38rem` để mỗi dòng dưới 80 ký tự.

## 8. Tài nguyên và bản quyền

- **Ảnh Việt Nam trên dải phim** (12 ảnh, `public/images/home/vietnam/`): lấy từ Wikimedia Commons, giấy phép CC BY / CC BY-SA / CC0. Bắt buộc ghi tên tác giả: trang chủ có mục "Nguồn ảnh" dưới dải phim; danh sách đầy đủ trong `public/images/home/CREDITS.md`. Không gỡ mục "Nguồn ảnh" khi còn dùng các ảnh này.
- **Ảnh khác trên trang chủ** (`public/images/home/`): Unsplash License.
- **Font Mali, Patrick Hand, Plus Jakarta Sans**: SIL Open Font License 1.1.
- **Hộp phim** trên dải phim là hình vẽ mang nhãn FILMLINK, không dùng thương hiệu hãng phim nào.

## 9. File liên quan

| File | Nội dung |
|---|---|
| `src/components/guest/dashboard/home-section.tsx` + `.module.css` | Trang chủ |
| `src/components/guest/dashboard/vietnam-film-reel*.{tsx,ts,css}` | Dải phim và dữ liệu ảnh |
| `src/components/shared/community/community-section.tsx` + `.module.css` | Trang Cộng đồng |
| `src/app/fonts/handwritten.css` | Khai báo font Mali, Patrick Hand |
| `DESIGN_SYSTEM.md` | Phong cách Workspace |
