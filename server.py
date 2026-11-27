import http.server
import socketserver
import json
import os
import sys
import time
import urllib.parse

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(DIRECTORY, "cloud_data.json")

class ThreadingHTTPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True

class MyHisobotHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def log_message(self, format, *args):
        # Clean logging
        sys.stderr.write(f"[{time.strftime('%H:%M:%S')}] {args[0]} {args[1]} -> {args[2]}\n")

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/index.php':
            query = urllib.parse.parse_qs(parsed.query)
            action = query.get('action', [''])[0]
            self.handle_api(action, {})
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith('/api/index.php') or parsed.path == '/api/':
            query = urllib.parse.parse_qs(parsed.query)
            action = query.get('action', [''])[0]
            content_length = int(self.headers.get('Content-Length', 0))
            body = {}
            if content_length > 0:
                raw_body = self.rfile.read(content_length)
                try:
                    body = json.loads(raw_body.decode('utf-8'))
                except Exception:
                    body = {}
            self.handle_api(action, body)
            return
        super().do_POST()

    def handle_api(self, action, body):
        now_ms = int(time.time() * 1000)

        if action == 'stats':
            res = {
                "ok": True,
                "teachers": 679,
                "subjects": 507,
                "online": 15,
                "ms": now_ms
            }
            self.send_json(res)
            return

        if action == 'sync':
            res = {
                "ok": True,
                "user": {
                    "login": "qwerty123",
                    "name": "sgdsg",
                    "region": "Toshkent shahri",
                    "district": "Yunusobod tumani"
                },
                "pubkey": None,
                "items": [],
                "ms": now_ms
            }
            self.send_json(res)
            return

        if action == 'login':
            login = body.get('login', 'qwerty123')
            name = body.get('name') or ('sgdsg' if login == 'qwerty123' else login)
            res = {
                "ok": True,
                "token": f"token-{login}-{now_ms}",
                "user": {
                    "login": login,
                    "name": name,
                    "region": "Toshkent shahri",
                    "district": "Yunusobod tumani"
                },
                "items": [],
                "ms": now_ms
            }
            self.send_json(res)
            return

        if action == 'register':
            login = body.get('login', 'user')
            name = body.get('name', 'O\'qituvchi')
            res = {
                "ok": True,
                "token": f"token-{login}-{now_ms}",
                "user": {
                    "login": login,
                    "name": name,
                    "region": body.get('region', ''),
                    "district": body.get('district', '')
                },
                "ms": now_ms
            }
            self.send_json(res)
            return

        if action == 'cloud':
            changes = body.get('changes', {})
            cloud_store = {}
            if os.path.exists(DATA_FILE):
                try:
                    with open(DATA_FILE, 'r', encoding='utf-8') as f:
                        cloud_store = json.load(f)
                except Exception:
                    cloud_store = {}

            if isinstance(changes, dict):
                for k, v in changes.items():
                    if isinstance(v, dict):
                        if v.get('del'):
                            cloud_store.pop(k, None)
                        else:
                            cloud_store[k] = v.get('v')
                    else:
                        cloud_store[k] = v
            elif isinstance(changes, list):
                for change in changes:
                    if isinstance(change, dict):
                        k = change.get('k')
                        v = change.get('v')
                        if k:
                            if v is None:
                                cloud_store.pop(k, None)
                            else:
                                cloud_store[k] = v

            try:
                with open(DATA_FILE, 'w', encoding='utf-8') as f:
                    json.dump(cloud_store, f, ensure_ascii=False, indent=2)
            except Exception:
                pass

            res = {
                "ok": True,
                "since": now_ms,
                "items": {},
                "ms": now_ms
            }
            self.send_json(res)
            return

        if action in ('profile', 'request', 'logout', 'ad_event'):
            self.send_json({"ok": True, "status": "approved", "ms": now_ms})
            return

        self.send_json({"ok": True, "ms": now_ms})

    def send_json(self, data, code=200):
        body_bytes = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body_bytes)))
        self.end_headers()
        self.wfile.write(body_bytes)


def run_server(port=PORT):
    try:
        httpd = ThreadingHTTPServer(("", port), MyHisobotHandler)
        print("=" * 60)
        print(f"  BSB / ÇSB Baholash Dasturi (myhisobot.uz kloni)")
        print(f"  Server ishga tushdi: http://localhost:{port}")
        print(f"  Lokal manzil:        http://127.0.0.1:{port}")
        print("=" * 60)
        httpd.serve_forever()
    except OSError as e:
        if port < 8010:
            print(f"Port {port} band, {port+1} port sinab ko'rilmoqda...")
            run_server(port + 1)
        else:
            raise e

if __name__ == '__main__':
    run_server()
