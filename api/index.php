<?php
/* Transcity API v1.4 - the small backend behind transcity.in/app, on Hostinger (PHP + SQLite, no other services).
 *
 * Every visitor gets a random id on their own phone (tc.vid). Visitors may read and write only their own documents
 * (profile, analytics, city vote) by that id. Lists, switches and ads are written only with the admin key; the key itself
 * is never stored here, only its SHA-256 hash (ADMIN_KEY_SHA256 below), so this file can live in a public repository.
 *
 *   GET  /api/whoami                      {admin: bool}
 *   GET  /api/config                      public    PUT  /api/config           admin
 *   GET  /api/ads                         public    PUT|DELETE /api/ads/{id}   admin
 *   GET  /api/cityreq                     public, ids and cities only (each person may request several cities)          GET|PUT /api/cityreq/{vid}   own   DELETE admin
 *   GET  /api/analytics                   admin     GET|PUT /api/analytics/{vid}   own   DELETE admin
 *   GET  /api/profiles                    admin     GET|PUT|DELETE /api/profiles/{vid}   own   DELETE {id} admin
 *
 * Storage: one SQLite file outside the public web folder (../../transcity-data/transcity.sqlite from this file).
 */
declare(strict_types=1);

const ADMIN_KEY_SHA256 = '876a8017b4a3131d242a33b58c3858162d0e964a609b4d69ec73165851fa20b2';
const MAX_BODY = 600000;           // bytes; the analytics document is the largest
const WRITES_PER_MINUTE = 90;      // per IP address

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

// v1.4.3: a person may request several cities. Older documents hold one {city, state}; both read as a list.
function city_list(array $d): array {
    $src = isset($d['cities']) && is_array($d['cities']) ? $d['cities'] : ((isset($d['city']) && $d['city'] !== '') ? [['city' => $d['city'], 'state' => $d['state'] ?? '']] : []);
    $out = []; $seen = [];
    foreach ($src as $c) {
        if (!is_array($c)) continue;
        $city = trim(mb_substr((string)($c['city'] ?? ''), 0, 60)); if ($city === '') continue;
        $k = mb_strtolower($city); if (isset($seen[$k])) continue; $seen[$k] = 1;
        $out[] = ['city' => $city, 'state' => trim(mb_substr((string)($c['state'] ?? ''), 0, 60))];
        if (count($out) >= 25) break;
    }
    return $out;
}

function out(int $code, $body = null): void {
    http_response_code($code);
    if ($code === 204) exit;
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $dirs = [dirname(__DIR__, 2) . '/transcity-data', __DIR__ . '/.data'];
    $dir = null;
    foreach ($dirs as $d) {
        if ((is_dir($d) || @mkdir($d, 0700, true)) && is_writable($d)) { $dir = $d; break; }
    }
    if (!$dir) out(500, ['error' => 'storage_unavailable']);
    if ($dir === __DIR__ . '/.data' && !file_exists($dir . '/.htaccess')) @file_put_contents($dir . '/.htaccess', "Require all denied\n");
    $pdo = new PDO('sqlite:' . $dir . '/transcity.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (col, id))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS hits (ip TEXT NOT NULL, minute INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (ip, minute))');
    return $pdo;
}

function is_admin(): bool {
    $k = $_SERVER['HTTP_X_ADMIN_KEY'] ?? '';
    return $k !== '' && strlen($k) < 200 && hash_equals(ADMIN_KEY_SHA256, hash('sha256', $k));
}

function throttle(): void {
    $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? '?'), 0, 64);
    $m = intdiv(time(), 60);
    $d = db();
    $d->prepare('INSERT INTO hits (ip, minute, n) VALUES (?, ?, 1) ON CONFLICT(ip, minute) DO UPDATE SET n = n + 1')->execute([$ip, $m]);
    $s = $d->prepare('SELECT n FROM hits WHERE ip = ? AND minute = ?'); $s->execute([$ip, $m]);
    if ((int)$s->fetchColumn() > WRITES_PER_MINUTE) out(429, ['error' => 'slow_down']);
    if (random_int(1, 200) === 1) $d->prepare('DELETE FROM hits WHERE minute < ?')->execute([$m - 5]);
}

function body(): array {
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
    if ($raw === false || strlen($raw) > MAX_BODY) out(413, ['error' => 'too_large']);
    $j = json_decode($raw, true);
    if (!is_array($j)) out(400, ['error' => 'bad_json']);
    return $j;
}

function get_doc(string $col, string $id): ?array {
    $s = db()->prepare('SELECT data FROM docs WHERE col = ? AND id = ?'); $s->execute([$col, $id]);
    $r = $s->fetchColumn();
    return $r === false ? null : json_decode((string)$r, true);
}
function put_doc(string $col, string $id, array $data): void {
    db()->prepare('INSERT INTO docs (col, id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
        ->execute([$col, $id, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), gmdate('c')]);
}
function del_doc(string $col, string $id): void { db()->prepare('DELETE FROM docs WHERE col = ? AND id = ?')->execute([$col, $id]); }
function list_docs(string $col): array {
    $s = db()->prepare('SELECT id, data FROM docs WHERE col = ? ORDER BY updated_at DESC LIMIT 20000'); $s->execute([$col]);
    $outp = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $d = json_decode((string)$r['data'], true); if (is_array($d)) { $d['_id'] = $r['id']; $outp[] = $d; } }
    return $outp;
}

