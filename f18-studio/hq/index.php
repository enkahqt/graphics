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
        $name = trim((string)($_POST['name'] ?? '')); $email = hq_norm_email((string)($_POST['email'] ?? '')); $pw = (string)($_POST['pass'] ?? '');
        if (!$ok) { $db->prepare('INSERT INTO logins (ip, t) VALUES (?, ?)')->execute([hq_ip(), time()]); $msg = 'Der Einrichtungs-Code stimmt nicht.'; }
        elseif ($name === '' || !hq_valid_email($email)) $msg = 'Bitte Namen und eine gültige E-Mail-Adresse eintragen.';
        elseif (strlen($pw) < 10) $msg = 'Bitte ein Passwort mit mindestens 10 Zeichen wählen.';
        else {
            hq_create_user($name, $email, $pw, 'admin', false);
            $n = 0;
            if (!empty($_FILES['import']['tmp_name']) && is_uploaded_file($_FILES['import']['tmp_name'])) {
                $n = hq_import_file($_FILES['import']['tmp_name']);
            } else {
                foreach ([hq_data_dir() . '/import.json', __DIR__ . '/data/import.json'] as $f) {
                    if (is_file($f)) { $n = hq_import_file($f); @rename($f, $f . '.importiert'); break; }
                }
            }
            hq_login($email, $pw);
            header('Location: ./?eingerichtet=' . $n);
            exit;
        }
    }
    page('Einrichtung', '<p class="m">Einmalig den ersten Zugang (Admin) anlegen. Weitere Personen lädst du danach in der App unter „Team“ ein. Mit einer <b>import.json</b> werden bisherige Daten übernommen.</p>'
        . ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post" enctype="multipart/form-data"><label>Einrichtungs-Code<input name="code" type="password" required autocomplete="off"></label>'
        . '<label>Dein Name<input name="name" required autocomplete="name" value="' . h((string)($_POST['name'] ?? '')) . '"></label>'
        . '<label>E-Mail<input name="email" type="email" required autocomplete="email" value="' . h((string)($_POST['email'] ?? '')) . '"></label>'
        . '<label>Passwort (mind. 10 Zeichen)<input name="pass" type="password" minlength="10" required autocomplete="new-password"></label>'
        . '<label>Daten übernehmen (import.json, optional)<input name="import" type="file" accept=".json,application/json" style="padding-top:9px"></label>'
        . '<button type="submit">Zugang anlegen</button></form>');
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

// --- Passwort vergessen: Einmal-Link per E-Mail (über das verbundene Gmail-Konto)
if (isset($_GET['vergessen'])) {
    $done = false;
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (hq_too_many_logins()) $msg = 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.';
        else {
            $db->prepare('INSERT INTO logins (ip, t) VALUES (?, ?)')->execute([hq_ip(), time()]);
            try {
                $r = hq_reset_create((string)($_POST['email'] ?? ''));
                if ($r) {
                    require_once __DIR__ . '/gapi.php';
                    if (!hq_g_status()['connected']) throw new RuntimeException('Gmail nicht verbunden, Link kann nicht verschickt werden');
                    $vor = explode(' ', (string)$r['user']['name'])[0];
                    hq_gmail_send([(string)$r['user']['email']], [], [], 'F18 HQ: Passwort zurücksetzen',
                        "Hallo $vor,\n\nfür deinen Zugang zum F18 HQ wurde ein neues Passwort angefordert. Über diesen Link legst du es fest (60 Minuten gültig, nur einmal nutzbar):\n\n{$r['link']}\n\nWenn du das nicht warst, ignoriere diese E-Mail einfach. Dein bisheriges Passwort bleibt dann gültig.\n\nF18 HQ", [], 'F18 HQ');
                }
            } catch (Throwable $e) { error_log('F18 HQ Passwort vergessen: ' . $e->getMessage()); }
            $done = true;
        }
    }
    page('Passwort vergessen', $done
        ? '<p class="m">Wenn es zu dieser Adresse einen Zugang gibt, ist jetzt eine E-Mail mit einem Link unterwegs. Der Link ist 60 Minuten gültig. Bitte auch im Spam-Ordner nachsehen.</p><p class="m"><a href="./">Zur Anmeldung</a></p>'
        : ($msg ? '<p class="err">' . h($msg) . '</p>' : '') . '<p class="m">Gib die E-Mail-Adresse deines Zugangs ein. Du bekommst einen Link, mit dem du ein neues Passwort festlegst.</p>'
          . '<form method="post"><label>E-Mail<input name="email" type="email" required autocomplete="username" autofocus></label><button type="submit">Link schicken</button></form>'
          . '<p class="m" style="margin:16px 0 0"><a href="./">Zurück zur Anmeldung</a></p>');
    exit;
}

