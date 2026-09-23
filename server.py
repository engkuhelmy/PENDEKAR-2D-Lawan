import http.server
import socketserver
import json
import sqlite3
import os
import urllib.parse
import mimetypes

PORT = 80
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'PENDEKAR.db')

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    c.execute('''
        CREATE TABLE IF NOT EXISTS matches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player1 TEXT NOT NULL,
            player2 TEXT NOT NULL,
            char1 TEXT NOT NULL,
            char2 TEXT NOT NULL,
            winner TEXT NOT NULL,
            score1 INTEGER NOT NULL,
            score2 INTEGER NOT NULL,
            played_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

init_db()

MOBILE_KEYWORDS = ['Mobile', 'Android', 'iPhone', 'iPad', 'Windows Phone', 'BlackBerry', 'Opera Mini', 'Opera Mobi']

def is_mobile(user_agent):
    if not user_agent:
        return False
    return any(k.lower() in user_agent.lower() for k in MOBILE_KEYWORDS)

def strip_php(file_path):
    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
        content = f.read()
    # If file starts with <?php ... ?>, strip the initial PHP block
    if content.startswith('<?php'):
        end_idx = content.find('?>')
        if end_idx != -1:
            content = content[end_idx + 2:].lstrip()
    return content

class PendekarHandler(http.server.BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_HEAD(self):
        self.do_GET(head_only=True)

    def do_GET(self, head_only=False):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        # Handle API
        if path.endswith('api.php'):
            self.handle_api(query, None)
            return

        # Handle root / index
        user_agent = self.headers.get('User-Agent', '')
        if path in ['/', '/index.html', '/index.php']:
            if is_mobile(user_agent):
                self.serve_mobile(head_only)
            else:
                self.serve_file(os.path.join(BASE_DIR, 'index.html'), head_only)
            return

        if path in ['/mobile', '/mobile.php', '/mobile.html']:
            self.serve_mobile(head_only)
            return

        # Serve static file
        rel_path = urllib.parse.unquote(path.lstrip('/'))
        file_path = os.path.join(BASE_DIR, rel_path)
        if os.path.isfile(file_path):
            self.serve_file(file_path, head_only)
        else:
            self.send_error(404, "File not found")

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path.endswith('api.php'):
            content_len = int(self.headers.get('Content-Length', 0))
            post_body = self.rfile.read(content_len) if content_len > 0 else b''
            try:
                data = json.loads(post_body.decode('utf-8'))
            except Exception:
                data = {}
            self.handle_api(query, data)
            return

        self.send_error(404, "Not Found")

    def serve_mobile(self, head_only=False):
        mobile_path = os.path.join(BASE_DIR, 'mobile.php')
        if os.path.exists(mobile_path):
            html = strip_php(mobile_path)
            content_bytes = html.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(content_bytes)))
            self.end_headers()
            if not head_only:
                self.wfile.write(content_bytes)
        else:
            self.serve_file(os.path.join(BASE_DIR, 'index.html'), head_only)

    def serve_file(self, file_path, head_only=False):
        mime_type, _ = mimetypes.guess_type(file_path)
        if not mime_type:
            mime_type = 'application/octet-stream'

        try:
            with open(file_path, 'rb') as f:
                content = f.read()
            self.send_response(200)
            self.send_header('Content-Type', mime_type)
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            if not head_only:
                self.wfile.write(content)
        except Exception as e:
            self.send_error(500, f"Internal Error: {e}")

    def handle_api(self, query, post_data):
        action = query.get('action', [''])[0]
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()

        res = {"success": False, "error": "Aksi tidak sah."}
        try:
            conn = sqlite3.connect(DB_PATH)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()

            if action == 'register':
                if not post_data:
                    res = {"success": False, "error": "Kaedah HTTP tidak dibenarkan."}
                else:
                    name = (post_data.get('name') or '').strip()
                    if not name:
                        res = {"success": False, "error": "Nama tidak boleh kosong."}
                    elif len(name) < 2 or len(name) > 20:
                        res = {"success": False, "error": "Nama mestilah antara 2 hingga 20 aksara."}
                    else:
                        c.execute("SELECT id FROM players WHERE name = ?", (name,))
                        player = c.fetchone()
                        if player:
                            res = {"success": True, "message": f"Selamat kembali, Pendekar {name}!"}
                        else:
                            c.execute("INSERT INTO players (name) VALUES (?)", (name,))
                            conn.commit()
                            res = {"success": True, "message": f"Pendaftaran berjaya. Selamat datang, Pendekar {name}!"}

            elif action == 'save_match':
                if not post_data:
                    res = {"success": False, "error": "Kaedah HTTP tidak dibenarkan."}
                else:
                    p1 = (post_data.get('player1') or '').strip()
                    p2 = (post_data.get('player2') or '').strip()
                    c1 = (post_data.get('char1') or '').strip()
                    c2 = (post_data.get('char2') or '').strip()
                    winner = (post_data.get('winner') or '').strip()
                    s1 = int(post_data.get('score1') or 0)
                    s2 = int(post_data.get('score2') or 0)

                    if not p1 or not p2 or not c1 or not c2 or not winner:
                        res = {"success": False, "error": "Data perlawanan tidak lengkap."}
                    else:
                        for p in [p1, p2]:
                            if p.lower() not in ['cpu', 'computer']:
                                c.execute("INSERT OR IGNORE INTO players (name) VALUES (?)", (p,))
                        c.execute("""
                            INSERT INTO matches (player1, player2, char1, char2, winner, score1, score2)
                            VALUES (?, ?, ?, ?, ?, ?, ?)
                        """, (p1, p2, c1, c2, winner, s1, s2))
                        conn.commit()
                        res = {"success": True, "message": "Rekod perlawanan berjaya disimpan!"}

            elif action == 'leaderboard':
                c.execute("""
                    SELECT 
                        name,
                        (SELECT COUNT(*) FROM matches WHERE winner = name) as wins,
                        (SELECT COUNT(*) FROM matches WHERE (player1 = name OR player2 = name) AND winner != name) as losses,
                        (SELECT COUNT(*) FROM matches WHERE player1 = name OR player2 = name) as total_matches
                    FROM players
                    WHERE name != 'CPU'
                    ORDER BY wins DESC, total_matches ASC
                    LIMIT 10
                """)
                rows = [dict(r) for r in c.fetchall()]
                res = {"success": True, "leaderboard": rows}

            conn.close()
        except Exception as e:
            res = {"success": False, "error": str(e)}

        self.wfile.write(json.dumps(res).encode('utf-8'))

if __name__ == '__main__':
    # Allow address reuse
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), PendekarHandler) as httpd:
        print(f"PENDEKAR Server running on http://localhost:{PORT}")
        httpd.serve_forever()
