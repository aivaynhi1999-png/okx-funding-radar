# KPI & ngưỡng dừng — OKX Perp Funding & Crowding Radar

*Mốc tính từ ngày deploy công khai (D0 = 13/12/2026). D14 = 27/12/2026, D30 = 12/01/2027. Đây là MỤC TIÊU để đo, không phải dự báo. Tại thời điểm viết CHƯA có số liệu traffic nào.*

## Đo bằng gì (đều miễn phí)
- **GitHub Pages không có analytics sẵn.** Lượt xem trang chỉ đo được khi Li tạo token Cloudflare Web Analytics miễn phí và điền vào `config/site.json → cfBeaconToken` (để trống = không nạp script nào).
- Lập chỉ mục & truy vấn: Google Search Console (Li xác minh URL prefix `https://aivaynhi1999-png.github.io/okx-funding-radar/` và nộp `sitemap.xml` — bước người thật).
- Click affiliate: chỉ có khi Li duyệt link giới thiệu và điền `okxRefUrl`; hiện nút bị ẩn hoàn toàn nên **click CTA = 0 theo thiết kế**. Số click/đăng ký lấy từ bảng điều khiển affiliate của OKX (Li kiểm chứng bảng này có số liệu).
- Sao/fork/clone repo: GitHub Insights (chỉ là tín hiệu phụ, không phải lượt xem site).

## KPI ngày 14 (D14)
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Đo được traffic (token Cloudflare hoặc Search Console) | Có trước D3 | Chưa có sau D7 ⇒ nhắc Li đúng 1 lần, sau đó đóng băng phân phối |
| Trang chủ được Google lập chỉ mục | Có (`site:aivaynhi1999-png.github.io/okx-funding-radar` ra kết quả) | Chưa lập chỉ mục sau D14 ⇒ kiểm tra Search Console (canonical/robots), nộp lại sitemap |
| Lượt xem tích lũy | ≥ 300 | < 100 ⇒ đóng băng phát triển tính năng, chỉ giữ chạy (chi phí 0) |
| Lượt xuất CSV / lượt dùng máy tính | ≥ 5 lượt xuất CSV | 0 với ≥ 300 lượt xem ⇒ đơn giản hóa giao diện/đổi vị trí nút |
| Nguồn ngoài X (tìm kiếm, cộng đồng, link chéo từ Pi Pioneer Toolkit) | ≥ 30% | < 10% ⇒ coi như chưa có phân phối thật, dồn sức sang kênh khác |
| Click CTA OKX (chỉ khi Li đã duyệt link) | ≥ 30 | 0 click với ≥ 300 lượt xem ⇒ đổi vị trí/nội dung CTA 1 lần |

## KPI ngày 30 (D30)
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Lượt xem tích lũy | ≥ 1.000 | < 300 ⇒ **DỪNG** mở rộng; lưu trữ dự án (site tĩnh 0 USD) và chuyển sang sản phẩm khác |
| Từ khóa có hiển thị trong Search Console | ≥ 10 từ khóa, ≥ 1 từ khóa vị trí ≤ 20 | 0 hiển thị ⇒ thêm trang nội dung theo từ khóa có nhu cầu hoặc dừng |
| Click CTA OKX (nếu đã bật) | ≥ 50 | < 10 ⇒ gỡ CTA, thử gói Pro (CSV lịch sử funding) |
| Doanh thu thật (USDT/USDC về OKX hoặc 1 đơn Pro) | ≥ 1 giao dịch đầu tiên | = 0 và lượt xem < 300 ⇒ dừng; = 0 nhưng lượt xem ≥ 1.000 ⇒ bật thử gói Pro 5–9 USD |

**Quy tắc ghi doanh thu:** chỉ tính khi tiền đã về tài khoản. Hoa hồng affiliate ở 1.000 lượt xem/tháng kỳ vọng chỉ cỡ vài USD — dự án là *tài sản lưu lượng*, không phải nguồn tiền nhanh.

## Điều kiện dừng khẩn (bất kỳ lúc nào)
- OKX đổi/chặn CORS hoặc API khiến dữ liệu live lỗi và bản snapshot cũ hơn 48 giờ ⇒ ẩn bảng số hoặc gỡ trang (workflow hằng ngày tự làm mới snapshot; nếu fetch của runner bị chặn thì snapshot giữ nguyên và có nhãn STALE sau 24 giờ).
- OKX hoặc cơ quan quản lý yêu cầu gỡ quảng bá/nhãn hiệu ⇒ gỡ ngay.
- Phát hiện số liệu sai (test lệch) ⇒ gỡ phần bị ảnh hưởng tới khi sửa.
- Chưa bật affiliate cho tới khi Li xác nhận link, điều kiện chương trình và vùng được phép quảng bá.
