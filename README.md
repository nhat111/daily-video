# Bếp Nhà Lộn Xộn (tên tạm)

Kênh hoạt hình 2D không lời: đồ vật trong bếp có tính cách riêng. Hình vẽ bằng code (Remotion), âm thanh tự tổng hợp. Shorts 10–20 giây mỗi ngày + tập dài 3–6 phút mỗi tuần.

## Studio (Claude Code)

Mở thư mục này bằng Claude Code. Phiên chính là Giám đốc sản xuất, điều phối 7 phòng trong `.claude/agents/`:

| Phòng | Việc |
|---|---|
| `bien-kich` | Ý tưởng, kịch bản beat |
| `bien-tap-hai` | Phản biện kịch bản (chỉ đọc) |
| `hoat-hoa` | Code Remotion: nhân vật, hành động, dựng tập |
| `am-thanh` | SFX, nhạc nền tổng hợp |
| `kiem-tra-hinh` | Soát ảnh tĩnh/mp4 |
| `phat-hanh` | Tiêu đề, mô tả, hashtag, rà chính sách |
| `phan-tich` | Đọc số liệu, đề xuất đợt sau |

## Lệnh

```powershell
claude            # mở Claude Code trong thư mục repo
/tap-moi          # làm 1 tập: ý tưởng -> kịch bản -> dựng -> kiểm tra -> mp4 -> bài đăng
/dot-10           # kế hoạch 10 tập + thử nghiệm
/bao-cao          # phân tích số liệu đã đăng
```

Có thể gọi riêng một phòng: "nhờ bien-tap-hai xem lại episodes/s003.json".

## Tài liệu

- `docs/bible.md`: nhân vật, luật thế giới, phong cách (bản nháp, cần duyệt).
- `docs/kich-ban.md`: định dạng kịch bản tập.
- `docs/chinh-sach.md`: điều kiện YPP, tránh "inauthentic content".
- `analytics/log.csv`: nhật ký đăng và số liệu.

Chưa có code Remotion: lần `/tap-moi` đầu tiên, phòng `hoat-hoa` sẽ dựng khung dự án và thư viện nhân vật.
