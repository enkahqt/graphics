<?php
// F18 HQ – Verbindung mit Google (OAuth): Start und Rückkehr von der Google-Anmeldung
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/gapi.php';
require __DIR__ . '/gwork.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

if (!hq_user()) { header('Location: ./'); exit; }
if (!hq_is_admin()) { http_response_code(403); echo 'Nur Admins können Google verbinden.'; exit; }
hq_session();

$back = function (string $msg) { header('Location: ./#einstellungen-' . rawurlencode($msg)); exit; };

// Rückkehr von Google
if (isset($_GET['code']) || isset($_GET['error'])) {
    if (!hash_equals((string)($_SESSION['g_state'] ?? ''), (string)($_GET['state'] ?? ''))) $back('fehler');
    unset($_SESSION['g_state']);
    if (isset($_GET['error'])) $back('abgebrochen');
    [$code, $res] = hq_http('POST', 'https://oauth2.googleapis.com/token', http_build_query([
        'code' => (string)$_GET['code'], 'client_id' => hq_secret_get('g_client_id'), 'client_secret' => hq_secret_get('g_client_secret'),
        'redirect_uri' => hq_g_redirect(), 'grant_type' => 'authorization_code']), ['Content-Type: application/x-www-form-urlencoded']);
    $j = json_decode($res, true) ?: [];
    if ($code !== 200 || empty($j['refresh_token'])) { error_log('F18 HQ Google: ' . substr($res, 0, 300)); $back('fehler'); }
    hq_secret_set('g_refresh', (string)$j['refresh_token']);
    hq_secret_set('g_scope', (string)($j['scope'] ?? ''));
    hq_secret_set('g_access', json_encode(['t' => $j['access_token'], 'exp' => time() + (int)($j['expires_in'] ?? 3600)]));
    $email = '';
    if (!empty($j['id_token'])) { $p = explode('.', (string)$j['id_token']); $claims = json_decode((string)base64_decode(strtr($p[1] ?? '', '-_', '+/')), true) ?: []; $email = (string)($claims['email'] ?? ''); }
    hq_secret_set('g_email', $email);
    $back('verbunden');
}

// Start: weiter zur Google-Anmeldung
if (!hq_secret_get('g_client_id') || !hq_secret_get('g_client_secret')) $back('keine-zugangsdaten');
$_SESSION['g_state'] = bin2hex(random_bytes(16));
header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
    'client_id' => hq_secret_get('g_client_id'), 'redirect_uri' => hq_g_redirect(), 'response_type' => 'code', 'scope' => HQ_G_SCOPES,
    'access_type' => 'offline', 'prompt' => 'consent', 'include_granted_scopes' => 'true', 'state' => $_SESSION['g_state']]));
