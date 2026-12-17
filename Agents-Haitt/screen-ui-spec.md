# Đặc tả giao diện màn hình FilmLink Web

Cập nhật: 17/12/2026

Tài liệu đặc tả chi tiết giao diện từng màn hình: bố cục, thành phần, dữ liệu, trạng thái, tương tác và tiêu chí nghiệm thu. Mã màn hình lấy từ [screen-list.md](screen-list.md); token và thành phần dùng chung xem [design.md](design.md).

Hiện đã đặc tả: khung ứng dụng chung, Trang chủ, Cộng đồng, khung xác thực. Các màn hình còn lại dùng **mẫu đặc tả** ở cuối tài liệu khi bổ sung.

---

## 0. Khung ứng dụng chung (Workspace shell)

**File:** `src/components/shared/layout/workspace-shell.tsx`

| Mục | Đặc tả |
|---|---|
| Chế độ | `guest`, `user`, `expert`, `lab-owner`, `admin`. Logo dẫn về `/`, `/dashboard`, `/lab-owner` hoặc `/admin` theo chế độ |
| Thanh bên (desktop) | Logo FilmLink, nút thu gọn; mục: Trang chủ, Đặt dịch vụ, Đơn hàng, Cộng đồng, Trợ lý AI, Tài khoản (thêm Kho ảnh số, Chợ ký gửi, Không gian chuyên gia tuỳ vai trò). Mục đang mở tô xanh. Dưới cùng: thẻ gợi ý "Góc nhỏ cho người mê phim" (đóng được) và thẻ tài khoản |
| Thanh trên | Tên mục hiện tại. Khách: "Đăng nhập" và "Tạo tài khoản". Đã đăng nhập: thông báo và tài khoản |
| Điện thoại | Thanh bên ẩn, mở bằng nút menu; thanh trên có logo, Đăng nhập, Đăng ký và nút đổi giao diện |
| Đổi giao diện | Nút sáng/tối ở góc phải trên, lưu lựa chọn với khoá `filmlink-theme` |

---

## SCR-G01 · Trang chủ

**Route:** `/` (mục Trang chủ) · **Vai trò:** khách · **Phong cách:** Sổ ảnh phim
**File:** `src/components/guest/dashboard/home-section.tsx`, `vietnam-film-reel.tsx`

### Mục tiêu
Người mới hiểu FilmLink làm gì trong vài giây, thấy lab thật đang hoạt động và bấm được vào Đặt dịch vụ.

### Bố cục (từ trên xuống)

```
┌──────────────────────────────────────────────────────────┐
│ Tráng phim,                                              │
│     trọn kỷ niệm                       [Tìm dịch vụ ↗]   │
│ Đoạn giới thiệu                                          │
│ ┌──────┐ ┌──────┐ ┌──────┐   ← dải phim 7 tấm, cuộn ngang │
│ └──────┘ └──────┘ └──────┘                               │
│ ▸ Nguồn ảnh                          01–03 / 07  (←) (→) │
├──────────── nền dải phim ────────────────────────────────┤
│ N Film Lab đang nhận phim    [lab][lab][lab][lab]        │
├──────────────────────────────────────────────────────────┤
│ [ảnh in]   Giữ trọn từng khung hình                      │
│ Biết cuộn phim đang ở đâu: 3 bước   [thẻ theo dõi]       │
│ Chọn quy trình tráng: [C-41] [B&W] [ECN-2]               │
│ Film Lab giá tốt: ảnh in xếp ngang  (→)                  │
│ FilmLink có gì cho bạn: 3 dịch vụ                        │
│ Câu hỏi khi gửi cuộn đầu tiên: 5 câu, mở/đóng            │
│ Bạn đang vận hành Film Lab? (nền vàng cam)               │
├──────────── chân trang nền dải phim ─────────────────────┤
```

### Thành phần và nội dung

