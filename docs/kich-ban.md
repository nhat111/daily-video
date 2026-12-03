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
  "captions": [
    { "t": 0.0, "dur": 4.0, "text": "When something feels good but you know it's a bad idea" },
    { "t": 9.5, "dur": 2.5, "text": "...and you do it again anyway" }
  ],
  "punchline": "…",
  "loop_note": "khung cuối nối vào khung đầu thế nào",
  "review": { "bien_tap_hai": null, "kiem_tra_hinh": null, "nguoi_dung": null }
}
```

- `captions`: chữ meme tiếng Anh (1–2 câu cả tập, ≤ 60 ký tự/câu). Giọng nhân vật ghi trong `sfx` với tiền tố `voice-` (ví dụ `voice-pip-hehe`).
- `t`, `dur` tính bằng giây. `pos`/`to` là tọa độ trong khung 1080x1920 (tập dài: 1920x1080).
- `action`, `expr`, `props`, `fx`, `sfx` phải là tên có trong thư viện Remotion (`remotion/lib/`). Cần tên mới thì ghi vào `note` để phòng hoạt họa/âm thanh làm thêm.
- `co_che_hai` chọn từ: `bat-ngo`, `phong-dai`, `danh-lua-ky-vong`, `phan-ung`, `the-chat`, `leo-thang`, `bien-hinh`, `dao-nguoc`, `hau-qua`, `trom-trem`, `im-lang`.

## Trạng thái

`y-tuong` → `da-duyet-y-tuong` (người dùng) → `kich-ban` → `da-duyet-kich-ban` → `dang-dung` → `cho-duyet-hinh` → `xong` → `da-dang`.

## Thư viện Remotion hiện có (`remotion/lib/`)

Tên dùng trong beat phải có trong danh sách này; cần tên mới thì ghi vào `note` để phòng hoạt họa làm thêm.

- **Nhân vật** (`characters/`): `pip`.
- **action** (`actions.ts`):
  - `lay-da-go`: ngả lấy đà rồi gõ gáy vào mép bát. params: `goc_tu`, `goc_den`, `stretch`, `giu_dinh_s`, `cham` (`null`|`keng`|`cac`|`khe`), `t_cham`, `squash`, `rung_thach`, `ma_hong`, `lim_dim`, `bat_ra_tu_t`, `goc_cuoi`. Chạm giữa beat thì `to` là chỗ chạm, chạm ngay đầu beat thì `pos` là chỗ chạm.
  - `dao-mat`: đứng yên, đảo mắt. params: `keyframes` [[t, `mo-mat`|`nhin-bang-duoi-trai`|`nhin-bat-phai`|`nhin-khan-gia`|`nhin-tran`|`nhin-trai`|`nhin-phai`]], `chuyen_expr_tu` + `nac` (nụ cười tắt theo nấc), `kem_lay_da` {`goc_den`, `tu_t`, `nhich_nac`}, `khe_ho_px`, `run_khe`.
  - `lan-dan-bang`: hoảng, lăn lộn ngược đè gáy lên băng, bung dậy. params: `hoang_s`, `t_de_bang`, `squash_de`, `t_bung`, `expr_khi_lan`, `bang_x`.
  - `nhun-nhay`: nhún nảy. params: `so_buoc`, `huong`.
  - Chung: `walk`, `run`, `jump` (`cao`), `fall`, `bounce` (`so_lan`), `shake`, `spin` (`vong`), `freeze`, `look`, `tiptoe`.
- **expr** (Pip): `binh-thuong`, `to-mo`, `hon-ho`, `hoang`, `gia-vo-khong-sao`, `chet-lang`, `suong-nham-mat`, `mim`.
- **props** (`props/`): `bat-inox`, `bang-ca-nhan`, `vet-nut`. Đạo cụ xuất hiện ở bất kỳ beat nào thì có mặt suốt tập (không biến mất giữa chừng).
- **fx** (`fx.tsx`): `song-keng`, `rung-thach`, `bat-rung`, `bui-nang`, `lap-lanh-bat`, `dung-hinh` (thế giới đứng hình), `giot-mo-hoi`, `rung-camera`, `zoom-punch`, `duong-toc-do`, `hoi-nong`, `sao-xoay`, `khoi`. Tham số riêng của fx ghi trong `params["<tên-fx>"]`, ví dụ `"song-keng": {"so_vong": 2, "do_day": "vua"}`, `"bat-rung": {"bien_do": 1, "nay_px": 0}`; không ghi thì suy từ `rung_thach`.
- **camera** (toạ độ thế giới 1080x1920; `pos`/`to` vẫn viết theo toạ độ này):
  - `tinh`, `rung-nhe` (rung sau `t_cham`), `cat-rong`: khung mặc định, zoom 1.45, tâm (575,1090), thấy x 203–947, y 428–1752. Vùng an toàn dọc (220 trên, 250 dưới màn hình) tương ứng thế giới y ~580–1580.
  - `cat-can-<z>x`: cắt cận, tâm `params.camera_tam` (mặc định [480,1080]). Ví dụ `cat-can-2.3x` thấy x 245–715, y 663–1497.
  - Bản ngang 1920x1080: khung rộng tỉ lệ 1.0 tâm (660,868) để thấy cửa sổ; khung cận giữ tỉ lệ cận/rộng như bản dọc.
- **bg** (`backgrounds/`): `bep-ngay`.
- **sfx**: phòng âm thanh đặt chính xác theo frame trong `public/sfx/cues-<id>.json` (ưu tiên). Không có cue thì Episode tự suy từ trường `sfx` của beat: `t_<tên>` trong params nếu có, không thì theo `t_cham`/`t_de_bang`/`t_bung`/keyframes, mặc định là đầu beat. `cat-am-nen`, `im-lang` là lệnh cắt nền; `"sfx": []` = im lặng.
