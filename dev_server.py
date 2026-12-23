#!/usr/bin/env python3
"""
Servidor local de desenvolvimento e verificação para o Caderno Docente.
Serve os ficheiros estáticos da PWA e emula exatamente /.netlify/functions/sync
para testar encriptação ponta-a-ponta, palavra-passe e sincronização online/offline.
"""
import http.server
import json
import os
import sys
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(ROOT, 'public')
VAULT_FILE = os.path.join(ROOT, '.local_dev_vault.json')


def load_vault():
    if not os.path.exists(VAULT_FILE):
        return None
    try:
        with open(VAULT_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None


def save_vault(data):
    with open(VAULT_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)


class CadernoHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def _send_json(self, data, status=200):
        payload = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == '/.netlify/functions/sync':
            qs = parse_qs(parsed.query)
            existing = load_vault()
            if qs.get('status') == ['1']:
                return self._send_json({
                    'available': True,
                    'initialized': existing is not None,
                    'revision': (existing or {}).get('revision', 0),
                    'updatedAt': (existing or {}).get('updatedAt')
                })
            if not existing:
                return self._send_json({'initialized': False, 'revision': 0, 'envelope': None})
            auth = self.headers.get('X-Vault-Auth', '')
            if not auth or auth != existing.get('authHash'):
                return self._send_json({'error': 'unauthorized', 'message': 'Palavra-passe inválida.'}, 401)
            return self._send_json({
                'initialized': True,
                'revision': existing.get('revision', 1),
                'updatedAt': existing.get('updatedAt'),
                'envelope': existing.get('envelope')
            })
        return super().do_GET()

    def do_PUT(self):
        return self._handle_write()

    def do_POST(self):
        return self._handle_write()

    def _handle_write(self):
        parsed = urlparse(self.path)
        if parsed.path != '/.netlify/functions/sync':
            return self._send_json({'error': 'not_found'}, 404)
        length = int(self.headers.get('Content-Length', '0'))
        raw = self.rfile.read(length)
        try:
            body = json.loads(raw.decode('utf-8'))
        except Exception:
            return self._send_json({'error': 'bad_request'}, 400)

        if not body.get('envelope') or not body.get('authHash'):
            return self._send_json({'error': 'missing_fields'}, 400)

        existing = load_vault()
        auth = self.headers.get('X-Vault-Auth', '')
        if existing:
            provided = auth or body.get('currentAuthHash') or body.get('authHash')
            if provided != existing.get('authHash'):
                return self._send_json({'error': 'unauthorized', 'message': 'Palavra-passe inválida.'}, 401)
            base_rev = body.get('baseRevision')
            if isinstance(base_rev, int) and not body.get('force') and existing.get('revision', 0) > base_rev:
                return self._send_json({
                    'error': 'conflict',
                    'serverRevision': existing.get('revision', 0),
                    'updatedAt': existing.get('updatedAt'),
                    'envelope': existing.get('envelope')
                }, 409)

        next_rev = (existing.get('revision', 0) if existing else 0) + 1
        rec = {
            'authHash': body['authHash'],
            'revision': next_rev,
            'updatedAt': datetime.now(timezone.utc).isoformat(),
            'envelope': body['envelope']
        }
        save_vault(rec)
        return self._send_json({'ok': True, 'revision': next_rev, 'updatedAt': rec['updatedAt']})


if __name__ == '__main__':
    print(f'Caderno Docente local server: http://127.0.0.1:{PORT}')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), CadernoHandler).serve_forever()
