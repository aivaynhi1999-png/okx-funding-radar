# KPI & ngưỡng dừng — Perp Funding & Carry Cost Calculator (bản thu gọn 14/12/2026)

*Lý do thu gọn: OKX API Agreement mục 9.3(b) và 9.4 cấm dùng dữ liệu thị trường OKX trong sản phẩm thương mại và hiển thị cho bên thứ ba, kể cả endpoint công khai (ghi chú tại `/workspace/digital-products/apify-actors/TERMS_NOTES.md`; đây là cách đọc văn bản, không phải ý kiến pháp lý). Site không còn bảng radar, snapshot hay số liệu thị trường; chỉ còn máy tính chạy trên số khách tự nhập. Quản gia đồng ý 10:08 ICT 14/12/2026: dừng đẩy traffic sang site này.*

D0 mới = 14/12/2026. D14 = 28/12/2026, D30 = 13/01/2027. Mục tiêu để đo, không phải dự báo; chưa có số liệu traffic thật.

## KPI ngày 14
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Trang vẫn được Google lập chỉ mục (4 URL) | Có | Mất chỉ mục ⇒ không làm gì thêm, không đẩy traffic |
| Lượt xem tích lũy (Search Console, chỉ traffic tự nhiên) | ≥ 50 | < 20 ⇒ lưu trữ |
| Click Gumroad từ site (utm_source=funding_radar) | ≥ 1 | 0 ⇒ giữ nguyên, không đầu tư thêm |

## KPI ngày 30
| Chỉ số | Mục tiêu | Ngưỡng dừng/hành động |
|---|---|---|
| Lượt xem tích lũy | ≥ 150 | < 50 ⇒ **DỪNG**, lưu trữ repo (site tĩnh 0 USD) |
| Đơn Gumroad có utm_source=funding_radar | ≥ 1 | 0 ⇒ lưu trữ |

## Điều kiện dừng khẩn (bất kỳ lúc nào)
- OKX hoặc cơ quan quản lý yêu cầu gỡ nhãn hiệu/nội dung ⇒ gỡ ngay.
- Số liệu máy tính sai (test lệch) ⇒ gỡ phần bị ảnh hưởng tới khi sửa.
- Không bật affiliate hay link sàn (build sẽ báo lỗi nếu `okxRefUrl` khác rỗng).
- Không chạy lại bất kỳ bước nào gọi API OKX từ site này.