| # | Khối | Nội dung / hành vi |
|---|---|---|
| 1 | Hero | Tiêu đề hai dòng so le bằng Mali (dòng 2 màu cam đỏ). Nút "Tìm dịch vụ tráng phim" → mục Đặt dịch vụ |
| 2 | Dải phim Ký ức Việt Nam | 7 tấm: bìa (hộp phim + Hạ Long), tiêu đề "Ký ức Việt Nam", 4 tấm ảnh (Hội An, áo dài, Mù Cang Chải, Tràng An, làng hương, Huế, phố cổ Hà Nội, cầu Thê Húc, Bản Giốc, đồng muối Ninh Hòa), tấm cuối (Phong Nha + khung trống + nút "Gửi phim đi tráng" → Đặt dịch vụ). Bộ đếm "01–03 / 07"; nút trước/sau, đến cuối thì quay về đầu |
| 3 | Nguồn ảnh | `<details>` liệt kê địa danh, tác giả (liên kết tới Commons), giấy phép |
| 4 | Danh sách lab | Tiêu đề lấy số thật: "{totalElements} Film Lab đang nhận phim". Mỗi lab: tên + tỉnh/thành; bấm → Đặt dịch vụ |
| 5 | Giữ trọn từng khung hình | Ảnh in nghiêng + chú thích tay; nút "Xem dịch vụ" |
| 6 | Biết cuộn phim đang ở đâu | 3 bước đánh số (là trình tự thật). Thẻ theo dõi ghi rõ **"Minh họa"**: Đã gửi phim → Lab đã nhận cuộn → Đang tráng → **Đang scan** → Ảnh sẵn sàng để tải |
| 7 | Chọn quy trình tráng | C-41 (phim màu âm bản), B&W (đen trắng), ECN-2 (phim điện ảnh): mô tả + ví dụ tên phim. Nút "Tìm lab theo quy trình" → Đặt dịch vụ |
| 8 | Film Lab giá tốt | Thẻ ảnh in: ảnh bìa (hoặc ảnh minh hoạ có nhãn "Ảnh minh họa"), tên lab, quận/tỉnh, giá "Từ …₫". Nút → cuộn tiếp |
| 9 | FilmLink có gì cho bạn | Đặt tráng phim, Cộng đồng phim, Trợ lý FilmLink AI (ghi rõ cần đăng nhập) |
| 10 | Hỏi đáp | 5 câu: bắt đầu từ đâu, bao lâu có ảnh, ảnh scan ở đâu, phim hết hạn, có cần tài khoản không |
| 11 | Chủ lab | Nút "Mở Film Lab" → `/open-lab` |
| 12 | Chân trang | "Sẵn sàng tráng cuộn phim tiếp theo?" + "Tạo tài khoản" → `/register`; nhóm liên kết Khám phá, Tham gia |

### Dữ liệu

| Nguồn | Dùng cho |
|---|---|
| `GET /api/public/film-labs?page=0&size=8&sort=price` (React Query, khoá `public-featured-labs`) | Khối 4 và 8. Trường: `id, labName, district, province, coverImageUrl, minPriceVnd, totalElements` |
| `vietnam-film-reel-data.ts` (tĩnh) | Ảnh, alt, địa danh, tác giả, giấy phép của dải phim |
| Hằng trong component (tĩnh) | Bước, quy trình, hỏi đáp, thẻ minh hoạ |

### Trạng thái

| Trạng thái | Hiển thị (khối 4 và 8) |
|---|---|
| Đang tải | "Đang tải danh sách Film Lab…" (`role="status"`) |
| Lỗi | Biểu tượng cảnh báo + thông báo lỗi + nút "Thử lại" (`role="alert"`) |
| Rỗng | "Chưa có Film Lab công khai." |
| Lab không có ảnh bìa | Ảnh minh hoạ xoay vòng 3 ảnh, có nhãn "Ảnh minh họa" |

### Responsive
Xem `design.md` mục 7. Trên điện thoại dải phim tràn mép và hiện 1 tấm, ẩn nút trước/sau (vuốt bằng tay), vẫn giữ bộ đếm.

### Tiêu chí nghiệm thu
- [ ] Mọi dải phim trong carousel cùng chiều cao, cùng vị trí, mỗi tấm hai khung bằng nhau.
- [ ] Desktop không có tấm bị cắt dở ở mép phải.
- [ ] Số lab ở khối 4 khớp `totalElements` từ API; không hiện số khi API lỗi.
- [ ] Mục "Nguồn ảnh" mở được và liệt kê đủ 12 ảnh.
- [ ] Không tràn ngang ở chiều rộng 390px.
- [ ] Bật giảm chuyển động: sao, chấm REC, chặng hiện tại không chuyển động.
- [ ] Dùng được hoàn toàn bằng bàn phím; mọi nút icon có nhãn.

