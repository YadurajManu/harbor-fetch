"""Verify upload, HTTP torrent fetching, magnet submission and byte-exact download."""
import hashlib
import http.server
import json
import threading
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:4173"
RUN = uuid.uuid4().hex[:10]


def bencode(value):
    if isinstance(value, int):
        return f"i{value}e".encode()
    if isinstance(value, bytes):
        return str(len(value)).encode() + b":" + value
    return b"d" + b"".join(bencode(k) + bencode(v) for k, v in sorted(value.items())) + b"e"


def send(path, body=None, kind=None, headers=None):
    request = urllib.request.Request(BASE + path, body, headers or {})
    if kind:
        request.add_header("Content-Type", kind)
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read()


class WebSeed(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        data = payloads.get(self.path)
        if data is None:
            self.send_error(404)
            return
        byte_range = self.headers.get("Range")
        if byte_range:
            start, end = byte_range.removeprefix("bytes=").split("-", 1)
            start, end = int(start), int(end) if end else len(data) - 1
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
            data = data[start:end + 1]
        else:
            self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_args):
        pass


def make_torrent(case):
    name = f"harbor-check-{RUN}-{case}.txt"
    content = f"Harbor Fetch live check {RUN} {case}\n".encode()
    info = {
        b"length": len(content),
        b"name": name.encode(),
        b"piece length": 16384,
        b"pieces": hashlib.sha1(content).digest(),
    }
    hash_id = hashlib.sha1(bencode(info)).hexdigest()
    payloads["/" + name] = content
    torrent = bencode({b"info": info, b"url-list": (origin + "/" + name).encode()})
    payloads["/" + name + ".torrent"] = torrent
    return name, content, torrent, hash_id


payloads = {}
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), WebSeed) as server:
    origin = f"http://127.0.0.1:{server.server_port}"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    for case in ("upload", "link", "magnet"):
        name, content, torrent, hash_id = make_torrent(case)
        if case == "upload":
            assert json.loads(send("/api/add", torrent, "application/x-bittorrent"))["ok"]
        else:
            url = origin + "/" + name + ".torrent"
            if case == "magnet":
                url = f"magnet:?xt=urn:btih:{hash_id}&dn={name}"
            assert json.loads(send("/api/add", json.dumps({"url": url}).encode(), "application/json"))["ok"]

        deadline = time.monotonic() + 25
        while True:
            rows = json.loads(send("/api/transfers"))["transfers"]
            row = next((row for row in rows if row["hash"] == hash_id), None)
            if row and (case == "magnet" or row["progress"] == 1):
                break
            if time.monotonic() >= deadline:
                raise AssertionError(f"{case} timed out: {row}")
            time.sleep(1)

        if case != "magnet":
            files = json.loads(send("/api/files?hash=" + hash_id))["files"]
            assert len(files) == 1 and files[0]["progress"] == 1
            path = f"/download?hash={hash_id}&index={files[0]['index']}"
            assert send(path) == content
            assert send(path, headers={"Range": "bytes=4-8"}) == content[4:9]
        print(f"{case}: passed ({hash_id})", flush=True)

try:
    send("/api/add", b'{"url":"file:///etc/passwd"}', "application/json")
    raise AssertionError("Invalid URL was accepted")
except urllib.error.HTTPError as error:
    assert error.code == 400
print("invalid URL: rejected")
