"""Local-only PWA test server with a simulated network outage and error capture."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import argparse
import json
import socket

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/csca-practice/"
INSTRUMENTATION = b"""<script>
window.__pwaTestErrors = [];
window.addEventListener('error', e => {
  window.__pwaTestErrors.push(e.message || 'Resource failed: ' + (e.target.src || e.target.href || 'unknown'));
}, true);
window.addEventListener('unhandledrejection', e => window.__pwaTestErrors.push(String(e.reason)));
const originalConsoleError = console.error;
console.error = function(...args) {
  window.__pwaTestErrors.push(args.map(String).join(' '));
  originalConsoleError.apply(console, args);
};
</script>"""


class Handler(SimpleHTTPRequestHandler):
    offline = False
    release = 40
    legacy_dir = None

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, value):
        data = json.dumps(value).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def translate_path(self, path):
        if path.startswith(PREFIX):
            path = "/" + path[len(PREFIX):]
        return super().translate_path(path)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/__pwa_test/status":
            return self.send_json({"localPwaTest": True, "legacyAvailable": bool(Handler.legacy_dir)})
        if url.path == "/__pwa_test/release" and Handler.legacy_dir:
            version = parse_qs(url.query).get("version", ["40"])[0]
            if version not in ("39", "40"):
                return self.send_error(400)
            Handler.release = int(version)
            return self.send_json({"release": Handler.release})
        if url.path == "/__pwa_test/offline":
            Handler.offline = parse_qs(url.query).get("on") == ["1"]
            return self.send_json({"offline": Handler.offline})
        if not url.path.startswith(PREFIX):
            return self.send_error(404)
        if Handler.offline:
            self.connection.shutdown(socket.SHUT_RDWR)
            self.connection.close()
            return
        if Handler.release == 39 and Handler.legacy_dir:
            name = url.path[len(PREFIX):] or "index.html"
            if name in ("index.html", "manifest.json", "service-worker.js", "app.js") and name != "index.html":
                data = (Handler.legacy_dir / name).read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/json" if name.endswith(".json") else "text/javascript; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
        if url.path in (PREFIX, PREFIX + "index.html"):
            directory = Handler.legacy_dir if Handler.release == 39 and Handler.legacy_dir else ROOT
            data = (directory / "index.html").read_bytes().replace(b"<head>", b"<head>" + INSTRUMENTATION, 1)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8766)
    parser.add_argument("--legacy-dir", type=Path)
    args = parser.parse_args()
    Handler.legacy_dir = args.legacy_dir
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
