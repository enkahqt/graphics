<?php
// F18 HQ – gemeinsame Funktionen (Datenbank, Anmeldung)
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

const HQ_COLS = ['clubs', 'projects', 'tasks', 'settings', 'angebote', 'rechnungen', 'abos', 'docs', 'zeiten', 'shootings', 'freigaben'];
const HQ_COLORS = ['#1E5E4B', '#B8975A', '#579BFC', '#A25DDC', '#E2445C', '#00A38B', '#FDAB3D', '#225091'];

function hq_config(): array {
    static $c = null;
    if ($c === null) {
        $c = require __DIR__ . '/config.php';
        // Auf dem Server (Docker) können Werte per Umgebungsvariable gesetzt werden
        foreach (['EINRICHTUNGS_CODE', 'DATEN_ORDNER'] as $k) { $v = getenv('HQ_' . $k); if ($v !== false && $v !== '') $c[$k] = $v; }
    }
    return $c;
}

function hq_data_dir(): string {
    $d = trim((string)(hq_config()['DATEN_ORDNER'] ?? ''));
    if ($d === '') $d = __DIR__ . '/data';
    if (!is_dir($d)) @mkdir($d, 0750, true);
    return rtrim($d, '/');
}

function hq_db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . hq_data_dir() . '/hq.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT, rev INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, updated TEXT, by_user TEXT, PRIMARY KEY (col, id))');
    $pdo->exec('CREATE INDEX IF NOT EXISTS docs_rev ON docs(rev)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, hash TEXT NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS logins (ip TEXT, t INTEGER)');
    // Benutzer-Tabelle erweitern (E-Mail-Login, Rollen, mehrere Benutzer)
    $cols = array_column($pdo->query('PRAGMA table_info(users)')->fetchAll(), 'name');
    $add = ['sv' => 'INTEGER NOT NULL DEFAULT 0', 'email' => 'TEXT', 'role' => "TEXT NOT NULL DEFAULT 'member'", 'color' => 'TEXT', 'active' => 'INTEGER NOT NULL DEFAULT 1', 'must_change' => 'INTEGER NOT NULL DEFAULT 0', 'created' => 'TEXT'];
    $migrated = false;
    foreach ($add as $c => $def) if (!in_array($c, $cols, true)) { $pdo->exec("ALTER TABLE users ADD COLUMN $c $def"); $migrated = true; }
    if ($migrated && !in_array('role', $cols, true)) {
        // Bisherige Zugänge (Nico, Dina) werden Admins und behalten ihre Farbe
        $pdo->exec("UPDATE users SET role = 'admin'");
        $pdo->exec("UPDATE users SET color = '#1E5E4B' WHERE id = 'nico' AND color IS NULL");
        $pdo->exec("UPDATE users SET color = '#B8975A' WHERE id = 'dina' AND color IS NULL");
    }
    $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email)');
    // Passwort vergessen: nur der Hash des Einmal-Links wird gespeichert
    $pdo->exec('CREATE TABLE IF NOT EXISTS resets (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL)');
    // GoBD: unveränderbares Änderungsprotokoll und Beleg-Archiv (nur Einfügen, kein Ändern oder Löschen)
    $pdo->exec('CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT NOT NULL, user TEXT, col TEXT NOT NULL, docid TEXT NOT NULL, mode TEXT NOT NULL, rev INTEGER, data TEXT)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS audit_doc ON audit(col, docid)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS archiv (id INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT NOT NULL, user TEXT, art TEXT NOT NULL, col TEXT NOT NULL, docid TEXT NOT NULL, nr TEXT, datei TEXT NOT NULL, sha256 TEXT NOT NULL, xmldatei TEXT, xmlsha256 TEXT, json TEXT NOT NULL)');
    foreach (['audit', 'archiv'] as $tb) {
        $pdo->exec("CREATE TRIGGER IF NOT EXISTS {$tb}_no_update BEFORE UPDATE ON $tb BEGIN SELECT RAISE(ABORT, 'GoBD: Eintraege sind unveraenderbar'); END");
        $pdo->exec("CREATE TRIGGER IF NOT EXISTS {$tb}_no_delete BEFORE DELETE ON $tb BEGIN SELECT RAISE(ABORT, 'GoBD: Eintraege sind unveraenderbar'); END");
    }
    return $pdo;
}

