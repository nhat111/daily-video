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

## Lệnh dựng hình (PowerShell)

Cần Node 18+ và ffmpeg (để ghép ảnh tổng). Lần đầu chạy `npm install`.

```powershell
npm install                          # cài Remotion (một lần)
npx tsc --noEmit -p .                # kiểm tra kiểu TypeScript sau khi sửa code
node stills.mjs s001                 # ảnh tĩnh các khoảnh khắc chính -> stills\s001\ và stills\s001-tong.png
node stills.mjs s001 --t 5.5,6.0     # thêm thời điểm (giây)
node stills.mjs s001 --ngang         # bản ngang 1920x1080 -> stills\s001-ngang\
node render.mjs s001                 # render mp4 dọc -> out\s001.mp4 (chậm, chỉ khi cần)
node render.mjs s001 --ngang         # mp4 ngang -> out\s001-ngang.mp4
npx remotion studio remotion/index.ts  # xem trực tiếp trong trình duyệt
```

Máy yếu hoặc render chậm: đặt biến môi trường trước khi chạy, ví dụ `$env:CONCURRENCY=1; $env:SCALE=0.5; node render.mjs s001`. Xem nhanh 3 giây đầu: `$env:PREVIEW=1`. Nếu Remotion không tự tải được Chrome: `$env:BROWSER="C:\Program Files\Google\Chrome\Application\chrome.exe"`. Bỏ một biến: `Remove-Item Env:PREVIEW`.

Âm thanh: `stills.mjs`/`render.mjs` đọc `public/sfx/*.wav`, `public/sfx/cues-<id>.json` và `public/sfx/volumes.json` (phòng âm thanh tạo bằng `python make_sfx.py`).

Mã nguồn hình: `remotion/Episode.tsx` (dựng tập từ `episodes/<id>.json`), `remotion/lib/` (nhân vật, hành động, đạo cụ, bối cảnh, hiệu ứng, âm thanh).

## Dashboard đăng video (local)

```powershell
python dashboard.py            # mở http://localhost:8000, chỉ lắng nghe 127.0.0.1
```

Hiện các tập chưa đăng trong `episodes/` (tập `xong` lên trước): xem `out/<id>.mp4`, bấm vào từng dòng của `posts/<id>.md` để copy (tiêu đề, mô tả, hashtag, comment ghim), tải mp4, "Tạo video" (gọi `node render.mjs`), và "Đã đăng" để ghi `ngay_dang` + nền tảng vào `analytics/log.csv` và đổi status tập thành `da-dang`. Chỉ dùng thư viện chuẩn của Python.
