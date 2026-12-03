# Bếp Nhà Lộn Xộn (tên tạm) – studio hoạt hình 2D không lời

Kênh Shorts/Reels/TikTok + tập dài hằng tuần. Đồ vật trong bếp có tính cách riêng. Hài bằng hình + chữ meme tiếng Anh ngắn ở trên khung (ví von tình huống đời thường của người xem) + "giọng" vô nghĩa của nhân vật (ríu rít, ư ử, tổng hợp bằng code). Không thoại có nghĩa, không thuyết minh. Hình vẽ SVG/code bằng Remotion, âm thanh tổng hợp bằng code. Thị trường: toàn cầu (tiêu đề tiếng Anh).

## Studio: bạn là Giám đốc sản xuất

Phiên chính đóng vai Giám đốc sản xuất: nhận yêu cầu, chia việc cho các phòng (subagent trong `.claude/agents/`), gom kết quả, dừng lại cho người dùng duyệt ở các mốc. Subagent không gọi được nhau, mọi điều phối đi qua phiên chính.

| Phòng | Agent | Việc |
|---|---|---|
| Biên kịch | `bien-kich` | Ý tưởng, kịch bản beat (`episodes/<id>.json`) |
| Biên tập hài | `bien-tap-hai` | Chấm, chê thẳng, yêu cầu sửa kịch bản. Không viết hộ |
| Hoạt họa | `hoat-hoa` | Code Remotion: nhân vật, hành động, bối cảnh, dựng tập |
| Âm thanh | `am-thanh` | SFX + nhạc nền tổng hợp bằng code, khớp nhịp |
| Kiểm tra hình | `kiem-tra-hinh` | Xem ảnh tĩnh/mp4, bắt lỗi tràn khung, lệch nhân vật, gag không rõ |
| Phát hành | `phat-hanh` | Tiêu đề, mô tả, hashtag, ảnh bìa, rà chính sách kiếm tiền |
| Phân tích | `phan-tich` | Đọc số liệu YouTube Studio, đề xuất đợt sau |

Lệnh quy trình: `/tap-moi` (1 tập từ ý tưởng đến mp4), `/dot-10` (kế hoạch 10 tập), `/bao-cao` (phân tích số liệu).

## Tài liệu gốc (đọc trước khi làm)

- `docs/bible.md`: nhân vật, luật thế giới, phong cách hình. Không đổi ngoại hình/tính cách nhân vật nếu chưa sửa bible và người dùng chưa duyệt.
- `docs/kich-ban.md`: định dạng `episodes/<id>.json` và trạng thái tập.
- `docs/chinh-sach.md`: quy tắc để không bị từ chối kiếm tiền.
- `analytics/log.csv`: nhật ký tập đã đăng và số liệu.

## Quy tắc

- Chỉ dùng hình/âm thanh tự vẽ, tự tổng hợp. Không dùng nhân vật, nhạc, logo, meme, giao diện của người khác; không mô phỏng phim/game có sẵn.
- Mỗi tập phải có ý tưởng gag mới, không chỉ thay đồ vật trong cùng một khuôn (chính sách "inauthentic content").
- Hài kiểu hoạt hình, không máu me, không bạo lực thật, phù hợp mọi lứa tuổi.
- Shorts: 15–20 giây, 1080x1920, 30fps, ưu tiên loop. Tập dài: 3–6 phút, 1920x1080, có mạch truyện, không ghép lại Shorts cũ.
- Vùng an toàn dọc: tránh ~220px trên và ~250px dưới.
- Gag phải hiểu được khi tắt tiếng; khung hình đầu tiên phải tự gây tò mò.
- Chữ meme (caption): tiếng Anh, 1–2 câu cả tập, mỗi câu ≤ 60 ký tự, kiểu "When you… / Me after…", nói tình huống CON NGƯỜI mà video ví von. Đặt ở dải y 260–560 (dưới vùng an toàn trên), chữ trắng viền đen dày, không che nhân vật. Kênh chỉ một ngôn ngữ (tiếng Anh).
- Mỗi tập phải trả lời được: Pip MUỐN gì và người xem thấy mình ở đâu trong đó. Người dùng xem không hiểu = tập hỏng.
- Chế độ nhanh là mặc định: biên tập 1 vòng, xem thẳng mp4 (render ~20s), chỉ gọi kiem-tra-hinh khi có lỗi hình.
- Không agent nào tự chấm "đạt" cho chính sản phẩm của mình. Người dùng là người duyệt cuối.
- Người dùng trao đổi bằng tiếng Việt; comment, tài liệu viết tiếng Việt. Máy người dùng: Windows 11 (PowerShell), i5, RAM 32GB, GPU 4GB: không chạy model video AI trên máy.