function hq_has_users(): bool {
    return (int)hq_db()->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;
}

function hq_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $days = (int)(hq_config()['ANGEMELDET_TAGE'] ?? 30);
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('f18hq');
    session_set_cookie_params(['lifetime' => $days * 86400, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
    ini_set('session.gc_maxlifetime', (string)($days * 86400));
    $sd = hq_data_dir() . '/sessions';
    if (!is_dir($sd)) @mkdir($sd, 0700, true);
    if (is_dir($sd) && is_writable($sd)) session_save_path($sd);
    session_start();
}

function hq_user_row(?string $id = null): ?array {
    $fromSession = false;
    if ($id === null) { hq_session(); $id = $_SESSION['u'] ?? null; if (!$id) return null; $fromSession = true; }
    $s = hq_db()->prepare('SELECT id, name, email, role, color, active, must_change, sv FROM users WHERE id = ?');
    $s->execute([$id]);
    $r = $s->fetch();
    if (!$r || (int)$r['active'] !== 1) return null;
    // Nach dem Zurücksetzen des Passworts sind alte Anmeldungen ungültig
    if ($fromSession && (int)($_SESSION['sv'] ?? 0) !== (int)$r['sv']) return null;
    return $r;
}

function hq_user(): ?string { $r = hq_user_row(); return $r ? (string)$r['id'] : null; }

function hq_is_admin(): bool { $r = hq_user_row(); return $r && $r['role'] === 'admin'; }

function hq_users_public(): array {
    $out = [];
    foreach (hq_db()->query('SELECT id, name, email, role, color, active FROM users ORDER BY active DESC, name') as $r) {
        $out[] = ['id' => $r['id'], 'name' => (string)$r['name'], 'email' => $r['email'], 'role' => $r['role'], 'color' => $r['color'] ?: HQ_COLORS[0], 'active' => (int)$r['active'] === 1];
    }
    return $out;
}

function hq_norm_email(string $e): string { return strtolower(trim($e)); }
function hq_valid_email(string $e): bool { return (bool)filter_var($e, FILTER_VALIDATE_EMAIL) && strlen($e) <= 190; }

function hq_new_user_id(string $name): string {
    $base = preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name) ?: 'nutzer'));
    $base = trim((string)$base, '-') ?: 'nutzer';
    $base = substr($base, 0, 30);
    $id = $base; $n = 2;
    $s = hq_db()->prepare('SELECT 1 FROM users WHERE id = ?');
    while (true) { $s->execute([$id]); if (!$s->fetchColumn()) return $id; $id = $base . '-' . $n++; }
}

function hq_create_user(string $name, string $email, string $pass, string $role, bool $mustChange): string {
    $db = hq_db();
    $email = hq_norm_email($email);
    $s = $db->prepare('SELECT 1 FROM users WHERE email = ?'); $s->execute([$email]);
    if ($s->fetchColumn()) throw new RuntimeException('email_taken');
    $id = hq_new_user_id($name);
    $count = (int)$db->query('SELECT COUNT(*) FROM users')->fetchColumn();
    $db->prepare('INSERT INTO users (id, name, email, hash, role, color, active, must_change, created) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)')
       ->execute([$id, $name, $email, password_hash($pass, PASSWORD_DEFAULT), $role === 'admin' ? 'admin' : 'member', HQ_COLORS[$count % count(HQ_COLORS)], $mustChange ? 1 : 0, gmdate('c')]);
    return $id;
}

function hq_ip(): string {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    // Hinter dem eigenen Proxy (privates Netz) die echte Adresse aus X-Forwarded-For nehmen
    if ($ip !== '' && !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
        $xff = trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))[0]);
        if (filter_var($xff, FILTER_VALIDATE_IP)) $ip = $xff;
    }
    return substr($ip, 0, 64);
}