// --- Neues Passwort über den Einmal-Link
if (isset($_GET['reset'])) {
    $tok = (string)$_GET['reset'];
    $ok = strlen($tok) >= 20 && hq_reset_user($tok);
    if (!$ok) { page('Link abgelaufen', '<p class="m">Dieser Link ist nicht mehr gültig. Er gilt 60 Minuten und nur einmal.</p><p class="m"><a href="./?vergessen">Neuen Link anfordern</a></p>'); exit; }
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $p1 = (string)($_POST['neu'] ?? ''); $p2 = (string)($_POST['neu2'] ?? '');
        if (strlen($p1) < 10) $msg = 'Das Passwort braucht mindestens 10 Zeichen.';
        elseif ($p1 !== $p2) $msg = 'Die beiden Passwörter stimmen nicht überein.';
        elseif (hq_reset_finish($tok, $p1)) { page('Passwort gespeichert', '<p class="m">Dein neues Passwort ist gespeichert. Andere Geräte wurden abgemeldet.</p><p class="m"><a href="./">Jetzt anmelden</a></p>'); exit; }
        else $msg = 'Der Link ist inzwischen abgelaufen. Bitte einen neuen anfordern.';
    }
    page('Neues Passwort', ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post"><label>Neues Passwort (mind. 10 Zeichen)<input name="neu" type="password" minlength="10" required autocomplete="new-password" autofocus></label>'
        . '<label>Noch einmal<input name="neu2" type="password" minlength="10" required autocomplete="new-password"></label>'
        . '<button type="submit">Passwort speichern</button></form>');
    exit;
}

// --- Anmelden
$me = hq_user_row();
if (!$me) {
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['email'])) {
        if (hq_too_many_logins()) $msg = 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.';
        elseif (hq_login((string)$_POST['email'], (string)($_POST['pass'] ?? ''))) { header('Location: ./'); exit; }
        else $msg = 'E-Mail oder Passwort stimmt nicht.';
    }
    page('Anmelden', ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post"><label>E-Mail<input name="email" type="text" inputmode="email" required autocomplete="username" autofocus value="' . h((string)($_POST['email'] ?? '')) . '"></label>'
        . '<label>Passwort<input name="pass" type="password" required autocomplete="current-password"></label>'
        . '<button type="submit">Anmelden</button></form>'
        . '<p class="m" style="margin:16px 0 0"><a href="./?vergessen">Passwort vergessen?</a></p>');
    exit;
}

// --- Neues Passwort festlegen (nach Einladung oder Zurücksetzen)
if ((int)$me['must_change'] === 1) {
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['neu'])) {
        $p1 = (string)$_POST['neu']; $p2 = (string)($_POST['neu2'] ?? '');
        if (!hash_equals(hq_csrf(), (string)($_POST['token'] ?? ''))) $msg = 'Bitte noch einmal versuchen.';
        elseif (strlen($p1) < 10) $msg = 'Das Passwort braucht mindestens 10 Zeichen.';
        elseif ($p1 !== $p2) $msg = 'Die beiden Passwörter stimmen nicht überein.';
        else {
            $db->prepare('UPDATE users SET hash = ?, must_change = 0 WHERE id = ?')->execute([password_hash($p1, PASSWORD_DEFAULT), $me['id']]);
            header('Location: ./'); exit;
        }
    }
    page('Eigenes Passwort festlegen', '<p class="m">Hallo ' . h(explode(' ', (string)$me['name'])[0]) . ', bitte lege jetzt dein eigenes Passwort fest.</p>' . ($msg ? '<p class="err">' . h($msg) . '</p>' : '')
        . '<form method="post"><input type="hidden" name="token" value="' . h(hq_csrf()) . '">'
        . '<label>Neues Passwort (mind. 10 Zeichen)<input name="neu" type="password" minlength="10" required autocomplete="new-password" autofocus></label>'
        . '<label>Noch einmal<input name="neu2" type="password" minlength="10" required autocomplete="new-password"></label>'
        . '<button type="submit">Speichern und weiter</button></form>');
    exit;
}

