"""Локальний сервер гри та браузерних перевірок."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class GameServer(ThreadingHTTPServer):
    # Браузер одночасно запитує понад сотню модулів на холодному старті.
    request_queue_size = 128


class GameHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8741
host = sys.argv[2] if len(sys.argv) > 2 else ""
directory = sys.argv[3] if len(sys.argv) > 3 else None
with GameServer((host, port), partial(GameHandler, directory=directory)) as server:
    print(f"http://localhost:{port}", flush=True)
    server.serve_forever()