function hq_too_many_logins(): bool {
    $db = hq_db();
    $db->prepare('DELETE FROM logins WHERE t < ?')->execute([time() - 900]);
    $s = $db->prepare('SELECT COUNT(*) FROM logins WHERE ip = ?');
    $s->execute([hq_ip()]);
    return (int)$s->fetchColumn() >= 8;
}

function hq_login(string $login, string $pass): bool {
    if (hq_too_many_logins()) return false;
    $login = trim($login);
    // Anmeldung per E-Mail; ältere Zugänge ohne E-Mail zusätzlich über den Kurznamen (z. B. „nico“)
    $s = hq_db()->prepare('SELECT id, hash, sv FROM users WHERE active = 1 AND (email = ? OR (email IS NULL AND id = ?))');
    $s->execute([hq_norm_email($login), strtolower($login)]);
    $row = $s->fetch();
    if ($row && password_verify($pass, (string)$row['hash'])) {
        hq_session();
        session_regenerate_id(true);
        $_SESSION['u'] = (string)$row['id'];
        $_SESSION['sv'] = (int)$row['sv'];
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        return true;
    }
    hq_db()->prepare('INSERT INTO logins (ip, t) VALUES (?, ?)')->execute([hq_ip(), time()]);
    usleep(600000);
    return false;
}

function hq_base_url(): string { return rtrim((string)(hq_config()['BASIS_URL'] ?? 'https://hq.f18studio.de'), '/'); }

/** Einmal-Link zum Zurücksetzen anlegen (60 Minuten gültig). Gibt den Link zurück oder null, wenn es den Zugang nicht gibt. */
function hq_reset_create(string $email): ?array {
    $db = hq_db();
    $s = $db->prepare('SELECT id, name, email FROM users WHERE active = 1 AND email = ?'); $s->execute([hq_norm_email($email)]);
    $u = $s->fetch(); if (!$u) return null;
    $db->prepare('DELETE FROM resets WHERE exp < ? OR uid = ?')->execute([time(), $u['id']]);
    $tok = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    $db->prepare('INSERT INTO resets (hash, uid, exp) VALUES (?, ?, ?)')->execute([hash('sha256', $tok), $u['id'], time() + 3600]);
    return ['user' => $u, 'link' => hq_base_url() . '/?reset=' . $tok];
}
function hq_reset_user(string $tok): ?string {
    $s = hq_db()->prepare('SELECT uid FROM resets WHERE hash = ? AND exp >= ?'); $s->execute([hash('sha256', $tok), time()]);
    $id = $s->fetchColumn(); return $id ? (string)$id : null;
}
function hq_reset_finish(string $tok, string $pass): bool {
    $db = hq_db(); $db->beginTransaction();
    $id = hq_reset_user($tok);
    if (!$id) { $db->rollBack(); return false; }
    $db->prepare('UPDATE users SET hash = ?, must_change = 0, sv = sv + 1 WHERE id = ?')->execute([password_hash($pass, PASSWORD_DEFAULT), $id]);
    $db->prepare('DELETE FROM resets WHERE uid = ?')->execute([$id]);
    $db->commit(); return true;
}

function hq_csrf(): string {
    hq_session();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}

function hq_rev_next(PDO $db): int {
    $db->exec("INSERT OR IGNORE INTO meta (k, v) VALUES ('rev', '0')");
    $db->exec("UPDATE meta SET v = CAST(v AS INTEGER) + 1 WHERE k = 'rev'");
    return (int)$db->query("SELECT v FROM meta WHERE k = 'rev'")->fetchColumn();
}

function hq_merge(array $a, array $b): array {
    foreach ($b as $k => $v) {
        $isObj = is_array($v) && $v !== [] && !array_is_list($v);
        if ($isObj && isset($a[$k]) && is_array($a[$k]) && ($a[$k] === [] || !array_is_list($a[$k]))) $a[$k] = hq_merge($a[$k], $v);
        else $a[$k] = $v;
    }
    return $a;
}

