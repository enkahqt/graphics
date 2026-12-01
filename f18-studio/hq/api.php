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
        $res = ['exportiert' => gmdate('c')];
        foreach (HQ_COLS as $c) $res[$c] = new stdClass();
        foreach (hq_db()->query('SELECT col, id, data FROM docs WHERE deleted = 0 ORDER BY col, id') as $r) {
            if (!is_object($res[$r['col']] ?? null)) continue;
            $res[$r['col']]->{$r['id']} = json_decode((string)$r['data'], true);
        }
        header('Content-Disposition: attachment; filename="f18-hq-sicherung-' . date('Y-m-d') . '.json"');
        echo json_encode($res, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }
    out(['error' => 'unknown_action'], 400);
} catch (RuntimeException $e) {
    out(['error' => in_array($e->getMessage(), ['too_large', 'not_found', 'bad_field'], true) ? 'invalid_argument' : 'unavailable'], 400);
} catch (Throwable $e) {
    error_log('F18 HQ: ' . $e->getMessage());
    out(['error' => 'unavailable'], 500);
}
