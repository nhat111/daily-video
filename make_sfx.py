# -*- coding: utf-8 -*-
"""
make_sfx.py - Tổng hợp toàn bộ SFX của studio bằng code (chỉ numpy + wave chuẩn).

Chạy:   python make_sfx.py
Kết quả: public/sfx/<ten>.wav (48 kHz, mono, 16-bit), public/sfx/volumes.json,
         public/sfx/cues-s001.json (chỗ đặt sfx trong tập s001).

- Seed cố định: chạy lại ra y hệt từng byte.
- Mỗi file được chuẩn hóa đỉnh về PEAK_DBFS. Âm lượng khi trộn lấy theo VOLUME
  (dB cộng thêm lúc trộn, 0 dB = giữ nguyên file).
- Tên file ĐÚNG Y tên trong trường "sfx" của kịch bản. Cuối script tự đối chiếu
  với episodes/*.json và báo tên nào còn thiếu.
- Không dùng scipy: lọc bằng FFT (numpy) cho dễ chạy trên Windows.
"""
import json
import os
import sys
import wave

import numpy as np

SR = 48000
PEAK_DBFS = -1.0
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "public", "sfx")
FPS = 30

# ---------------------------------------------------------------------------
# Mức âm lượng đề xuất khi trộn (dB). Tham chiếu: keng-to = 0 dB (sfx to nhất).
# Âm nền (phong-bep-ngay) đặt thấp hơn mặt bằng sfx ~12 dB tính theo độ to
# cảm nhận (RMS), không theo đỉnh. Sau khi trộn xong cả tập mới chuẩn hóa
# toàn bài về khoảng -14 LUFS.
# "loop": phát lặp; "cue": tên điều khiển, không phải âm (file là khoảng lặng).
# ---------------------------------------------------------------------------
VOLUME = {
    "pop": {"db": -14, "note": "giọt nước / cá trồi"},
    "ding": {"db": -12, "note": "s002 hết giờ"},
    "tick-nhanh": {"db": -12, "note": "s002: kim đồng hồ chạy vù"},
    "nuoc-dang": {"db": -10, "note": "s002: nước dâng"},
    "ngay-bat": {"db": -10, "note": "s002: bát ngáy ban đêm"},
    "voice-bat-hm": {"db": -8, "note": "s002: giọng Bát 'hmm'"},
    "bom-nuoc": {"db": -4, "note": "s002: bát mới rơi bõm"},
    "meme-boom": {"db": -3, "note": "cú đập khi nứt, trùng frame với cắc"},
    "meme-bruh": {"db": -6, "note": "bruh sau khi nứt, trong lúc đứng hình"},
    "meme-rimshot": {"db": -8, "note": "ba-dum-tss chốt punchline"},
    # --- s001 "Keng!" ---
    "phong-bep-ngay":  {"db": -20, "loop": True,  "note": "âm nền bếp ban ngày, loop 10.5s liền mạch; phát với offset = thời gian tập để qua các lần cắt/loop không lệch"},
    "keng-nhe":        {"db": -4,  "note": "keng 1, bát inox, vừa"},
    "keng-to":         {"db": 0,   "note": "keng 2, to nhất tập"},
    "tink":            {"db": -9,  "note": "punchline: nhỏ nhưng phải nghe rõ, âm nền đang tắt"},
    "cac":             {"db": -2,  "note": "cú nứt, khô, rõ"},
    "keo-cang":        {"db": -9,  "note": "lấy đà lần 3, cao su căng"},
    "keo-cang-nho":    {"db": -14, "note": "một nấc nhích, đặt 3 lần"},
    "bang-bat":        {"db": -16, "note": "'póc' rất khẽ khi băng bật khỏi gáy"},
    "bang-dap-dat":    {"db": -13, "note": "băng đáp xuống mặt bếp"},
    "giat-minh":       {"db": -10,  "note": "hoảng khi thấy miếng băng"},
    "lan-loop":        {"db": -12, "loop": True, "note": "lăn trên mặt bếp, loop 0.6s"},
    "dinh-bang":       {"db": -9,  "note": "gáy đè dính băng"},
    "boing-bung":      {"db": -6,  "note": "bung dậy cao su"},
    "huyt-sao-gia-vo": {"db": -12, "note": "huýt sáo lạc điệu, giả vờ"},
    "liec-tick":       {"db": -15, "note": "tick mắt liếc, đặt 3 lần"},
    "cat-am-nen":      {"db": 0, "cue": True, "note": "LỆNH: cắt phụt âm nền (và mọi loop) tại frame này; file chỉ là 1 frame im lặng"},
    # --- thư viện cơ bản dùng cho các tập sau ---
    
    "boing":            {"db": -6},
    "whoosh":           {"db": -9},
    "bonk":             {"db": -4},
    "crack":            {"db": -3,  "note": "vỏ trứng nứt hoạt hình, to hơn 'cac'"},
    "sizzle":           {"db": -14, "loop": True, "note": "chảo nóng, loop 3s"},
    "ding":             {"db": -2,  "note": "ÂM HIỆU KÊNH: máy nướng, cả bếp giật mình"},
    "spin-loop":        {"db": -12, "loop": True, "note": "phới xoay, loop 1s"},
    "tiptoe":           {"db": -14, "note": "2 bước rón rén"},
    "record-scratch":   {"db": -5},
    "sting-cang-thang": {"db": -8},
    "sting-ngo-ngac":   {"db": -11},
    "voice-pip-hehe":      {"db": -6,  "note": "Pip cười hehe sau keng 1"},
    "voice-pip-hehe-to":   {"db": -4,  "note": "Pip cười 3 nhịp sau keng 2, cao hơn"},
    "voice-pip-ung":       {"db": -8,  "note": "ư-ư gồng lấy đà lần 3"},
    "voice-pip-oa":        {"db": -6,  "note": "oa! hoảng thấy miếng băng"},
    "voice-pip-ut":        {"db": -8,  "note": "ưt! bị đè lên băng"},
    "voice-pip-heh-guong": {"db": -9,  "note": "heh-heh cười gượng, run"},
    "voice-pip-o-hoi":     {"db": -9,  "note": "ơ? tò mò nhìn bát"},
    "voice-pip-hee-suong": {"db": -5,  "note": "punchline: hee~ sướng tê, đứng một mình sau tink"},
    "im-lang":          {"db": 0, "cue": True, "note": "LỆNH: cắt hết âm (nền + nhạc + loop) tại frame này"},
}

# ---------------------------------------------------------------------------
# Tiện ích
# ---------------------------------------------------------------------------