// ---- route
$path = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = preg_replace('#^.*?/api#', '', $path, 1);
$parts = array_values(array_filter(explode('/', trim((string)$path, '/')), 'strlen'));
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$col = $parts[0] ?? '';
$id = $parts[1] ?? null;
if (count($parts) > 2) out(404, ['error' => 'not_found']);
if ($id !== null && !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) out(400, ['error' => 'bad_id']);
$vidOk = fn($v) => (bool)preg_match('/^v[a-z0-9]{12,40}$/', (string)$v);
$admin = is_admin();
if ($method !== 'GET') throttle();

try {
    switch ($col) {
        case 'whoami':
            out(200, ['admin' => $admin]);

        case 'config':
            if ($id !== null) out(404, ['error' => 'not_found']);
            if ($method === 'GET') { $c = get_doc('config', 'app'); $c ? out(200, $c) : out(404, ['error' => 'not_found']); }
            if ($method === 'PUT') { if (!$admin) out(403, ['error' => 'admin_only']); $b = body(); $b['updatedAt'] = gmdate('c'); put_doc('config', 'app', $b); out(200, $b); }
            break;

        case 'ads':
            if ($id === null && $method === 'GET') out(200, list_docs('ads'));
            if ($id !== null && $method === 'PUT') { if (!$admin) out(403, ['error' => 'admin_only']); $b = body(); put_doc('ads', $id, $b); out(200, $b); }
            if ($id !== null && $method === 'DELETE') { if (!$admin) out(403, ['error' => 'admin_only']); del_doc('ads', $id); out(204); }
            break;

        case 'cityreq':
            if ($id === null && $method === 'GET') out(200, array_map(fn($d) => ['_id' => $d['_id'], 'cities' => city_list($d), 'city' => (string)($d['city'] ?? ''), 'state' => (string)($d['state'] ?? ''), 'at' => $d['at'] ?? null], list_docs('cityreq')));
            if ($id !== null && $method === 'GET') { $d = get_doc('cityreq', $id); $d ? out(200, $d) : out(404, ['error' => 'not_found']); }
            if ($id !== null && $method === 'PUT') { if (!$vidOk($id)) out(400, ['error' => 'bad_id']); $b = body(); $L = city_list($b); if (!$L) { del_doc('cityreq', $id); out(200, ['ok' => true, 'cities' => []]); } put_doc('cityreq', $id, ['cities' => $L, 'city' => $L[0]['city'], 'state' => $L[0]['state'], 'at' => gmdate('c')]); out(200, ['ok' => true]); }
            if ($id !== null && $method === 'DELETE') { if (!$admin) out(403, ['error' => 'admin_only']); del_doc('cityreq', $id); out(204); }
            break;

        case 'analytics':
            if ($id === null && $method === 'GET') { if (!$admin) out(403, ['error' => 'admin_only']); out(200, list_docs('analytics')); }
            if ($id !== null && $method === 'GET') { if (!$admin && !$vidOk($id)) out(400, ['error' => 'bad_id']); $d = get_doc('analytics', $id); $d ? out(200, $d) : out(404, ['error' => 'not_found']); }
            if ($id !== null && $method === 'PUT') { if (!$vidOk($id)) out(400, ['error' => 'bad_id']); $b = body(); put_doc('analytics', $id, $b); out(200, ['ok' => true]); }
            if ($id !== null && $method === 'DELETE') { if (!$admin) out(403, ['error' => 'admin_only']); del_doc('analytics', $id); out(204); }
            break;

        case 'profiles':
            if ($id === null && $method === 'GET') { if (!$admin) out(403, ['error' => 'admin_only']); out(200, list_docs('profiles')); }
            if ($id !== null && $method === 'GET') { if (!$admin && !$vidOk($id)) out(400, ['error' => 'bad_id']); $d = get_doc('profiles', $id); $d ? out(200, $d) : out(404, ['error' => 'not_found']); }
            if ($id !== null && $method === 'PUT') {
                if (!$vidOk($id)) out(400, ['error' => 'bad_id']);
                $b = body();
                $name = trim(mb_substr((string)($b['name'] ?? ''), 0, 60));
                $mobile = (string)($b['mobile'] ?? '');
                if ($name === '' || !preg_match('/^\+91[6-9]\d{9}$/', $mobile)) out(422, ['error' => 'name_and_mobile_required']);
                $b['name'] = $name; $b['station'] = mb_substr((string)($b['station'] ?? ''), 0, 80);
                $old = get_doc('profiles', $id);
                $b['createdAt'] = $old['createdAt'] ?? ($b['createdAt'] ?? gmdate('c'));
                put_doc('profiles', $id, $b); out(200, ['ok' => true]);
            }
            if ($id !== null && $method === 'DELETE') { if (!$admin && !$vidOk($id)) out(400, ['error' => 'bad_id']); del_doc('profiles', $id); out(204); }
            break;
    }
    out(404, ['error' => 'not_found']);
} catch (Throwable $e) {
    error_log('transcity api: ' . $e->getMessage());
    out(500, ['error' => 'server_error']);
}
