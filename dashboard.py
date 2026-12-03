#!/usr/bin/env python3
"""Dashboard local để duyệt và đăng video thủ công (chỉ dùng thư viện chuẩn, không cần cài thêm).

Chạy (trong thư mục repo):
    python dashboard.py                 # mở http://localhost:8000
    python dashboard.py --port 8123

Hàng đợi = các tập trong episodes/ chưa đăng (status khác "da-dang" và chưa có ngay_dang trong
analytics/log.csv). Mỗi tập: xem out/<id>.mp4, bấm vào từng dòng của posts/<id>.md để copy
(tiêu đề, mô tả, hashtag, comment ghim do phòng phat-hanh viết), tải mp4, "Tạo video" (node render.mjs),
và "Đã đăng" -> ghi ngay_dang vào analytics/log.csv + đổi status tập thành "da-dang".
Chỉ lắng nghe 127.0.0.1, không mở ra mạng ngoài.
"""
import argparse
import csv
import datetime as dt
import json
import mimetypes
import re
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
EPISODES = ROOT / "episodes"
POSTS = ROOT / "posts"
LOG = ROOT / "analytics" / "log.csv"
FILE_DIRS = {"out"}
PLATFORMS = ("youtube", "tiktok", "facebook", "instagram")
ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")
LOG_FIELDS = ["id", "ngay_dang", "format", "co_che_hai", "duration_s", "views", "o_lai_pct", "avg_view_pct",
              "luot_xem_lai", "likes", "shares", "comments", "subs_tang", "doanh_thu_usd", "ghi_chu"]

jobs: dict[str, dict] = {}  # episode-id -> {status, log}
lock = threading.Lock()


# ---------- dữ liệu ----------
def read_log() -> tuple[list[str], list[dict]]:
    if not LOG.exists():
        return LOG_FIELDS, []
    with open(LOG, encoding="utf-8-sig", newline="") as f:
        r = csv.DictReader(f)
        return list(r.fieldnames or LOG_FIELDS), list(r)


def load_queue() -> dict:
    _, log_rows = read_log()
    posted_ids = {r["id"] for r in log_rows if (r.get("ngay_dang") or "").strip()}
    rows = []
    for p in sorted(EPISODES.glob("*.json")):
        ep = json.loads(p.read_text(encoding="utf-8"))
        eid = ep.get("id", p.stem)
        if eid in posted_ids or ep.get("status") == "da-dang":
            continue
        post = POSTS / f"{eid}.md"
        with lock:
            job = jobs.get(eid)
        rows.append({
            "id": eid,
            "status": ep.get("status", ""),
            "title": ep.get("title_working", ""),
            "logline": ep.get("logline", ""),
            "duration_s": ep.get("duration_s", ""),
            "format": ep.get("format", ""),
            "hook_frame": ep.get("hook_frame", ""),
            "has_video": (ROOT / "out" / f"{eid}.mp4").exists(),
            "post": post.read_text(encoding="utf-8") if post.exists() else None,
            "job": job,
        })
    # tập đã xong lên trước, rồi theo id
    rows.sort(key=lambda r: (r["status"] != "xong", not r["has_video"], r["id"]))
    return {"rows": rows, "posted_count": len(posted_ids)}


