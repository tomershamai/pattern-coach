"""Run the app on this computer: python serve.py, then open http://localhost:8000"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import functools, os
class H(SimpleHTTPRequestHandler):
    # Windows sometimes reports the wrong type for these, which stops the app loading.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json'}
print('Open http://localhost:8000 (Ctrl+C to stop)')
ThreadingHTTPServer(('127.0.0.1', 8000), functools.partial(H, directory=os.path.dirname(os.path.abspath(__file__)))).serve_forever()
