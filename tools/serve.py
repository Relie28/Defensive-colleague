"""Build and serve the newsletter locally, or on your Wi-Fi with --lan.

Usage:   python3 tools/serve.py
         python3 tools/serve.py --lan
Then open http://localhost:8000. Press Ctrl+C to stop.

By default, it only accepts connections from this computer and tells the browser
not to keep old copies, so a refresh always shows your latest change.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket

from build import main as build_site

PORT = 8000
PROJECT = Path(__file__).resolve().parent.parent
SITE = PROJECT / "dist"


def get_lan_ip():
    """Find the address the operating system would use for an outgoing connection."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as route_probe:
        route_probe.connect(("192.0.2.1", 1))
        return route_probe.getsockname()[0]


class Handler(SimpleHTTPRequestHandler):
    # Some computers label .js files wrongly, and browsers then refuse to run them.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".json": "application/json",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--lan",
        action="store_true",
        help="allow other devices on your local network to connect",
    )
    args = parser.parse_args()

    build_site()
    host = "0.0.0.0" if args.lan else "127.0.0.1"
    server = ThreadingHTTPServer((host, PORT), partial(Handler, directory=str(SITE)))
    print(f"Colleague Newsletter Maker is running at http://localhost:{PORT}  (Ctrl+C to stop)")
    if args.lan:
        try:
            print(f"Phone: http://{get_lan_ip()}:{PORT}")
        except OSError:
            print(f"Phone: http://<this-computer's-Wi-Fi-IP>:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