def mark_posted(eid: str, platforms: list[str]) -> None:
    """Ghi ngày đăng vào log.csv (tạo dòng nếu chưa có) và đổi status tập thành da-dang."""
    ep_path = EPISODES / f"{eid}.json"
    if not ep_path.exists():
        raise ValueError(f"Không có episodes/{eid}.json")
    ep = json.loads(ep_path.read_text(encoding="utf-8"))
    fields, rows = read_log()
    row = next((r for r in rows if r["id"] == eid), None)
    if row is None:
        row = {k: "" for k in fields}
        row.update(id=eid, format=ep.get("format", ""), co_che_hai="|".join(ep.get("co_che_hai", [])),
                   duration_s=str(ep.get("duration_s", "")))
        rows.append(row)
    row["ngay_dang"] = dt.date.today().isoformat()
    note = "đăng: " + ", ".join(platforms)
    row["ghi_chu"] = f"{row.get('ghi_chu', '')}; {note}".strip("; ") if row.get("ghi_chu") else note
    with open(LOG, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    ep["status"] = "da-dang"
    ep_path.write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def start_build(eid: str) -> None:
    with lock:
        if jobs.get(eid, {}).get("status") == "running":
            return
        jobs[eid] = {"status": "running", "log": "", "started": time.time()}

    def run() -> None:
        p = subprocess.Popen(["node", "render.mjs", eid], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, encoding="utf-8", errors="replace", shell=sys.platform == "win32")
        for line in p.stdout:
            with lock:
                jobs[eid]["log"] = (jobs[eid]["log"] + line)[-4000:]
        code = p.wait()
        with lock:
            jobs[eid]["status"] = "done" if code == 0 else "error"

    threading.Thread(target=run, daemon=True).start()


# ---------- HTTP ----------
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a) -> None:
        pass

    def _json(self, obj, code: int = 200) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        u = urlparse(self.path)
        if u.path == "/":
            body = PAGE.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif u.path == "/api/queue":
            try:
                self._json(load_queue())
            except Exception as e:  # noqa: BLE001
                self._json({"error": str(e)}, 500)
        elif u.path.startswith("/files/"):
            self._file(unquote(u.path[len("/files/"):]))
        else:
            self.send_error(404)

    def _file(self, rel: str) -> None:
        parts = rel.split("/")
        if len(parts) != 2 or parts[0] not in FILE_DIRS or ".." in parts[1] or "\\" in parts[1]:
            return self.send_error(404)
        p = ROOT / parts[0] / parts[1]
        if not p.is_file():
            return self.send_error(404)
        size = p.stat().st_size
        start, end, code = 0, size - 1, 200
        m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        if m and (m.group(1) or m.group(2)):  # hỗ trợ tua video
            if m.group(1):
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else end
            else:
                start = max(0, size - int(m.group(2)))
            end = min(end, size - 1)
            code = 206
        self.send_response(code)
        self.send_header("Content-Type", mimetypes.guess_type(p.name)[0] or "application/octet-stream")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        if "download" in self.path:
            self.send_header("Content-Disposition", f'attachment; filename="{p.name}"')
        self.end_headers()
        with open(p, "rb") as f:
            f.seek(start)
            left = end - start + 1
            while left > 0:
                chunk = f.read(min(65536, left))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    return
                left -= len(chunk)

    def do_POST(self) -> None:
        try:
            data = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            eid = data.get("id", "")
            if not ID_RE.match(eid):
                return self._json({"error": "id không hợp lệ"}, 400)
            if self.path == "/api/posted":
                mark_posted(eid, [p for p in data.get("platforms", []) if p in PLATFORMS])
                self._json({"ok": True})
            elif self.path == "/api/build":
                start_build(eid)
                self._json({"ok": True})
            else:
                self.send_error(404)
        except Exception as e:  # noqa: BLE001
            self._json({"error": str(e)}, 500)


