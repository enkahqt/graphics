<?php
// F18 HQ – Einstieg: Einrichtung, Anmeldung, App
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');

$msg = '';
$cfg = hq_config();

try { $db = hq_db(); }
catch (Throwable $e) { error_log('F18 HQ: ' . $e->getMessage()); page('Fehler', '<p>Die Datenbank lässt sich nicht öffnen. Bitte prüfen, ob der Daten-Ordner beschreibbar ist (siehe Anleitung).</p>'); exit; }

// --- Einrichtung (nur solange es noch keine Zugänge gibt)
if (!hq_has_users()) {
    $code = (string)($cfg['EINRICHTUNGS_CODE'] ?? '');
    if ($code === '' || $code === 'BITTE-AENDERN' || strlen($code) < 8) {
        page('Einrichtung', '<p>Bitte zuerst in <b>config.php</b> einen eigenen <b>EINRICHTUNGS_CODE</b> eintragen (mindestens 8 Zeichen) und die Seite neu laden.</p>');
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        hq_session();
        $ok = hq_too_many_logins() ? false : hash_equals($code, (string)($_POST['code'] ?? ''));
        $pn = (string)($_POST['pw_nico'] ?? ''); $pd = (string)($_POST['pw_dina'] ?? '');
        if (!$ok) { $db->prepare('INSERT INTO logins (ip, t) VALUES (?, ?)')->execute([hq_ip(), time()]); $msg = 'Der Einrichtungs-Code stimmt nicht.'; }
        elseif (strlen($pn) < 10 || strlen($pd) < 10) $msg = 'Bitte für beide Zugänge ein Passwort mit mindestens 10 Zeichen wählen.';
        else {
            $s = $db->prepare('INSERT INTO users (id, name, hash) VALUES (?, ?, ?)');
            $s->execute(['nico', HQ_USERS['nico'], password_hash($pn, PASSWORD_DEFAULT)]);
            $s->execute(['dina', HQ_USERS['dina'], password_hash($pd, PASSWORD_DEFAULT)]);
            $n = 0;
            if (!empty($_FILES['import']['tmp_name']) && is_uploaded_file($_FILES['import']['tmp_name'])) {
                $n = hq_import_file($_FILES['import']['tmp_name']);
            } else {
                foreach ([hq_data_dir() . '/import.json', __DIR__ . '/data/import.json'] as $f) {
                    if (is_file($f)) { $n = hq_import_file($f); @rename($f, $f . '.importiert'); break; }
                }
            }
            hq_login('nico', $pn);
            header('Location: ./?eingerichtet=' . $n);
            exit;
        }
    }
    page('Einrichtung', '<p class="m">Einmalig die beiden Zugänge anlegen. Mit einer <b>import.json</b> werden die bisherigen Daten übernommen.</p>'
        . ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post" enctype="multipart/form-data"><label>Einrichtungs-Code<input name="code" type="password" required autocomplete="off"></label>'
        . '<label>Passwort für Nico<input name="pw_nico" type="password" minlength="10" required autocomplete="new-password"></label>'
        . '<label>Passwort für Dina<input name="pw_dina" type="password" minlength="10" required autocomplete="new-password"></label>'
        . '<label>Daten übernehmen (import.json, optional)<input name="import" type="file" accept=".json,application/json" style="padding-top:9px"></label>'
        . '<button type="submit">Zugänge anlegen</button></form>');
    exit;
}

// --- Abmelden
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['abmelden'])) {
    hq_session();
    if (!hash_equals(hq_csrf(), (string)($_POST['token'] ?? ''))) { header('Location: ./'); exit; }
    $_SESSION = [];
    session_destroy();
    header('Location: ./');
    exit;
}

