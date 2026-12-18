#!/usr/bin/env python3
"""A reverse proxy in front of one side, the same for both: it forwards every request to the side's own port with
`Host: babybuddy.test`, as a deployment behind a proxy with one public name does. The original builds absolute URLs
(the API root, the `next` and `previous` links of a list) from the Host header, so without this the two sides would
name their own different ports in every such URL.

usage: hostproxy.py <listen-port> <backend-port> [host]     (standard library only)
"""

import http.client
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LISTEN, BACKEND = int(sys.argv[1]), int(sys.argv[2])
HOST = sys.argv[3] if len(sys.argv) > 3 else "babybuddy.test"
HOP = {"connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade", "te", "trailer"}


class Proxy(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _forward(self):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP and k.lower() != "host"}
        headers["Host"] = HOST
        # A side that is (re)starting refuses connections for a moment: wait for it (up to 90 s) instead of
        # answering 502, so "any answer means ready" stays true for the judge.
        deadline = time.monotonic() + 90
        while True:
            conn = http.client.HTTPConnection("127.0.0.1", BACKEND, timeout=60)
            try:
                conn.request(self.command, self.path, body=body, headers=headers)
                res = conn.getresponse()
                data = res.read()
                break
            except ConnectionRefusedError:
                if time.monotonic() > deadline:
                    self.send_response(502)
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                time.sleep(0.2)
            except OSError:
                self.send_response(502)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            finally:
                conn.close()
        self.send_response_only(res.status, res.reason)
        for k, v in res.getheaders():
            if k.lower() in HOP or k.lower() == "content-length":
                continue
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = do_OPTIONS = do_TRACE = _forward

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer.allow_reuse_address = True
    ThreadingHTTPServer(("127.0.0.1", LISTEN), Proxy).serve_forever()