def rng(name):
    """RNG cố định theo tên: đổi một âm không làm đổi âm khác."""
    seed = sum((i + 1) * ord(c) for i, c in enumerate(name)) + 20261203
    return np.random.default_rng(seed)


def tline(dur):
    return np.arange(int(round(dur * SR))) / SR


def fft_filter(x, lo=None, hi=None, slope=1.0):
    """Lọc mềm trong miền tần số (vòng tròn: tín hiệu loop vẫn liền mạch).
    lo/hi: tần số cắt (Hz). slope: bậc dốc (1 ~ 12 dB/oct)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if hi is not None:
        g *= 1 / (1 + (f / hi) ** (2 * slope))
    if lo is not None:
        ff = np.maximum(f, 1e-6)
        g *= 1 / (1 + (lo / ff) ** (2 * slope))
    return np.fft.irfft(X * g, n)


def pink(n, r):
    X = np.fft.rfft(r.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = f[1]
    return np.fft.irfft(X / np.sqrt(f), n)


def env_ad(t, a, d, curve=1.0):
    """Attack tuyến tính a giây, decay mũ hằng số d giây."""
    e = np.exp(-np.maximum(t - a, 0) / d) ** curve
    if a > 0:
        e = np.where(t < a, t / a, e)
    return e


def fade(x, fin=0.002, fout=0.01):
    x = x.copy()
    ni, no = int(fin * SR), int(fout * SR)
    if ni:
        x[:ni] *= np.linspace(0, 1, ni)
    if no:
        x[-no:] *= np.linspace(1, 0, no)
    return x


def sweep(t, f0, f1, kind="exp"):
    """Pha của sine quét tần số f0 -> f1 trong thời lượng t[-1]."""
    T = max(t[-1], 1e-6)
    if kind == "exp":
        f = f0 * (f1 / f0) ** (t / T)
    else:
        f = f0 + (f1 - f0) * t / T
    return 2 * np.pi * np.cumsum(f) / SR


def phase_of(freq):
    return 2 * np.pi * np.cumsum(freq) / SR


def place(dst, src, at):
    i = int(round(at * SR))
    j = min(len(dst), i + len(src))
    dst[i:j] += src[: j - i]
    return dst


def norm_peak(x, dbfs=PEAK_DBFS):
    p = np.max(np.abs(x))
    return x if p == 0 else x * (10 ** (dbfs / 20) / p)


# ---------------------------------------------------------------------------
# Bộ tạo âm có tham số
# ---------------------------------------------------------------------------

# Tỉ lệ mode của bát kim loại (gần bát inox/chuông bát): không hài hòa.
BOWL_RATIOS = [1.0, 2.71, 5.15, 8.17, 11.9]


def metal(name, f0, dur, hit=1.0, bright=1.0, decay=0.9, beat_hz=2.5, click=1.0, bounce=None):
    """Bát inox bị gõ.
    hit: lực gõ (0..1), bright: độ sáng (nhiều mode cao), decay: thời gian tắt (s)
    của mode gốc, beat_hz: độ 'ngân lắc' (hai mode lệch nhau), bounce: (t, lực)
    cú nảy phụ khi bát nảy khỏi mặt bếp."""
    r = rng(name)
    t = tline(dur)
    y = np.zeros_like(t)
    for k, ratio in enumerate(BOWL_RATIOS):
        amp = (0.55 ** k) * (bright ** k) * (0.6 + 0.4 * hit)
        d = decay / (1 + 0.9 * k)                      # mode cao tắt nhanh
        f = f0 * ratio
        ph = r.uniform(0, 2 * np.pi)
        # hai mode lệch nhẹ -> ngân lắc "keeeng"
        y += amp * env_ad(t, 0.0008, d) * (np.sin(2 * np.pi * f * t + ph)
                                           + 0.7 * np.sin(2 * np.pi * (f + beat_hz * (1 + k * 0.5)) * t + ph))
    # tiếng chạm (vỏ trứng vào kim loại): noise ngắn, sáng
    n = fft_filter(r.standard_normal(len(t)), lo=1500, hi=9000)
    y += click * hit * 1.2 * n * np.exp(-t / 0.004) / (np.std(n[:2000]) + 1e-9) * 0.15
    if bounce is not None:
        bt, bh = bounce
        sub = metal(name + "-nay", f0 * 1.003, dur - bt, hit=bh, bright=bright * 0.9,
                    decay=decay * 0.6, beat_hz=beat_hz, click=click * 1.5)
        y = place(y, sub * bh * 0.5, bt)
    return fade(y, 0, min(0.15, dur * 0.2))


def rubber_creak(name, dur, f_from, f_to, grain_hz=(45, 90), roughness=1.0, swell=True):
    """Cao su/vỏ trứng bị kéo căng: tiếng cọt kẹt kiểu stick-slip, cao dần."""
    r = rng(name)
    t = tline(dur)
    f = f_from * (f_to / f_from) ** (t / t[-1])
    # xung răng cưa mềm (nhiều hài) -> tiếng "kẹt"
    ph = phase_of(f)
    saw = sum(np.sin(k * ph) / k for k in range(1, 9))
    # stick-slip: biên độ bị xung theo nhịp grain không đều
    g = np.linspace(grain_hz[0], grain_hz[1], len(t)) * (1 + 0.15 * r.standard_normal(len(t)).cumsum() / np.sqrt(len(t)))
    gate = 0.5 + 0.5 * np.sin(phase_of(g)) ** 7
    y = saw * (0.35 + 0.65 * gate * roughness)
    y = fft_filter(y, lo=150, hi=2500)
    e = (t / t[-1]) ** 0.6 if swell else np.ones_like(t)
    return fade(y * e, 0.01, 0.012)


def slide_whistle(t, path, vib=0.0, vib_hz=6.0):
    """path: danh sách (thời điểm, tần số) nội suy log."""
    ts, fs = zip(*path)
    f = np.exp(np.interp(t, ts, np.log(fs)))
    f = f * (1 + vib * np.sin(2 * np.pi * vib_hz * t))
    return phase_of(f), f


def boing_gen(name, dur=0.6, base=180, top=420, wob_hz=14, wob=0.35):
    """Lò xo/cao su bung: cao độ vọt lên rồi rung tắt dần quanh 'top'."""
    t = tline(dur)
    rise = 1 - np.exp(-t / 0.03)
    f = base + (top - base) * rise
    f = f * (1 + wob * np.exp(-t / 0.18) * np.sin(2 * np.pi * wob_hz * t))
    ph = phase_of(f)
    y = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    y *= env_ad(t, 0.004, dur / 3.2)
    return fade(y, 0.002, 0.03)


def soft_hit(name, dur, body_f, body_to, body_decay, noise_lo, noise_hi, noise_decay, noise_amt):
    """Va chạm mềm: thân (sine trượt cao độ) + noise ngắn."""
    r = rng(name)
    t = tline(dur)
    body = np.sin(sweep(t, body_f, body_to)) * np.exp(-t / body_decay)
    n = fft_filter(r.standard_normal(len(t)), lo=noise_lo, hi=noise_hi)
    n /= np.std(n) + 1e-9
    y = body + noise_amt * n * np.exp(-t / noise_decay) * 0.3
    return fade(y, 0.0005, 0.01)


# ---------------------------------------------------------------------------
# SFX tập s001
# ---------------------------------------------------------------------------

def phong_bep_ngay(dur=10.5):
    """Âm nền bếp ban ngày: hơi thở phòng (pink noise lọc), tủ lạnh ù rất nhỏ,
    thỉnh thoảng một tiếng 'tích' xa như đồng hồ. Mọi thứ dựng trong miền tần số
    với độ dài đúng 10.5s nên loop liền mạch tuyệt đối (lọc FFT là lọc vòng)."""
    r = rng("phong-bep-ngay")
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    air = fft_filter(pink(n, r), lo=60, hi=1800, slope=1.5)
    air /= np.std(air)
    # dao động chậm, chu kỳ chia hết 10.5s
    air *= 1 + 0.12 * np.sin(2 * np.pi * t / dur) + 0.06 * np.sin(2 * np.pi * 3 * t / dur + 1.0)
    # tủ lạnh ù: tần số k/10.5 Hz -> số chu kỳ nguyên
    hum = sum(a * np.sin(2 * np.pi * (round(fq * dur) / dur) * t)
              for fq, a in [(100, 0.10), (200, 0.05), (300, 0.025)])
    hum *= 1 + 0.2 * np.sin(2 * np.pi * 2 * t / dur)
    # vài tiếng 'tích' xa (đồng hồ treo tường), đặt vòng
    tick = np.zeros(n)
    k = tline(0.02)
    tk = np.sin(2 * np.pi * 3200 * k) * np.exp(-k / 0.003)
    for at in np.arange(0.35, dur, 1.0):
        i = int(at * SR)
        idx = (np.arange(len(tk)) + i) % n
        tick[idx] += tk * 0.12
    y = air * 0.30 + hum + tick
    return y


def keng_nhe():
    return metal("keng-nhe", f0=640, dur=1.3, hit=0.6, bright=0.85, decay=0.75, beat_hz=2.2)


def keng_to():
    # bát nảy khỏi mặt bếp ~0.22s sau cú gõ -> có một cú chạm phụ nhẹ
    return metal("keng-to", f0=600, dur=1.5, hit=1.0, bright=1.05, decay=0.95,
                 beat_hz=3.0, bounce=(0.22, 0.35))


def tink():
    """Cùng cái bát nhưng chạm cực khẽ: chỉ còn mode cao, trong, ngắn, 'đáng yêu'.
    Thêm một mode bậc 2 rất nhẹ để nghe ra là cùng bát inox."""
    y = metal("tink", f0=640 * 2.71, dur=0.9, hit=0.15, bright=0.35, decay=0.45,
              beat_hz=1.5, click=0.25)
    t = tline(0.9)
    y += 0.25 * np.sin(2 * np.pi * 640 * 5.15 * t) * env_ad(t, 0.001, 0.12)
    return fade(y, 0, 0.12)


def cac():
    """'Cắc' khô: 2 vi-nứt sát nhau + thân gỗ ngắn. Không ngân, không vang,
    không tiếng 'rắc' kéo dài (tránh cảm giác xương gãy)."""
    r = rng("cac")
    y = np.zeros(int(0.14 * SR))
    for at, amp, hi in [(0.0, 1.0, 6500), (0.011, 0.55, 5000), (0.026, 0.25, 4200)]:
        k = tline(0.03)
        n = fft_filter(r.standard_normal(len(k)), lo=1200, hi=hi)
        n /= np.max(np.abs(n)) + 1e-9
        place(y, amp * n * np.exp(-k / 0.0035), at)
    t = tline(0.14)
    body = np.sin(sweep(t, 950, 620)) * np.exp(-t / 0.012) * 0.6
    y += body
    return fade(y, 0.0003, 0.02)


def keo_cang():
    # 0.5s: căng dần, cao dần, kết thúc đột ngột ngay trước 'cac'
    y = rubber_creak("keo-cang", 0.48, 170, 360, grain_hz=(30, 80), roughness=1.0)
    return np.concatenate([y, np.zeros(int(0.02 * SR))])


def keo_cang_nho():
    # một nấc nhích giật cục: ngắn, cao, khẽ
    return rubber_creak("keo-cang-nho", 0.12, 330, 420, grain_hz=(60, 90), roughness=0.8, swell=False)


def bang_bat():
    """Băng cá nhân bật khỏi gáy: một tiếng bóc dính rất ngắn + 'póc' nhỏ."""
    r = rng("bang-bat")
    t = tline(0.16)
    tear = fft_filter(r.standard_normal(len(t)), lo=1500, hi=6000)
    tear /= np.std(tear)
    tear *= np.where(t < 0.025, (t / 0.025), np.exp(-(t - 0.025) / 0.006)) * 0.25
    pop = np.sin(sweep(t, 900, 380)) * env_ad(t - 0.022, 0.001, 0.025) * (t > 0.022)
    return fade(tear + pop, 0.001, 0.02)


def bang_dap_dat():
    """Băng đáp ngửa lên mặt bếp: 'tạch' mềm, hơi dính."""
    return soft_hit("bang-dap-dat", 0.18, 260, 140, 0.03, 300, 3000, 0.012, 1.0)


def giat_minh():
    """Hoảng: vút lên nhanh rồi run run ở đỉnh (không phải giọng người)."""
    t = tline(0.32)
    ph, f = slide_whistle(t, [(0, 380), (0.07, 1250), (0.32, 1320)], vib=0.0)
    vib = 1 + 0.04 * np.sin(2 * np.pi * 24 * t) * (t > 0.07)
    ph = phase_of(f * vib)
    y = np.sin(ph) + 0.3 * np.sin(2 * ph)
    y *= np.minimum(t / 0.01, 1) * np.exp(-np.maximum(t - 0.1, 0) / 0.12)
    return fade(y, 0.001, 0.03)


def lan_loop():
    """Quả trứng lăn trên mặt bếp: chuỗi chạm mềm nhịp 10/s (thân trứng lắc lư)
    trên nền ma sát. Dài 0.6s = 6 chu kỳ, dựng vòng nên loop liền."""
    r = rng("lan-loop")
    dur = 0.6
    n = int(dur * SR)
    t = np.arange(n) / SR
    rub = fft_filter(r.standard_normal(n), lo=200, hi=900, slope=2.5)
    rub /= np.std(rub)
    rub *= 0.15 * (0.6 + 0.4 * np.sin(2 * np.pi * 10 * t) ** 2)
    taps = np.zeros(n)
    k = tline(0.06)
    for i, at in enumerate(np.arange(0, dur, 0.1)):
        amp = 0.8 if i % 2 == 0 else 0.55
        f0 = 210 if i % 2 == 0 else 250
        tap = np.sin(2 * np.pi * f0 * k) * np.exp(-k / 0.014) * amp
        idx = (np.arange(len(tap)) + int(at * SR)) % n
        taps[idx] += tap
    return rub + taps


def dinh_bang():
    """Gáy đè lên băng: 'chẹp' dính, ướt nhẹ, cao độ đi xuống."""
    r = rng("dinh-bang")
    t = tline(0.2)
    body = np.sin(sweep(t, 320, 110)) * np.exp(-t / 0.045)
    smack = fft_filter(r.standard_normal(len(t)), lo=400, hi=2500)
    smack /= np.std(smack)
    smack *= np.exp(-t / 0.01) * 0.35
    # tách dính: vài hạt nhỏ phía sau
    for at in (0.05, 0.072, 0.09):
        k = tline(0.01)
        place(smack, np.sin(2 * np.pi * 1800 * k) * np.exp(-k / 0.0015) * 0.12, at)
    return fade(body + smack, 0.0005, 0.03)


def boing_bung():
    return boing_gen("boing-bung", dur=0.55, base=160, top=430, wob_hz=13, wob=0.3)


def huyt_sao_gia_vo():
    """Huýt sáo lạc điệu, tự sáng tác: 4 nốt ngắn trong ~1s, nốt thứ ba trượt chua
    xuống rồi cố kéo lên không tới, nốt cuối run run. Không theo thang chuẩn."""
    r = rng("huyt-sao-gia-vo")
    dur = 1.0
    t = tline(dur)
    # (bắt đầu, kết thúc, f_đầu, f_cuối) - các nốt lệch thang có chủ ý
    notes = [(0.00, 0.20, 1180, 1215),
             (0.24, 0.40, 1390, 1360),
             (0.44, 0.66, 1050, 965),     # chua, tụt
             (0.70, 0.98, 1170, 1235)]    # cố lên, run
    f = np.full_like(t, notes[0][2])
    amp = np.zeros_like(t)
    for a, b, f1, f2 in notes:
        m = (t >= a) & (t < b)
        u = (t[m] - a) / (b - a)
        f[m] = f1 * (f2 / f1) ** u
        amp[m] = np.sin(np.pi * np.clip(u * 1.0, 0, 1)) ** 0.5
    # giữa các nốt giữ cao độ trước đó để pha liền, biên độ = 0
    for i in range(1, len(t)):
        if amp[i] == 0 and amp[i - 1] == 0 and f[i] == notes[0][2]:
            f[i] = f[i - 1]
    wob = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) + 0.02 * np.sin(2 * np.pi * 9 * t) * (t > 0.7)
    ph = phase_of(f * wob)
    amp = np.convolve(amp, np.ones(240) / 240, mode="same")   # mượt 5ms
    tone = np.sin(ph) + 0.05 * np.sin(2 * ph)
    breath = fft_filter(r.standard_normal(len(t)), lo=1000, hi=3000, slope=2.5)
    breath /= np.std(breath)
    y = amp * (tone + 0.06 * breath)
    return fade(y, 0.002, 0.02)


def liec_tick():
    """Tick mắt liếc: tí tách khô, rất ngắn."""
    t = tline(0.04)
    y = np.sin(2 * np.pi * 2600 * t) * np.exp(-t / 0.004) + 0.4 * np.sin(2 * np.pi * 5200 * t) * np.exp(-t / 0.002)
    return fade(y, 0.0002, 0.005)


def cue_silence():
    return np.zeros(int(SR / FPS))


# ---------------------------------------------------------------------------
# Thư viện cơ bản (cho các tập sau)
# ---------------------------------------------------------------------------

def pop():
    t = tline(0.12)
    y = np.sin(sweep(t, 1100, 300)) * env_ad(t, 0.0008, 0.02)
    return fade(y, 0.0003, 0.01)


def boing():
    return boing_gen("boing", dur=0.8, base=140, top=360, wob_hz=11, wob=0.4)


def whoosh():
    r = rng("whoosh")
    dur = 0.5
    t = tline(dur)
    n = r.standard_normal(len(t))
    # lọc thông dải trượt: chia khối, mỗi khối một dải
    y = np.zeros_like(n)
    blk = 1200
    for i in range(0, len(n), blk // 2):
        seg = n[i:i + blk]
        if len(seg) < 64:
            break
        u = i / len(n)
        c = 400 * (6 ** np.sin(np.pi * u))
        w = np.hanning(len(seg))
        y[i:i + len(seg)] += fft_filter(seg, lo=c * 0.6, hi=c * 1.6) * w
    y *= np.sin(np.pi * t / dur) ** 2
    return fade(y, 0.005, 0.02)


def bonk():
    return soft_hit("bonk", 0.3, 420, 160, 0.06, 200, 2500, 0.01, 0.8)


def crack():
    """Vỏ trứng nứt kiểu hoạt hình: chuỗi 'tách' giòn ngắn dần + 'pốp' kết."""
    r = rng("crack")
    y = np.zeros(int(0.3 * SR))
    ats = [0.0, 0.03, 0.05, 0.075, 0.11]
    for i, at in enumerate(ats):
        k = tline(0.03)
        n = fft_filter(r.standard_normal(len(k)), lo=1800, hi=7000)
        n /= np.max(np.abs(n)) + 1e-9
        place(y, n * np.exp(-k / 0.003) * (1 - 0.12 * i), at)
    t = tline(0.3)
    y += np.sin(sweep(t, 700, 420)) * env_ad(t - 0.12, 0.001, 0.03) * (t > 0.12) * 0.5
    return fade(y, 0.0003, 0.03)


def sizzle():
    """Chảo nóng, loop 3s liền mạch: noise cao + lép bép ngẫu nhiên (đặt vòng)."""
    r = rng("sizzle")
    dur = 3.0
    n = int(dur * SR)
    hiss = fft_filter(r.standard_normal(n), lo=2500, hi=10000)
    hiss /= np.std(hiss)
    hiss *= 0.25
    k = tline(0.006)
    for _ in range(260):
        at = r.uniform(0, dur)
        c = r.standard_normal(len(k)) * np.exp(-k / 0.0012) * r.uniform(0.3, 1.2)
        idx = (np.arange(len(k)) + int(at * SR)) % n
        hiss[idx] += c
    return fft_filter(hiss, lo=1200)


def ding():
    """ÂM HIỆU KÊNH - máy nướng: 'tr-ĐING' = tiếng lẫy lò xo bật (click + rung
    kim loại ngắn) rồi một tiếng chuông sáng có quãng bảy thứ ở mode 2 (màu riêng),
    kèm một cú nảy chuông nhỏ sau 0.11s. Tự thiết kế, không theo âm hiệu có sẵn."""
    r = rng("ding")
    dur = 1.6
    t = tline(dur)
    y = np.zeros_like(t)
    # lẫy lò xo
    k = tline(0.05)
    spring = np.sin(sweep(k, 2400, 1700)) * np.exp(-k / 0.008)
    spring += fft_filter(r.standard_normal(len(k)), lo=2000, hi=8000) * np.exp(-k / 0.002) * 0.3
    place(y, spring * 0.6, 0.0)

    def bell(at, a):
        u = np.maximum(t - at, 0)
        on = t >= at
        f0 = 1480.0
        parts = [(1.0, 1.0, 1.1), (1.78, 0.45, 0.6), (2.0, 0.3, 0.5), (3.01, 0.2, 0.25), (4.2, 0.08, 0.12)]
        s = sum(am * np.sin(2 * np.pi * f0 * rt * u) * np.exp(-u / dk) for rt, am, dk in parts)
        s *= np.minimum(u / 0.001, 1)
        return s * on * a

    y += bell(0.045, 1.0) + bell(0.155, 0.35)
    return fade(y, 0.0002, 0.15)


def spin_loop():
    """Phới xoay: tiếng vù tuần hoàn 8 vòng/s + lách cách kim loại, loop 1s."""
    r = rng("spin-loop")
    dur = 1.0
    n = int(dur * SR)
    t = np.arange(n) / SR
    air = fft_filter(r.standard_normal(n), lo=300, hi=2500)
    air /= np.std(air)
    air *= 0.4 * (0.5 + 0.5 * np.sin(2 * np.pi * 8 * t) ** 2)
    k = tline(0.02)
    for i in range(16):
        tk = np.sin(2 * np.pi * (3100 + 200 * (i % 3)) * k) * np.exp(-k / 0.003) * 0.25
        idx = (np.arange(len(k)) + int(i / 16 * n)) % n
        air[idx] += tk
    return air


def tiptoe():
    """Hai bước rón rén: 'típ... típ' gỗ nhỏ, cao độ khác nhau."""
    y = np.zeros(int(0.6 * SR))
    for at, f in [(0.0, 1500), (0.3, 1250)]:
        k = tline(0.06)
        place(y, np.sin(sweep(k, f, f * 0.8)) * np.exp(-k / 0.012), at)
    return fade(y, 0.0003, 0.02)


def record_scratch():
    """Cào đĩa: đọc một đoạn 'vân rãnh' (noise có cao độ) với tốc độ tiến-lùi."""
    r = rng("record-scratch")
    src_len = SR
    src = fft_filter(r.standard_normal(src_len), lo=300, hi=5000)
    src += 0.6 * np.sin(2 * np.pi * 220 * np.arange(src_len) / SR)
    dur = 0.45
    t = tline(dur)
    speed = np.interp(t, [0, 0.12, 0.2, 0.32, 0.45], [2.5, 1.5, -2.0, 1.8, 0.0])
    pos = np.cumsum(speed) + src_len / 2
    y = np.interp(pos, np.arange(src_len), src)
    y *= np.abs(speed) ** 0.7
    return fade(fft_filter(y, lo=200), 0.002, 0.03)


def sting_cang_thang():
    """Căng thẳng: cụm âm trầm rung tremolo, cao dần một quãng nhỏ, 1.2s."""
    dur = 1.2
    t = tline(dur)
    y = np.zeros_like(t)
    for f in (98.0, 103.8, 146.8):
        ph = sweep(t, f, f * 1.12)
        y += sum(np.sin(k * ph) / k for k in range(1, 6))
    trem = 0.55 + 0.45 * np.sin(2 * np.pi * np.linspace(5, 12, len(t)) * t)
    y *= trem * np.minimum(t / 0.3, 1)
    return fade(fft_filter(y, hi=1800), 0.01, 0.08)


def sting_ngo_ngac():
    """Ngơ ngác: hai nốt huýt 'hử?' - nốt hai trượt lên như câu hỏi, 0.8s."""
    t = tline(0.8)
    ph, f = slide_whistle(t, [(0, 700), (0.18, 700), (0.3, 620), (0.45, 640), (0.8, 980)], vib=0.01)
    a = np.interp(t, [0, 0.02, 0.18, 0.24, 0.3, 0.7, 0.8], [0, 1, 1, 0.1, 1, 0.9, 0])
    y = a * (np.sin(ph) + 0.2 * np.sin(2 * ph))
    return fade(y, 0.002, 0.03)


# ---------------------------------------------------------------------------
# Giọng Pip: vô nghĩa, cao, ngắn (tổng hợp nguồn hài + formant, không phải lời thật)
# ---------------------------------------------------------------------------

VOWELS = {  # formant F1, F2 (Hz)
    "i": (320, 2500), "e": (500, 2200), "a": (800, 1300), "o": (500, 900), "u": (350, 800),
}


def pip_syl(dur, f_pts, vowel=("e", "e"), vib=0.0, breath=0.0, vol=1.0, name="v"):
    """Một âm tiết: cao độ nội suy theo f_pts [(t,Hz)], nguyên âm trượt vowel[0]->vowel[1]."""
    t = tline(dur)
    r = rng(name + str(dur) + str(f_pts[0][1]))
    f0 = np.interp(t, [p[0] for p in f_pts], [p[1] for p in f_pts])
    f0 = f0 * (1 + vib * np.sin(2 * np.pi * 6.5 * t))
    ph = phase_of(f0)
    k = np.linspace(0, 1, len(t))
    F1 = VOWELS[vowel[0]][0] * (1 - k) + VOWELS[vowel[1]][0] * k
    F2 = VOWELS[vowel[0]][1] * (1 - k) + VOWELS[vowel[1]][1] * k
    y = np.zeros_like(t)
    for h in range(1, 30):
        fh = f0 * h
        amp = (1 / h) * (np.exp(-0.5 * ((fh - F1) / 200) ** 2) + 0.6 * np.exp(-0.5 * ((fh - F2) / 300) ** 2) + 0.03)
        y += amp * np.sin(h * ph) * (fh < 7000)
    if breath:
        y += breath * fft_filter(r.standard_normal(len(t)), lo=1500, hi=6000) * 0.4
    a = np.interp(t, [0, 0.02, dur * 0.6, dur], [0, 1, 0.9, 0])
    return fade(y * a * vol, 0.004, 0.02)


def pip_seq(parts, gap=0.05):
    out = np.zeros(int(sum(len(p) for p in parts) + gap * SR * len(parts)) + 100)
    at = 0.0
    for p in parts:
        place(out, p, at)
        at += len(p) / SR + gap
    return out[: int(at * SR)]


def voice_pip_hehe():
    return pip_seq([pip_syl(0.11, [(0, 900), (0.11, 1000)], ("e", "i"), name="h1"),
                    pip_syl(0.11, [(0, 950), (0.11, 1100)], ("e", "i"), name="h2")], 0.07)


def voice_pip_hehe_to():
    return pip_seq([pip_syl(0.12, [(0, 1000), (0.12, 1150)], ("e", "i"), vib=0.01, name="g1"),
                    pip_syl(0.12, [(0, 1100), (0.12, 1250)], ("e", "i"), vib=0.01, name="g2"),
                    pip_syl(0.2, [(0, 1250), (0.2, 1400)], ("e", "i"), vib=0.02, name="g3")], 0.06)


def voice_pip_ung():
    return pip_syl(0.5, [(0, 520), (0.5, 760)], ("u", "o"), vib=0.03, breath=0.2, name="ung")


def voice_pip_oa():
    return pip_syl(0.25, [(0, 700), (0.08, 1500), (0.25, 1200)], ("o", "a"), vib=0.02, name="oa")


def voice_pip_ut():
    return pip_syl(0.12, [(0, 1100), (0.12, 600)], ("u", "u"), name="ut")


def voice_pip_heh_guong():
    return pip_seq([pip_syl(0.1, [(0, 700), (0.1, 740)], ("e", "e"), vib=0.04, name="n1"),
                    pip_syl(0.12, [(0, 680), (0.12, 640)], ("e", "e"), vib=0.04, name="n2")], 0.14)


def voice_pip_o_hoi():
    return pip_syl(0.28, [(0, 600), (0.28, 1000)], ("o", "e"), vib=0.01, name="oh")


def voice_pip_hee_suong():
    return pip_seq([pip_syl(0.12, [(0, 1100), (0.12, 1250)], ("e", "i"), breath=0.5, name="s1"),
                    pip_syl(0.55, [(0, 1250), (0.1, 1500), (0.55, 1380)], ("i", "e"), vib=0.04, breath=0.3, name="s2")], 0.05)


# ---------------------------------------------------------------------------
# Tiếng meme (tự tổng hợp): boom trầm, "bruh" trầm, ba-dum-tss
# ---------------------------------------------------------------------------

def meme_boom():
    """Boom trầm kiểu cú 'đập' meme: sine rơi tần thấp + tiếng bụp nhiễu, méo nhẹ, 1.1s."""
    r = rng("meme-boom")
    t = tline(1.1)
    body = np.sin(sweep(t, 110, 38)) * env_ad(t, 0.002, 0.28)
    sub = np.sin(sweep(t, 55, 30)) * env_ad(t, 0.004, 0.5)
    thump = fft_filter(r.standard_normal(len(t)), hi=900) * env_ad(t, 0.0005, 0.04)
    y = np.tanh(2.2 * (body + 0.7 * sub + 0.6 * thump))
    return fade(y, 0.0005, 0.05)


def meme_bruh():
    """'Bruh' trầm, uể oải: nguồn hài thấp + formant a->o, thêm cái 'b' môi ở đầu, 0.55s."""
    voice = pip_syl(0.5, [(0, 125), (0.12, 128), (0.5, 78)], ("a", "o"), vib=0.015, breath=0.12, name="bruh")
    r = rng("bruh")
    pre = fft_filter(r.standard_normal(int(0.03 * SR)), hi=700) * np.linspace(1, 0, int(0.03 * SR))
    y = np.zeros(int(0.6 * SR))
    place(y, pre * 0.5, 0.0)
    place(y, voice, 0.03)
    return fade(fft_filter(y, lo=70, hi=2500), 0.002, 0.04)


def meme_rimshot():
    """Ba-dum-tss: hai tiếng trống ngắn rồi chũm chọe, 1.0s."""
    r = rng("rimshot")
    y = np.zeros(int(1.0 * SR))
    for at, f0, f1 in ((0.0, 230, 120), (0.16, 160, 85)):
        t = tline(0.2)
        hit = np.sin(sweep(t, f0, f1)) * env_ad(t, 0.0005, 0.05)
        hit += 0.5 * fft_filter(r.standard_normal(len(t)), lo=800, hi=4000) * env_ad(t, 0.0003, 0.02)
        place(y, hit, at)
    t = tline(0.65)
    tss = fft_filter(r.standard_normal(len(t)), lo=5000) * env_ad(t, 0.001, 0.18)
    place(y, tss * 0.7, 0.36)
    return fade(y, 0.0005, 0.05)


# ---------------------------------------------------------------------------
# s002 "Just 5 Minutes": nước, kim đồng hồ, ngáy, giọng Bát
# ---------------------------------------------------------------------------

def tick_nhanh():
    """Kim đồng hồ chạy vù: chuỗi tách khô, dày dần, 1.6s."""
    r = rng("tick-nhanh")
    y = np.zeros(int(1.6 * SR))
    t_at, gap = 0.0, 0.18
    while t_at < 1.5:
        c = fft_filter(r.standard_normal(int(0.02 * SR)), lo=1500, hi=7000) * env_ad(tline(0.02), 0.0003, 0.004)
        place(y, c, t_at)
        gap = max(0.03, gap * 0.9)
        t_at += gap
    return fade(y, 0.0005, 0.03)


def nuoc_dang():
    """Nước dâng ục ục: nhiễu lọc dải tăng dần + bọt 'bóc', 1.6s."""
    r = rng("nuoc-dang")
    dur = 1.6
    t = tline(dur)
    n = fft_filter(r.standard_normal(len(t)), lo=200, hi=1800)
    y = n * (0.3 + 0.7 * t / dur)
    for _ in range(14):
        at = r.uniform(0.05, dur - 0.15)
        tt = tline(0.08)
        f = r.uniform(300, 900)
        place(y, np.sin(sweep(tt, f, f * 2.2)) * env_ad(tt, 0.001, 0.02) * 0.9, at)
    return fade(y * np.sin(np.pi * np.minimum(t / dur, 1) * 0.5 + 0.1), 0.01, 0.1)


def ngay_bat():
    """Ngáy: hai nhịp hít (rít nhẹ) - thở ra (rền trầm), 2.0s."""
    r = rng("ngay-bat")
    y = np.zeros(int(2.0 * SR))
    for at in (0.0, 1.0):
        ti = tline(0.45)
        inh = fft_filter(r.standard_normal(len(ti)), lo=300, hi=1800) * np.sin(np.pi * ti / 0.45) ** 2
        place(y, inh * 0.5, at)
        te = tline(0.5)
        f = 70 + 15 * np.sin(2 * np.pi * 9 * te)
        exh = np.sin(phase_of(f)) + 0.5 * np.sin(2 * phase_of(f))
        exh *= (0.6 + 0.4 * np.sin(2 * np.pi * 22 * te)) * np.sin(np.pi * te / 0.5) ** 1.5
        place(y, fft_filter(exh, hi=500) * 0.9, at + 0.45)
    return fade(y, 0.01, 0.05)


def voice_bat_hm():
    """'Hmm' trầm của Bát: nguồn thấp, nguyên âm u, 0.55s."""
    return pip_syl(0.55, [(0, 105), (0.15, 112), (0.55, 92)], ("u", "o"), vib=0.012, breath=0.1, name="bat-hm")


def bom_nuoc():
    """Bát rơi 'bõm': thụp trầm + tia nước, 0.7s."""
    r = rng("bom-nuoc")
    t = tline(0.7)
    y = np.sin(sweep(t, 220, 70)) * env_ad(t, 0.002, 0.09)
    y += 0.7 * fft_filter(r.standard_normal(len(t)), lo=500, hi=4000) * env_ad(t, 0.001, 0.12)
    for _ in range(6):
        at = r.uniform(0.05, 0.4)
        tt = tline(0.07)
        f = r.uniform(500, 1200)
        place(y, np.sin(sweep(tt, f, f * 1.8)) * env_ad(tt, 0.001, 0.015) * 0.5, at)
    return fade(y, 0.0005, 0.04)


# ---------------------------------------------------------------------------

GENERATORS = {
    "phong-bep-ngay": phong_bep_ngay,
    "keng-nhe": keng_nhe,
    "keng-to": keng_to,
    "tink": tink,
    "cac": cac,
    "keo-cang": keo_cang,
    "keo-cang-nho": keo_cang_nho,
    "bang-bat": bang_bat,
    "bang-dap-dat": bang_dap_dat,
    "giat-minh": giat_minh,
    "lan-loop": lan_loop,
    "dinh-bang": dinh_bang,
    "boing-bung": boing_bung,
    "huyt-sao-gia-vo": huyt_sao_gia_vo,
    "liec-tick": liec_tick,
    "cat-am-nen": cue_silence,
    "pop": pop,
    "boing": boing,
    "whoosh": whoosh,
    "bonk": bonk,
    "crack": crack,
    "sizzle": sizzle,
    "ding": ding,
    "spin-loop": spin_loop,
    "tiptoe": tiptoe,
    "record-scratch": record_scratch,
    "sting-cang-thang": sting_cang_thang,
    "sting-ngo-ngac": sting_ngo_ngac,
    "im-lang": cue_silence,
    "tick-nhanh": tick_nhanh,
    "nuoc-dang": nuoc_dang,
    "ngay-bat": ngay_bat,
    "voice-bat-hm": voice_bat_hm,
    "bom-nuoc": bom_nuoc,
    "meme-boom": meme_boom,
    "meme-bruh": meme_bruh,
    "meme-rimshot": meme_rimshot,
    "voice-pip-hehe": voice_pip_hehe,
    "voice-pip-hehe-to": voice_pip_hehe_to,
    "voice-pip-ung": voice_pip_ung,
    "voice-pip-oa": voice_pip_oa,
    "voice-pip-ut": voice_pip_ut,
    "voice-pip-heh-guong": voice_pip_heh_guong,
    "voice-pip-o-hoi": voice_pip_o_hoi,
    "voice-pip-hee-suong": voice_pip_hee_suong,
}

# Chỗ đặt sfx trong s001 (giây). Frame = round(t * 30). Phòng hoạt họa phát
# theo bảng này; "until" = dừng loop/fade tại đó.
CUES_S001 = [
    {"sfx": "phong-bep-ngay", "t": 0.0, "until": 3.3, "offset": "t", "note": "loop, offset theo thời gian tập"},
    {"sfx": "keng-nhe", "t": 0.6},
    {"sfx": "voice-pip-hehe", "t": 0.7},
    {"sfx": "keng-to", "t": 1.8},
    {"sfx": "voice-pip-hehe-to", "t": 1.95},
    {"sfx": "voice-pip-ung", "t": 2.78},
    {"sfx": "keo-cang", "t": 2.8, "note": "file 0.5s, kết thúc đúng 3.3"},
    {"sfx": "cac", "t": 3.3},
    {"sfx": "cat-am-nen", "t": 3.3, "note": "cắt phụt nền cùng frame với cac"},
    {"sfx": "meme-boom", "t": 3.3, "note": "cú đập meme cùng frame với cắc"},
    {"sfx": "meme-bruh", "t": 3.85, "note": "bruh trong lúc đứng hình, trước khi băng bật"},
    {"sfx": "bang-bat", "t": 3.6},
    {"sfx": "bang-dap-dat", "t": 4.1, "note": "băng đáp lúc 4.1 (trong beat 3.6 dù kịch bản ghi sfx ở beat 4.2)"},
    {"sfx": "giat-minh", "t": 5.4},
    {"sfx": "voice-pip-oa", "t": 5.42},
    {"sfx": "lan-loop", "t": 5.65, "until": 6.2, "note": "loop trong lúc lăn"},
    {"sfx": "dinh-bang", "t": 6.2},
    {"sfx": "voice-pip-ut", "t": 6.2},
    {"sfx": "boing-bung", "t": 6.5},
    {"sfx": "phong-bep-ngay", "t": 7.0, "until": 9.2, "offset": "t", "note": "vào lại đột ngột (không fade) đúng lúc cười gượng"},
    {"sfx": "huyt-sao-gia-vo", "t": 7.0},
    {"sfx": "voice-pip-heh-guong", "t": 7.85},
    {"sfx": "voice-pip-o-hoi", "t": 8.05},
    {"sfx": "liec-tick", "t": 8.0},
    {"sfx": "liec-tick", "t": 8.2},
    {"sfx": "liec-tick", "t": 8.4},
    {"sfx": "keo-cang-nho", "t": 8.6},
    {"sfx": "keo-cang-nho", "t": 8.8},
    {"sfx": "keo-cang-nho", "t": 9.0},
    {"sfx": "cat-am-nen", "t": 9.2, "note": "im lặng 0.3s trước punchline"},
    {"sfx": "tink", "t": 9.5},
    {"sfx": "voice-pip-hee-suong", "t": 9.58, "note": "giọng Pip sau tink"},
    {"sfx": "meme-rimshot", "t": 9.75, "note": "ba-dum-tss sau cú tink"},
    {"sfx": "phong-bep-ngay", "t": 10.4, "until": 10.5, "offset": "t", "fade_in": 0.1,
     "note": "nền fade-in 0.1s cuối để nối khung 0; KHÔNG bật nền ở 9.5 để tink đứng một mình"},
]


CUES_S002 = [
    {"sfx": "phong-bep-ngay", "t": 0.0, "until": 3.8, "offset": "t", "note": "nền bếp, tắt khi vào đêm"},
    {"sfx": "pop", "t": 0.9, "note": "giọt nước từ vòi"},
    {"sfx": "pop", "t": 1.9},
    {"sfx": "tick-nhanh", "t": 2.2},
    {"sfx": "nuoc-dang", "t": 2.3},
    {"sfx": "meme-boom", "t": 2.2},
    {"sfx": "ding", "t": 3.7, "note": "hết giờ 0:00"},
    {"sfx": "ngay-bat", "t": 4.0},
    {"sfx": "ngay-bat", "t": 5.0, "note": "nhịp ngáy thứ hai, tắt khi trời sáng"},
    {"sfx": "phong-bep-ngay", "t": 5.8, "until": 14.9, "note": "nền bếp trở lại khi trời sáng (loop từ đầu file)"},
    {"sfx": "meme-boom", "t": 5.8},
    {"sfx": "voice-bat-hm", "t": 6.4},
    {"sfx": "whoosh", "t": 7.8},
    {"sfx": "pop", "t": 10.1, "note": "cá trồi lên"},
    {"sfx": "meme-bruh", "t": 10.6},
    {"sfx": "voice-bat-hm", "t": 11.4},
    {"sfx": "bom-nuoc", "t": 13.0, "note": "bát mới chạm nước, kịp lúc bát chạm đáy ~13.05"},
    {"sfx": "meme-rimshot", "t": 13.5},
]


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    pcm = np.round(x * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def db(v):
    return -120.0 if v <= 0 else 20 * np.log10(v)


def episode_sfx_names():
    """Gom mọi tên sfx trong episodes/*.json (trường sfx của beat, kể cả trong params)."""
    names = {}
    ep_dir = os.path.join(ROOT, "episodes")
    if not os.path.isdir(ep_dir):
        return names

    def walk(o, ep):
        if isinstance(o, dict):
            for k, v in o.items():
                if k == "sfx" and isinstance(v, list):
                    for s in v:
                        names.setdefault(s, set()).add(ep)
                elif k == "sfx" and isinstance(v, str):
                    names.setdefault(v, set()).add(ep)
                else:
                    walk(v, ep)
        elif isinstance(o, list):
            for v in o:
                walk(v, ep)

    for fn in sorted(os.listdir(ep_dir)):
        if fn.endswith(".json"):
            with open(os.path.join(ep_dir, fn), encoding="utf-8") as f:
                walk(json.load(f), fn[:-5])
    return names


def main():
    os.makedirs(OUT, exist_ok=True)
    rows = []
    vols = {}
    for name, fn in GENERATORS.items():
        x = fn().astype(np.float64)
        v = VOLUME.get(name, {"db": 0})
        if v.get("cue"):
            x = np.zeros_like(x)
        else:
            x = norm_peak(x)
        write_wav(os.path.join(OUT, name + ".wav"), x)
        peak = db(np.max(np.abs(x)))
        rms = db(np.sqrt(np.mean(x ** 2)))
        rows.append((name, len(x) / SR, peak, rms, v["db"], rms + v["db"]))
        vols[name] = {
            "db": v["db"],
            "gain": round(10 ** (v["db"] / 20), 4),
            "loop": bool(v.get("loop", False)),
            "cue": bool(v.get("cue", False)),
            "dur_s": round(len(x) / SR, 4),
            "note": v.get("note", ""),
        }

    with open(os.path.join(OUT, "volumes.json"), "w", encoding="utf-8") as f:
        json.dump({"_doc": "db = dB cộng thêm khi trộn; gain = hệ số tuyến tính cho <Audio volume>. "
                           "File đã chuẩn hóa đỉnh -1 dBFS. Trộn xong chuẩn hóa cả tập về ~-14 LUFS.",
                   "sfx": vols}, f, ensure_ascii=False, indent=2)
    cues = [dict(c, frame=int(round(c["t"] * FPS)),
                 **({"until_frame": int(round(c["until"] * FPS))} if "until" in c else {}))
            for c in CUES_S001]
    with open(os.path.join(OUT, "cues-s001.json"), "w", encoding="utf-8") as f:
        json.dump({"episode": "s001", "fps": FPS, "cues": cues}, f, ensure_ascii=False, indent=2)

    c2 = [dict(c, frame=int(round(c["t"] * FPS)),
               **({"until_frame": int(round(c["until"] * FPS))} if "until" in c else {}))
          for c in CUES_S002]
    with open(os.path.join(OUT, "cues-s002.json"), "w", encoding="utf-8") as f:
        json.dump({"episode": "s002", "fps": FPS, "cues": c2}, f, ensure_ascii=False, indent=2)

    print(f"{'tên':<18}{'dài(s)':>8}{'đỉnh dB':>9}{'RMS dB':>8}{'trộn dB':>8}{'RMS khi trộn':>13}")
    for n, d, p, r_, vdb, mix in rows:
        print(f"{n:<18}{d:>8.3f}{p:>9.2f}{r_:>8.1f}{vdb:>8}{mix:>13.1f}")

    missing = []
    for s, eps in sorted(episode_sfx_names().items()):
        if s not in GENERATORS:
            missing.append(f"{s} ({', '.join(sorted(eps))})")
    if missing:
        print("\nCẢNH BÁO: tên sfx trong kịch bản chưa có âm:", "; ".join(missing))
        sys.exit(1)
    print(f"\nĐã ghi {len(rows)} file vào {OUT}")


if __name__ == "__main__":
    main()