PAGE = r"""<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Bếp Nhà Lộn Xộn - Đăng video</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#12141a;color:#e8eaf0}
header{position:sticky;top:0;z-index:5;background:#1b1e27;padding:12px 20px;display:flex;gap:14px;align-items:center;border-bottom:1px solid #2c3040}
header h1{font-size:18px;margin:0;flex:1}button,input{font:inherit}
button{background:#2f6bff;color:#fff;border:0;border-radius:6px;padding:6px 12px;cursor:pointer}
button.alt{background:#343a4d}button.ok{background:#1f9d55}button:disabled{opacity:.5;cursor:default}
main{padding:20px;display:grid;gap:18px;max-width:1200px;margin:auto}
.card{background:#1b1e27;border:1px solid #2c3040;border-radius:10px;padding:16px;display:grid;grid-template-columns:240px 1fr;gap:18px}
.media video{width:100%;border-radius:8px;background:#000;aspect-ratio:9/16}
.media .none{aspect-ratio:9/16;display:grid;place-items:center;background:#000;border-radius:8px;color:#9aa3b8}
.media .row{margin-top:8px;display:flex;gap:6px;flex-wrap:wrap}
.tag{display:inline-block;padding:1px 8px;border-radius:10px;background:#343a4d;font-size:12px;margin-right:6px}
.tag.xong{background:#1f9d55}
.meta{color:#9aa3b8;font-size:13px}.warn{color:#ffb454}.err{color:#ff6b6b}
.post{background:#12141a;border:1px solid #2c3040;border-radius:6px;padding:8px;margin:10px 0}
.post div{padding:2px 6px;border-radius:4px;cursor:pointer;white-space:pre-wrap;min-height:1.2em}
.post div:hover{background:#2c3040}.post div.copied{background:#1f9d55}
pre{white-space:pre-wrap;background:#12141a;padding:8px;border-radius:6px;max-height:140px;overflow:auto;font-size:12px}
.bar{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid #2c3040}
@media(max-width:800px){.card{grid-template-columns:1fr}}
</style></head><body>
<header><h1>Bếp Nhà Lộn Xộn · Đăng video</h1><span class="meta" id="info"></span>
<button class="alt" onclick="load()">Tải lại</button></header>
<main id="list"><p class="meta">Đang tải…</p></main>
<script>
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let rows=[],timer=null;
async function load(){
  const d=await (await fetch('/api/queue')).json();
  if(d.error){$('#list').innerHTML='<p class="err">'+esc(d.error)+'</p>';return}
  rows=d.rows;$('#info').textContent='Đã đăng: '+d.posted_count+' tập';render();
  clearTimeout(timer);if(rows.some(x=>x.job&&x.job.status==='running'))timer=setTimeout(load,3000);
}
function render(){
  $('#list').innerHTML=rows.map((r,i)=>{
    const j=r.job,v='/files/out/'+encodeURIComponent(r.id)+'.mp4';
    const lines=r.post?r.post.split('\n').map((l,k)=>`<div onclick="copyLine(${i},${k},this)">${esc(l)||'&nbsp;'}</div>`).join(''):'';
    return `<section class="card"><div class="media">${r.has_video?`<video src="${v}" controls preload="metadata"></video>`:'<div class="none">Chưa có video</div>'}
      <div class="row">${r.has_video?`<a href="${v}?download=1"><button class="alt">Tải mp4</button></a>`:''}</div></div>
      <div><div><span class="tag ${r.status==='xong'?'xong':''}">${esc(r.status)}</span><b>${esc(r.id)}</b> · ${esc(r.title)}
        <span class="meta">(${esc(r.format)}, ${esc(r.duration_s)}s)</span></div>
      <div class="meta">${esc(r.logline)}</div>
      ${r.status!=='xong'?'<div class="warn">Tập chưa ở trạng thái "xong": nên duyệt xong rồi mới đăng.</div>':''}
      ${r.post!==null?`<div class="meta" style="margin-top:10px">Bài đăng (posts/${esc(r.id)}.md): bấm vào một dòng để copy dòng đó</div>
        <div class="post">${lines}</div><button class="alt" onclick="copyAll(${i},this)">Copy cả bài</button>`
        :`<div class="warn" style="margin-top:10px">Chưa có posts/${esc(r.id)}.md: nhờ phòng phat-hanh viết tiêu đề/mô tả trước.</div>`}
      <div class="bar">
        ${!r.has_video?`<button onclick="build(${i})" ${j&&j.status==='running'?'disabled':''}>${j&&j.status==='running'?'Đang render…':'Tạo video'}</button>`:''}
        <span>Đã đăng lên:</span>
        ${['youtube','tiktok','facebook','instagram'].map(p=>`<label><input type="checkbox" class="p${i}" value="${p}" ${p==='youtube'||p==='tiktok'?'checked':''}> ${p}</label>`).join('')}
        <button class="ok" onclick="posted(${i})">Đã đăng ✓</button></div>
      ${j&&j.log?`<pre>${esc(j.status==='error'?'LỖI:\n'+j.log:j.log)}</pre>`:''}</div></section>`}).join('')||'<p class="meta">Hết tập để đăng.</p>';
}
async function flash(el,cls){el.classList.add(cls);setTimeout(()=>el.classList.remove(cls),900)}
async function copyLine(i,k,el){const t=rows[i].post.split('\n')[k].replace(/^\s*(?:[-*]|\d+[.)])\s+/,'').replace(/^\*\*(.*?)\*\*/,'$1');await navigator.clipboard.writeText(t);flash(el,'copied')}
async function copyAll(i,b){await navigator.clipboard.writeText(rows[i].post);const t=b.textContent;b.textContent='Đã copy';setTimeout(()=>b.textContent=t,1200)}
async function build(i){await post('/api/build',{id:rows[i].id});load()}
async function posted(i){
  const r=rows[i],pl=[...document.querySelectorAll('.p'+i+':checked')].map(x=>x.value);
  if(!pl.length)return alert('Chọn ít nhất một nền tảng');
  if(!confirm('Ghi '+r.id+' là đã đăng ('+pl.join(', ')+')? Sẽ cập nhật analytics/log.csv và status tập.'))return;
  await post('/api/posted',{id:r.id,platforms:pl});load()}
async function post(u,b){const r=await fetch(u,{method:'POST',body:JSON.stringify(b)});const d=await r.json();if(d.error)alert(d.error);return d}
load();
</script></body></html>
"""


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--no-open", action="store_true", help="không tự mở trình duyệt")
    args = ap.parse_args()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    url = f"http://localhost:{args.port}"
    print(f"Dashboard: {url}  (Ctrl+C để dừng)")
    if not args.no_open:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