function hq_valid_id(string $s): bool { return (bool)preg_match('/^[A-Za-z0-9_\-.~:@+]{1,200}$/', $s) && $s !== '.' && $s !== '..'; }

// Regeln für festgeschriebene Belege (GoBD): gestellte Rechnungen und gesendete Angebote sind nicht mehr änderbar.
const HQ_RECHNUNG_FREI = ['bezahltAm', 'zahlungsNotiz'];
const HQ_ANGEBOT_FREI = ['grund', 'angenommenAm', 'abgelehntAm'];
const HQ_SERVER_FELDER = ['nr', 'firma', 'summen', 'archivId', 'gestelltAm', 'gestelltVon', 'stornoId', 'stornoNr', 'gesendetAm', 'archivIds'];

function hq_fin_guard(string $col, string $mode, ?array $cur, ?array $data): void {
    if (!in_array($col, ['rechnungen', 'angebote'], true)) return;
    $st = $cur['status'] ?? null;
    $locked = $cur !== null && $st !== null && $st !== 'entwurf';
    $field = $mode === 'push' ? (string)($data['field'] ?? '') : '';
    if ($mode === 'push') {
        if ($locked && !in_array($field, ['verlauf'], true)) throw new RuntimeException('locked');
        if (isset($data['also']) && is_array($data['also'])) { foreach (array_keys($data['also']) as $k) if (in_array($k, HQ_SERVER_FELDER, true) || $k === 'status' || $locked) throw new RuntimeException('locked'); }
        return;
    }
    if ($mode === 'delete') { if ($locked) throw new RuntimeException('locked'); return; }
    $data = $data ?? [];
    foreach (HQ_SERVER_FELDER as $k) {
        if ($k === 'nr' && $col === 'angebote' && !$locked && (!$cur || empty($cur['nr']))) continue; // Angebotsnummer wird beim Anlegen vergeben
        if (array_key_exists($k, $data) && (!$cur || ($cur[$k] ?? null) !== $data[$k])) throw new RuntimeException('locked');
    }
    if (!$locked) {
        // Entwürfe: frei bearbeitbar, aber festschreiben geht nur über den Server
        if (isset($data['status']) && $data['status'] !== 'entwurf') throw new RuntimeException('locked');
        if ($mode === 'set' && $cur !== null && $st !== null && $st !== 'entwurf') throw new RuntimeException('locked');
        return;
    }
    if ($mode === 'set') throw new RuntimeException('locked');
    if ($col === 'rechnungen') {
        foreach ($data as $k => $v) {
            if ($k === 'status') { $ok = ($st === 'gestellt' && $v === 'bezahlt') || ($st === 'bezahlt' && $v === 'gestellt') || $v === $st; if (!$ok) throw new RuntimeException('locked'); continue; }
            if (!in_array($k, HQ_RECHNUNG_FREI, true)) throw new RuntimeException('locked');
        }
    } else {
        foreach ($data as $k => $v) {
            if ($k === 'status') { $ok = ($st === 'gesendet' && in_array($v, ['angenommen', 'abgelehnt'], true)) || $v === $st; if (!$ok) throw new RuntimeException('locked'); continue; }
            if (!in_array($k, HQ_ANGEBOT_FREI, true)) throw new RuntimeException('locked');
        }
    }
}