---

## SCR-G03 / SCR-U07 · Cộng đồng

**Route:** `/` (mục Cộng đồng) cho khách, `/community` cho người đã đăng nhập · **Phong cách:** Sổ ảnh phim
**File:** `src/components/shared/community/community-section.tsx`

### Mục tiêu
Người chụp xem bài viết, lọc theo loại phim, thích bài và đăng chia sẻ ngắn; tìm đường sang sự kiện, lab và trợ lý AI.

### Bố cục

```
┌───────────────────────────────────────────┬──────────────┐
│ Cộng đồng                     [vé Workshop & Photowalk]  │
│ Khoe cuộn phim mới tráng…                                │
├───────────────────────────────────────────┼──────────────┤
│ (🔍 Tìm bài viết, thành viên, loại phim)  │ Tìm lab gần  │
│ [Tất cả][Hướng dẫn][Kodak Gold 200]…      │ bạn (bạc hà) │
│ (FL) Hôm nay bạn chụp được gì?   [Đăng]   │              │
│ ┌ thẻ bài viết ───────────────────────┐   │ Hỏi Trợ lý   │
│ │ (avatar) Tên  · Expert · thời gian  │   │ FilmLink AI  │
│ │ Tiêu đề                             │   │              │
│ │ Nội dung                            │   │              │
│ │ ▭▭▭ khung phim: tên phim ▭▭▭        │   │              │
│ │ (♥ 24) (💬 13)                      │   │              │
│ └─────────────────────────────────────┘   │              │
│ Một góc nhỏ cho người mê phim…            │              │
└───────────────────────────────────────────┴──────────────┘
```

### Thành phần

| Khối | Đặc tả |
|---|---|
| Đầu trang | H1 "Cộng đồng" (Mali), mô tả 1 câu. Vé "Workshop & Photowalk" → `/community/events` |
| Tìm kiếm | Ô tròn, tìm trong tên, tiêu đề, nội dung, loại phim (không phân biệt hoa thường, theo `vi-VN`) |
| Chip lọc | "Tất cả" + mỗi giá trị `film` duy nhất trong bài viết. Một chip được chọn một lúc; bấm lại chip đang chọn để bỏ lọc. Kết hợp với ô tìm kiếm. `aria-pressed` |
| Ô đăng bài (đã đăng nhập) | Avatar chữ cái đầu, ô nhập tối đa 500 ký tự, nút "Đăng" tắt khi rỗng. Đăng xong: bài lên đầu danh sách với nhãn "Chia sẻ cộng đồng", bỏ lọc chip |
| Ô đăng bài (khách) | Câu gợi ý + liên kết "Đăng nhập để đăng" → `/login` (điện thoại: "Đăng nhập") |
| Thẻ bài viết | Avatar (màu cố định theo tên), tên, nhãn **Expert** nếu là bài chuyên gia, thời gian; tiêu đề (Mali); nội dung; khung phim minh hoạ ghi tên phim (phim đen trắng: khung mực; còn lại: màu theo tên phim); "36 kiểu" chỉ hiện ở bài thành viên có loại phim |
| Thích | Nút viên thuốc, đếm `likes + 1` khi đã thích; đã thích thì nền hồng, tim đỏ nảy lên. `aria-pressed` |
| Bình luận | Hiện số bình luận (chưa bấm được) |
| Cột phải | "Tìm lab gần bạn" → mục Đặt dịch vụ; "Hỏi Trợ lý FilmLink AI" → mục Trợ lý (chỉ hiện khi có callback) |

### Dữ liệu

| Nguồn | Ghi chú |
|---|---|
| `posts` trong `src/components/shared/model.ts` | Bài mẫu (prototype) |
| `readDemoArticles()` (localStorage) | Bài Expert trạng thái "Công khai"; chuyên mục đổi sang nhãn tiếng Việt: Hướng dẫn, Đánh giá film, Đánh giá camera, Đánh giá lens |
| State cục bộ | Bài vừa đăng, lượt thích (`likedPosts` do component cha giữ) |

