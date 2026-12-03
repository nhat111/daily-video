# Định dạng kịch bản tập

Mỗi tập là một file `episodes/<id>.json`. Mã tập: `s001`, `s002`... cho Shorts, `l001`... cho tập dài.

```json
{
  "id": "s001",
  "status": "y-tuong",
  "format": "short",
  "title_working": "Pip muốn làm bánh",
  "logline": "Pip muốn tự đập mình vào bát để làm bánh tặng Chảo.",
  "co_che_hai": ["dao-nguoc", "leo-thang"],
  "hook_frame": "Pip đứng trên mép bát, nhìn xuống, tay... thân run.",
  "duration_s": 15,
  "loop": true,
  "cast": ["pip", "chao"],
  "bg": "bep-ngay",
  "beats": [
    {
      "t": 0.0, "dur": 1.5,
      "who": "pip", "action": "run", "expr": "lo-lang",
      "pos": [540, 1150], "to": null,
      "props": ["bat"], "fx": [], "sfx": ["run-loop"], "camera": "tinh",
      "note": "mô tả ngắn cho người duyệt"
    }
  ],
  "punchline": "…",
  "loop_note": "khung cuối nối vào khung đầu thế nào",
  "review": { "bien_tap_hai": null, "kiem_tra_hinh": null, "nguoi_dung": null }
}
```

- `t`, `dur` tính bằng giây. `pos`/`to` là tọa độ trong khung 1080x1920 (tập dài: 1920x1080).
- `action`, `expr`, `props`, `fx`, `sfx` phải là tên có trong thư viện Remotion (`remotion/lib/`). Cần tên mới thì ghi vào `note` để phòng hoạt họa/âm thanh làm thêm.
- `co_che_hai` chọn từ: `bat-ngo`, `phong-dai`, `danh-lua-ky-vong`, `phan-ung`, `the-chat`, `leo-thang`, `bien-hinh`, `dao-nguoc`, `hau-qua`, `trom-trem`, `im-lang`.

## Trạng thái

`y-tuong` → `da-duyet-y-tuong` (người dùng) → `kich-ban` → `da-duyet-kich-ban` → `dang-dung` → `cho-duyet-hinh` → `xong` → `da-dang`.