// --- App ausliefern
$html = (string)file_get_contents(__DIR__ . '/app.html');
$boot = '<script>window.HQ_USER=' . json_encode($me['id']) . ';window.HQ_ROLE=' . json_encode($me['role']) . ';window.HQ_USERS=' . json_encode(hq_users_public(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) . ';window.HQ_TOKEN=' . json_encode(hq_csrf()) . ';</script>';
echo str_replace('<!--HQ_BOOT-->', $boot, $html);

function page(string $title, string $body): void {
    $logo = str_replace('fill="#141816"', 'fill="currentColor"', @file_get_contents(__DIR__ . '/assets/logo.svg') ?: '');
    echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' . h($title) . ' · F18 HQ</title><script>try{var t=localStorage.getItem("f18hq-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>'
       . '<link rel="icon" href="assets/logo.svg"><style>@font-face{font-family:"Inter Tight";src:url(assets/intertight-latin.woff2) format("woff2");font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212}@font-face{font-family:"Inter Tight";src:url(assets/intertight-latin-ext.woff2) format("woff2");font-weight:100 900;font-display:swap;unicode-range:U+0100-02BA,U+1E00-1E9F}'
       . ':root{--bg:#FAFAFA;--sf:#fff;--bd:#E8E8EB;--tx:#18181B;--t2:#52525B;--t3:#8B8B94;--bt:#18181B;--bth:#27272A;--btx:#fff;color-scheme:light}'
       . '@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0C0C0D;--sf:#151517;--bd:#26262A;--tx:#EDEDEF;--t2:#A1A1AA;--t3:#71717A;--bt:#EDEDEF;--bth:#fff;--btx:#0C0C0D;color-scheme:dark}}'
       . ':root[data-theme=dark]{--bg:#0C0C0D;--sf:#151517;--bd:#26262A;--tx:#EDEDEF;--t2:#A1A1AA;--t3:#71717A;--bt:#EDEDEF;--bth:#fff;--btx:#0C0C0D;color-scheme:dark}'
       . '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);font:15px/1.5 "Inter Tight",Inter,system-ui,sans-serif;color:var(--tx);padding:16px;-webkit-font-smoothing:antialiased}'
       . '.box{width:100%;max-width:400px;background:var(--sf);border:1px solid var(--bd);border-radius:14px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 12px 32px rgba(0,0,0,.06);padding:32px}'
       . '.lg{display:flex;align-items:center;gap:12px;margin-bottom:22px}.lg svg{width:40px;height:40px;color:var(--tx)}.lg b{font-size:18px;display:block}.lg small{color:var(--t3)}'
       . 'h1{font-size:22px;font-weight:650;letter-spacing:-.02em;margin:0 0 14px}label{display:block;font-size:13px;font-weight:500;color:var(--t2);margin-bottom:14px}'
       . 'input,select{display:block;width:100%;margin-top:5px;height:42px;border:1px solid var(--bd);border-radius:8px;padding:0 12px;font:inherit;color:inherit;background:var(--sf)}'
       . 'input:focus,select:focus{outline:0;border-color:var(--tx);box-shadow:0 0 0 3px rgba(113,113,122,.16)}'
       . 'button{width:100%;height:44px;border:0;border-radius:8px;background:var(--bt);color:var(--btx);font:600 15px "Inter Tight",Inter,system-ui,sans-serif;cursor:pointer;margin-top:6px}button:hover{background:var(--bth)}'
       . '.err{background:transparent;border:1px solid #DC2626;color:#B91C1C;border-radius:8px;padding:10px 12px;font-size:14px}.m{color:var(--t2);font-size:14px}a{color:var(--tx);font-weight:600;text-underline-offset:2px}.lg svg{filter:grayscale(1)}</style></head><body><main class="box">'
       . '<div class="lg">' . $logo . '<div><b>F18 Studio</b><small>HQ</small></div></div><h1>' . h($title) . '</h1>' . $body . '</main></body></html>';
}