> Bài đăng và lượt thích hiện **chưa gửi lên server**, mất khi tải lại trang. Cần API cộng đồng trước khi phát hành.

### Trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Không có kết quả | Khung viền đứt: "Chưa có bài viết phù hợp" + gợi ý đổi từ khoá hoặc chọn Tất cả |
| Tiêu đề Expert | Nhãn Expert xanh bạc hà, nghiêng nhẹ |

### Responsive
- `≤ 1000px`: một cột, cột phải xuống dưới bảng tin (2 thẻ cạnh nhau).
- `≤ 640px`: vé sự kiện rộng toàn hàng, cột phải 1 thẻ mỗi hàng, khung phim tỉ lệ 4:3, chip cuộn ngang.

### Tiêu chí nghiệm thu
- [ ] Chọn chip "Ilford HP5 Plus" chỉ còn bài có loại phim đó; khung phim màu mực.
- [ ] Không còn chữ tiếng Anh trên giao diện (For you, What's new?, TUTORIAL…).
- [ ] Thích/bỏ thích cập nhật số và trạng thái `aria-pressed`.
- [ ] Khách không thấy ô nhập, chỉ thấy liên kết đăng nhập.
- [ ] Không tràn ngang ở 390px.

---

## SCR-A01–A04 · Khung xác thực

**Route:** `/login`, `/register`, `/forgot-password`, `/change-password` · **File:** `src/components/auth-page-shell.tsx`, `auth-slideshow.tsx`

### Bố cục
Hai cột trên desktop: bên trái là form, bên phải là trình chiếu ảnh có tiêu đề và mô tả. Đầu cột form có logo FilmLink (về `/`) và liên kết quay lại.

| Màn hình | Cảnh (`scene`) | Liên kết quay lại | Câu trên trình chiếu |
|---|---|---|---|
| Đăng nhập | `login` | "Quay lại trang chủ" → `/` | Mỗi cuộn phim đều có một hành trình. |
| Đăng ký | `register` | "Quay lại đăng nhập" → `/login` | Gửi cuộn phim đầu tiên chỉ trong vài phút. |
| Quên mật khẩu | `recover` | "Quay lại đăng nhập" → `/login` | Lấy lại quyền truy cập trong vài bước. |
| Đổi mật khẩu bắt buộc | `setup` | "Đăng nhập tài khoản khác" → `/login` | Một bước nữa là bắt đầu nhận phim. |

### Hành vi
- Trình chiếu tự chuyển ảnh theo chu kỳ; dừng tự chuyển khi bật giảm chuyển động.
- Vùng ảnh có `aria-label="Hình minh họa"`.
- Form, lỗi trường nhập và thông báo theo `DESIGN_SYSTEM.md` mục 12 (`FieldError`, `InlineMessage`).

### Cần bổ sung
Đặc tả trường nhập, kiểm tra hợp lệ và thông báo lỗi của từng form (`login-form.tsx`, `register-form.tsx`, `forgot-password-form.tsx`).

---

## Mẫu đặc tả cho màn hình mới

Sao chép khối dưới đây khi đặc tả màn hình còn đánh dấu *Chưa* trong `screen-list.md`.

```markdown
## SCR-XXX · Tên màn hình

**Route:** `/...` · **Vai trò:** ... · **Phong cách:** Workspace / Sổ ảnh phim
**File:** `src/...`

### Mục tiêu
Người dùng làm được gì trên màn hình này (1–2 câu).

### Bố cục
Sơ đồ ASCII hoặc ảnh chụp; ghi rõ khác biệt desktop / điện thoại.

### Thành phần
| Khối | Nội dung / hành vi |

### Dữ liệu
| API / nguồn | Trường dùng | Ghi chú |

### Trạng thái
Đang tải · Rỗng · Lỗi · Không có quyền · Thành công (mỗi trạng thái hiển thị gì, chữ gì).

### Tương tác
Bấm gì → điều gì xảy ra → phản hồi gì (toast, chuyển trang, cập nhật trạng thái).

### Trợ năng
Nhãn cho nút icon, thứ tự focus, thông báo cho screen reader.

### Tiêu chí nghiệm thu
- [ ] ...
```