// --- Anmelden
$user = hq_user();
if (!$user) {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $u = (string)($_POST['user'] ?? '');
        if (hq_too_many_logins()) $msg = 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.';
        elseif (isset(HQ_USERS[$u]) && hq_login($u, (string)($_POST['pass'] ?? ''))) { header('Location: ./'); exit; }
        else $msg = 'Name oder Passwort stimmt nicht.';
    }
    page('Anmelden', ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post"><label>Wer bist du?<select name="user">' . (function () { $sel = (string)($_POST['user'] ?? ''); $o = ''; foreach (HQ_USERS as $k => $n) $o .= '<option value="' . h($k) . '"' . ($k === $sel ? ' selected' : '') . '>' . h($n) . '</option>'; return $o; })() . '</select></label>'
        . '<label>Passwort<input name="pass" type="password" required autofocus autocomplete="current-password"></label>'
        . '<button type="submit">Anmelden</button></form>');
    exit;
}

// --- App ausliefern
$html = (string)file_get_contents(__DIR__ . '/app.html');
$boot = '<script>window.HQ_USER=' . json_encode($user) . ';window.HQ_TOKEN=' . json_encode(hq_csrf()) . ';</script>';
echo str_replace('<!--HQ_BOOT-->', $boot, $html);

function page(string $title, string $body): void {
    $logo = str_replace('fill="#141816"', 'fill="currentColor"', @file_get_contents(__DIR__ . '/assets/logo.svg') ?: '');
    echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' . h($title) . ' · F18 HQ</title><script>try{var t=localStorage.getItem("f18hq-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>'
       . '<link rel="icon" href="assets/logo.svg"><style>@font-face{font-family:Figtree;src:url(assets/figtree-latin.woff2) format("woff2");font-weight:400 700;font-display:swap}'
       . ':root{--bg:#F5F6F8;--sf:#fff;--bd:#E4E7EB;--tx:#1D2724;--t2:#5D6965;--t3:#8B9592;color-scheme:light}'
       . '@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0F1412;--sf:#181E1C;--bd:#2C3532;--tx:#E6EBE9;--t2:#A2AEA9;--t3:#76827D;color-scheme:dark}}'
       . ':root[data-theme=dark]{--bg:#0F1412;--sf:#181E1C;--bd:#2C3532;--tx:#E6EBE9;--t2:#A2AEA9;--t3:#76827D;color-scheme:dark}'
       . '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);font:15px/1.5 Figtree,system-ui,sans-serif;color:var(--tx);padding:16px}'
       . '.box{width:100%;max-width:400px;background:var(--sf);border:1px solid var(--bd);border-radius:12px;box-shadow:0 12px 32px rgba(16,24,40,.08);padding:32px}'
       . '.lg{display:flex;align-items:center;gap:12px;margin-bottom:22px}.lg svg{width:40px;height:40px;color:var(--tx)}.lg b{font-size:18px;display:block}.lg small{color:var(--t3)}'
       . 'h1{font-size:22px;margin:0 0 14px}label{display:block;font-size:13px;font-weight:500;color:var(--t2);margin-bottom:14px}'
       . 'input,select{display:block;width:100%;margin-top:5px;height:42px;border:1px solid var(--bd);border-radius:8px;padding:0 12px;font:inherit;color:inherit;background:var(--sf)}'
       . 'input:focus,select:focus{outline:0;border-color:#579BFC;box-shadow:0 0 0 3px rgba(87,155,252,.18)}'
       . 'button{width:100%;height:44px;border:0;border-radius:8px;background:#1E5E4B;color:#fff;font:600 15px Figtree,system-ui,sans-serif;cursor:pointer;margin-top:6px}button:hover{background:#174C3C}'
       . '.err{background:#FDECEE;color:#9B1C2E;border-radius:8px;padding:10px 12px;font-size:14px}.m{color:var(--t2);font-size:14px}</style></head><body><main class="box">'
       . '<div class="lg">' . $logo . '<div><b>F18 Studio</b><small>HQ</small></div></div><h1>' . h($title) . '</h1>' . $body . '</main></body></html>';
}