// Schreibt ein Dokument innerhalb einer laufenden Transaktion; jede Änderung landet zusätzlich im unveränderbaren Protokoll.
function hq_put_tx(PDO $db, string $col, string $id, ?array $data, string $mode, string $by, bool $internal = false): int {
    $s = $db->prepare('SELECT data, deleted FROM docs WHERE col = ? AND id = ?');
    $s->execute([$col, $id]);
    $row = $s->fetch();
    $cur = ($row && !$row['deleted']) ? (json_decode((string)$row['data'], true) ?: []) : null;
    if (!$internal) hq_fin_guard($col, $mode, $cur, $data);
    if ($mode === 'push') {
        // Eintrag an eine Liste anhängen (z. B. Verlauf, Updates) – ohne dass gleichzeitige Einträge verloren gehen
        if ($cur === null) throw new RuntimeException('not_found');
        $field = (string)($data['field'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_]{1,40}$/', $field)) throw new RuntimeException('bad_field');
        $list = (isset($cur[$field]) && is_array($cur[$field]) && array_is_list($cur[$field])) ? $cur[$field] : [];
        $list[] = $data['item'] ?? null;
        $max = (int)($data['max'] ?? 300);
        if ($max > 0 && count($list) > $max) $list = array_slice($list, -$max);
        $new = $cur; $new[$field] = $list;
        if (isset($data['also']) && is_array($data['also'])) $new = hq_merge($new, $data['also']);
        $data = $new;
    } elseif ($mode === 'update') {
        $data = hq_merge($cur ?? [], $data ?? []);
    }
    $rev = hq_rev_next($db);
    $json = $mode === 'delete' ? null : json_encode($data ?? new stdClass(), JSON_UNESCAPED_UNICODE);
    if ($json !== null && strlen($json) > 262144) throw new RuntimeException('too_large');
    $now = gmdate('c');
    $db->prepare('INSERT INTO docs (col, id, data, rev, deleted, updated, by_user) VALUES (?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, rev = excluded.rev, deleted = excluded.deleted, updated = excluded.updated, by_user = excluded.by_user')
       ->execute([$col, $id, $json, $rev, $mode === 'delete' ? 1 : 0, $now, $by]);
    // Docs werden beim Tippen laufend gespeichert; ihre Historie liegt in den Versionen (docs.php), nicht im Protokoll.
    if ($col !== 'docs' || $mode === 'delete') $db->prepare('INSERT INTO audit (t, user, col, docid, mode, rev, data) VALUES (?, ?, ?, ?, ?, ?, ?)')
       ->execute([$now, $by, $col, $id, $mode, $rev, $mode === 'delete' && $col === 'docs' ? null : $json]);
    return $rev;
}

function hq_put(string $col, string $id, ?array $data, string $mode, string $by, bool $internal = false): int {
    $db = hq_db();
    $db->beginTransaction();
    try { $rev = hq_put_tx($db, $col, $id, $data, $mode, $by, $internal); $db->commit(); return $rev; }
    catch (Throwable $e) { $db->rollBack(); throw $e; }
}

function hq_import_file(string $file): int {
    $j = json_decode((string)file_get_contents($file), true);
    if (!is_array($j)) return 0;
    $n = 0;
    foreach (HQ_COLS as $col) {
        foreach (($j[$col] ?? []) as $id => $data) {
            if (!hq_valid_id((string)$id) || !is_array($data)) continue;
            hq_put($col, (string)$id, $data, 'set', 'import', true);
            $n++;
        }
    }
    return $n;
}

// Import im laufenden Betrieb (Einstellungen → Daten importieren): nur Stammdaten, nie Belege.
// Vorhandene Einträge werden nie überschrieben; alles in einer Transaktion und im Änderungsprotokoll.
const HQ_IMPORT_COLS = ['clubs', 'projects', 'tasks', 'abos', 'settings', 'docs', 'zeiten', 'shootings', 'freigaben'];

function hq_import_run(array $j, string $by, bool $dry): array {
    $res = ['neu' => [], 'vorhanden' => [], 'ungueltig' => 0, 'ignoriert' => []];
    foreach (array_keys($j) as $k) if (!in_array($k, HQ_IMPORT_COLS, true) && $k !== 'exportiert') $res['ignoriert'][] = (string)$k;
    $db = hq_db();
    $chk = $db->prepare('SELECT 1 FROM docs WHERE col = ? AND id = ? AND deleted = 0');
    $todo = [];
    foreach (HQ_IMPORT_COLS as $col) {
        if (!isset($j[$col]) || !is_array($j[$col])) continue;
        foreach ($j[$col] as $id => $data) {
            $id = (string)$id;
            if (!hq_valid_id($id) || !is_array($data) || strlen((string)json_encode($data)) > 262144) { $res['ungueltig']++; continue; }
            $chk->execute([$col, $id]);
            if ($chk->fetchColumn()) { $res['vorhanden'][$col] = ($res['vorhanden'][$col] ?? 0) + 1; continue; }
            $res['neu'][$col] = ($res['neu'][$col] ?? 0) + 1;
            $todo[] = [$col, $id, $data];
        }
    }
    if ($dry || !$todo) return $res;
    @file_put_contents(hq_backup_dir() . '/vor-import-' . date('Y-m-d-His') . '.json', json_encode(hq_export_array(), JSON_UNESCAPED_UNICODE), LOCK_EX);
    $db->beginTransaction();
    try { foreach ($todo as [$col, $id, $data]) hq_put_tx($db, $col, $id, $data, 'set', $by); $db->commit(); }
    catch (Throwable $e) { $db->rollBack(); throw $e; }
    return $res;
}

function hq_export_array(): array {
    $res = ['exportiert' => gmdate('c')];
    foreach (HQ_COLS as $c) $res[$c] = new stdClass();
    foreach (hq_db()->query('SELECT col, id, data FROM docs WHERE deleted = 0 ORDER BY col, id') as $r) {
        if (!is_object($res[$r['col']] ?? null)) continue;
        $res[$r['col']]->{$r['id']} = json_decode((string)$r['data'], true);
    }
    return $res;
}

function hq_backup_dir(): string { $d = hq_data_dir() . '/sicherungen'; if (!is_dir($d)) @mkdir($d, 0750, true); return $d; }

// Einmal pro Tag eine Sicherung im Daten-Ordner ablegen, die letzten 30 behalten
function hq_daily_backup(): bool {
    $today = date('Y-m-d');
    $db = hq_db();
    if ((string)$db->query("SELECT v FROM meta WHERE k = 'last_backup'")->fetchColumn() === $today) return false;
    $db->prepare("INSERT INTO meta (k, v) VALUES ('last_backup', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([$today]);
    $dir = hq_backup_dir();
    @file_put_contents($dir . '/hq-' . $today . '.json', json_encode(hq_export_array(), JSON_UNESCAPED_UNICODE), LOCK_EX);
    if (date('d') === '01' || !glob($dir . '/monatlich/hq-' . date('Y-m') . '*.json')) {
        // Monatssicherung: wird nie automatisch gelöscht (Aufbewahrung)
        @mkdir($dir . '/monatlich', 0750, true);
        @copy($dir . '/hq-' . $today . '.json', $dir . '/monatlich/hq-' . $today . '.json');
    }
    $files = glob($dir . '/hq-*.json') ?: [];
    sort($files);
    foreach (array_slice($files, 0, max(0, count($files) - 30)) as $f) @unlink($f);
    return true;
}

// Fortlaufende Nummer je Art und Jahr vergeben (A = Angebot, R = Rechnung), z. B. R-2026-001
function hq_next_number_tx(PDO $db, string $type, ?string $year = null): string {
    $type = $type === 'R' ? 'R' : 'A';
    $y = $year ?: date('Y');
    $k = 'nr_' . $type . '_' . $y;
    $db->prepare("INSERT OR IGNORE INTO meta (k, v) VALUES (?, '0')")->execute([$k]);
    $db->prepare('UPDATE meta SET v = CAST(v AS INTEGER) + 1 WHERE k = ?')->execute([$k]);
    $s = $db->prepare('SELECT v FROM meta WHERE k = ?'); $s->execute([$k]);
    return $type . '-' . $y . '-' . str_pad((string)(int)$s->fetchColumn(), 3, '0', STR_PAD_LEFT);
}

function hq_next_number(string $type): string {
    $db = hq_db();
    $db->beginTransaction();
    try { $nr = hq_next_number_tx($db, $type); $db->commit(); return $nr; }
    catch (Throwable $e) { $db->rollBack(); throw $e; }
}

function hq_doc(string $col, string $id): ?array {
    $s = hq_db()->prepare('SELECT data FROM docs WHERE col = ? AND id = ? AND deleted = 0');
    $s->execute([$col, $id]);
    $d = $s->fetchColumn();
    return $d ? (json_decode((string)$d, true) ?: null) : null;
}

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
