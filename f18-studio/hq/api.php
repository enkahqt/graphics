<?php
// F18 HQ – Daten-Schnittstelle
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($d, int $code = 200): void { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }

$user = hq_user();
if (!$user) out(['error' => 'not_logged_in'], 401);
$a = $_GET['a'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals(hq_csrf(), (string)($_SERVER['HTTP_X_HQ_TOKEN'] ?? ''))) out(['error' => 'bad_token'], 403);
}
session_write_close();

try {
    if ($a === 'pull') {
        try { hq_daily_backup(); } catch (Throwable $e) { error_log('F18 HQ Sicherung: ' . $e->getMessage()); }
        $since = max(0, (int)($_GET['since'] ?? 0));
        $s = hq_db()->prepare('SELECT col, id, data, rev, deleted FROM docs WHERE rev > ? ORDER BY rev LIMIT 5000');
        $s->execute([$since]);
        $docs = [];
        $rev = $since;
        foreach ($s as $r) {
            $docs[] = ['c' => $r['col'], 'i' => $r['id'], 'd' => $r['deleted'] ? null : json_decode((string)$r['data'], true), 'x' => (int)$r['deleted']];
            $rev = max($rev, (int)$r['rev']);
        }
        out(['rev' => $rev, 'docs' => $docs]);
    }
    if ($a === 'write' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true);
        $col = (string)($in['col'] ?? ''); $id = (string)($in['id'] ?? ''); $mode = (string)($in['mode'] ?? '');
        if (!in_array($col, HQ_COLS, true) || !hq_valid_id($id) || !in_array($mode, ['set', 'update', 'delete', 'push'], true)) out(['error' => 'invalid_argument'], 400);
        $data = $in['data'] ?? null;
        if ($mode !== 'delete' && !is_array($data)) out(['error' => 'invalid_argument'], 400);
        if ($mode === 'push' && (!is_array($data) || !array_key_exists('item', $data))) out(['error' => 'invalid_argument'], 400);
        $rev = hq_put($col, $id, $data, $mode, $user);
        out(['ok' => true, 'rev' => $rev]);
    }
    if ($a === 'export') {
        $res = hq_export_array();
        header('Content-Disposition: attachment; filename="f18-hq-sicherung-' . date('Y-m-d') . '.json"');
        echo json_encode($res, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }
    // --- Belegnummern
    if ($a === 'nextnr' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        out(['nr' => hq_next_number((string)($in['type'] ?? 'A'))]);
    }
    // --- Sicherungen auf dem Server (nur Admins)
    if ($a === 'backups') {
        if (!hq_is_admin()) out(['error' => 'Nur Admins.'], 403);
        $list = [];
        foreach (array_reverse(glob(hq_backup_dir() . '/hq-*.json') ?: []) as $f) $list[] = ['name' => basename($f), 'size' => filesize($f)];
        out(['backups' => $list]);
    }
    if ($a === 'backup_get') {
        if (!hq_is_admin()) out(['error' => 'Nur Admins.'], 403);
        $n = basename((string)($_GET['name'] ?? ''));
        $f = hq_backup_dir() . '/' . $n;
        if (!preg_match('/^hq-\d{4}-\d{2}-\d{2}\.json$/', $n) || !is_file($f)) out(['error' => 'not_found'], 404);
        header('Content-Disposition: attachment; filename="f18-' . $n . '"');
        readfile($f);
        exit;
    }
    // --- Benutzer & Profil
    if ($a === 'users') out(['me' => $user, 'users' => hq_users_public()]);
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $in = $post ? (json_decode((string)file_get_contents('php://input'), true) ?: []) : [];
    $db = hq_db();
    if ($a === 'profile' && $post) {
        $name = trim((string)($in['name'] ?? '')); $email = hq_norm_email((string)($in['email'] ?? '')); $color = (string)($in['color'] ?? '');
        if ($name === '' || mb_strlen($name) > 80) out(['error' => 'Bitte einen Namen eintragen.'], 400);
        if (!hq_valid_email($email)) out(['error' => 'Bitte eine gültige E-Mail-Adresse eintragen.'], 400);
        $s = $db->prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?'); $s->execute([$email, $user]);
        if ($s->fetchColumn()) out(['error' => 'Diese E-Mail-Adresse wird schon verwendet.'], 400);
        if (!in_array($color, HQ_COLORS, true)) $color = null;
        $db->prepare('UPDATE users SET name = ?, email = ?, color = COALESCE(?, color) WHERE id = ?')->execute([$name, $email, $color, $user]);
        out(['ok' => true, 'users' => hq_users_public()]);
    }
    if ($a === 'password' && $post) {
        $s = $db->prepare('SELECT hash FROM users WHERE id = ?'); $s->execute([$user]);
        if (!password_verify((string)($in['old'] ?? ''), (string)$s->fetchColumn())) { usleep(600000); out(['error' => 'Das bisherige Passwort stimmt nicht.'], 400); }
        if (strlen((string)($in['new'] ?? '')) < 10) out(['error' => 'Das neue Passwort braucht mindestens 10 Zeichen.'], 400);
        $db->prepare('UPDATE users SET hash = ?, must_change = 0 WHERE id = ?')->execute([password_hash((string)$in['new'], PASSWORD_DEFAULT), $user]);
        out(['ok' => true]);
    }
    if (in_array($a, ['user_add', 'user_update', 'user_reset'], true)) {
        if (!$post) out(['error' => 'invalid_argument'], 400);
        if (!hq_is_admin()) out(['error' => 'Nur Admins können das Team verwalten.'], 403);
        if ($a === 'user_add') {
            $name = trim((string)($in['name'] ?? '')); $email = hq_norm_email((string)($in['email'] ?? '')); $pw = (string)($in['password'] ?? '');
            if ($name === '' || !hq_valid_email($email)) out(['error' => 'Bitte Namen und eine gültige E-Mail-Adresse eintragen.'], 400);
            if (strlen($pw) < 10) out(['error' => 'Das Startpasswort braucht mindestens 10 Zeichen.'], 400);
            try { $id = hq_create_user($name, $email, $pw, (string)($in['role'] ?? 'member'), true); }
            catch (RuntimeException $e) { out(['error' => 'Diese E-Mail-Adresse wird schon verwendet.'], 400); }
            out(['ok' => true, 'id' => $id, 'users' => hq_users_public()]);
        }
        $id = (string)($in['id'] ?? '');
        $s = $db->prepare('SELECT id, role, active FROM users WHERE id = ?'); $s->execute([$id]); $target = $s->fetch();
        if (!$target) out(['error' => 'Diesen Benutzer gibt es nicht.'], 404);
        $admins = (int)$db->query("SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1")->fetchColumn();
        if ($a === 'user_update') {
            $role = ($in['role'] ?? $target['role']) === 'admin' ? 'admin' : 'member';
            $active = array_key_exists('active', $in) ? ($in['active'] ? 1 : 0) : (int)$target['active'];
            if ($id === $user && ($role !== 'admin' || !$active)) out(['error' => 'Du kannst dich nicht selbst herabstufen oder deaktivieren.'], 400);
            if ($target['role'] === 'admin' && (int)$target['active'] === 1 && ($role !== 'admin' || !$active) && $admins <= 1) out(['error' => 'Es muss mindestens ein Admin bleiben.'], 400);
            $name = trim((string)($in['name'] ?? '')); $email = array_key_exists('email', $in) ? hq_norm_email((string)$in['email']) : null;
            if ($email !== null && $email !== '' && !hq_valid_email($email)) out(['error' => 'Bitte eine gültige E-Mail-Adresse eintragen.'], 400);
            if ($email) { $s = $db->prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?'); $s->execute([$email, $id]); if ($s->fetchColumn()) out(['error' => 'Diese E-Mail-Adresse wird schon verwendet.'], 400); }
            $db->prepare('UPDATE users SET role = ?, active = ?, name = COALESCE(NULLIF(?, \'\'), name), email = COALESCE(NULLIF(?, \'\'), email) WHERE id = ?')->execute([$role, $active, $name, (string)$email, $id]);
            out(['ok' => true, 'users' => hq_users_public()]);
        }
        if ($a === 'user_reset') {
            $pw = (string)($in['password'] ?? '');
            if (strlen($pw) < 10) out(['error' => 'Das neue Startpasswort braucht mindestens 10 Zeichen.'], 400);
            $db->prepare('UPDATE users SET hash = ?, must_change = 1 WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $id]);
            out(['ok' => true]);
        }
    }
    out(['error' => 'unknown_action'], 400);
} catch (RuntimeException $e) {
    out(['error' => in_array($e->getMessage(), ['too_large', 'not_found', 'bad_field'], true) ? 'invalid_argument' : 'unavailable'], 400);
} catch (Throwable $e) {
    error_log('F18 HQ: ' . $e->getMessage());
    out(['error' => 'unavailable'], 500);
}
