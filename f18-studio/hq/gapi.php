<?php
// F18 HQ – Google Workspace: Drive (Ordner, Dateien, Sicherung) und Gmail (Versand) über OAuth
// Geheimnisse (Client-Secret, Refresh-Token) liegen nur auf dem Server in der Tabelle „geheim“ und gehen nie an den Browser.
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

const HQ_G_SCOPES = 'openid email https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar';

function hq_secret_get(string $k): ?string {
    $db = hq_db();
    $db->exec('CREATE TABLE IF NOT EXISTS geheim (k TEXT PRIMARY KEY, v TEXT)');
    $s = $db->prepare('SELECT v FROM geheim WHERE k = ?'); $s->execute([$k]);
    $v = $s->fetchColumn();
    return $v === false ? null : (string)$v;
}
function hq_secret_set(string $k, ?string $v): void {
    $db = hq_db();
    $db->exec('CREATE TABLE IF NOT EXISTS geheim (k TEXT PRIMARY KEY, v TEXT)');
    if ($v === null) { $db->prepare('DELETE FROM geheim WHERE k = ?')->execute([$k]); return; }
    $db->prepare('INSERT INTO geheim (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$k, $v]);
}

function hq_g_redirect(): string {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    return ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'hq.f18studio.de') . '/google.php';
}

function hq_g_status(): array {
    return [
        'configured' => (bool)hq_secret_get('g_client_id') && (bool)hq_secret_get('g_client_secret'),
        'connected' => (bool)hq_secret_get('g_refresh'),
        'email' => hq_secret_get('g_email') ?? '',
        'root' => hq_secret_get('g_root') ?? '',
        'backup' => hq_secret_get('g_backup') ?? '',
        'belegeKopie' => hq_secret_get('g_belege_kopie') !== '0',
        'lastMirror' => hq_secret_get('g_last_mirror') ?? '',
        'lastMirrorError' => hq_secret_get('g_last_mirror_error') ?? '',
        'redirect' => hq_g_redirect(),
        'missing' => function_exists('hq_gw_missing') && hq_secret_get('g_refresh') ? hq_gw_missing() : [],
    ];
}

// Nur für Tests: HQ_GOOGLE_MOCK=http://127.0.0.1:9xxx leitet alle Google-Aufrufe an eine lokale Attrappe um (auf dem Server nie gesetzt)
function hq_g_url(string $url): string {
    $m = getenv('HQ_GOOGLE_MOCK');
    return $m ? (string)preg_replace('#^https://[a-z0-9.\-]*google(apis)?\.com#', rtrim($m, '/'), $url) : $url;
}

function hq_http(string $method, string $url, $body = null, array $headers = [], int $timeout = 40): array {
    $ch = curl_init(hq_g_url($url));
    curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_HTTPHEADER => $headers, CURLOPT_FOLLOWLOCATION => false]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    $res = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($res === false) throw new RuntimeException('Verbindung zu Google fehlgeschlagen: ' . $err);
    return [$code, (string)$res];
}

function hq_g_token(): string {
    $cached = json_decode((string)hq_secret_get('g_access'), true);
    if (is_array($cached) && ($cached['exp'] ?? 0) > time() + 60) return (string)$cached['t'];
    $rt = hq_secret_get('g_refresh');
    if (!$rt) throw new DomainException('Google ist nicht verbunden. Bitte unter Einstellungen „Mit Google verbinden“.');
    [$code, $res] = hq_http('POST', 'https://oauth2.googleapis.com/token', http_build_query(['client_id' => hq_secret_get('g_client_id'), 'client_secret' => hq_secret_get('g_client_secret'), 'refresh_token' => $rt, 'grant_type' => 'refresh_token']), ['Content-Type: application/x-www-form-urlencoded']);
    $j = json_decode($res, true) ?: [];
    if ($code !== 200 || empty($j['access_token'])) {
        if (($j['error'] ?? '') === 'invalid_grant') hq_secret_set('g_refresh', null);
        throw new DomainException('Google-Anmeldung abgelaufen. Bitte unter Einstellungen erneut „Mit Google verbinden“.');
    }
    if (!empty($j['scope'])) hq_secret_set('g_scope', (string)$j['scope']);
    hq_secret_set('g_access', json_encode(['t' => $j['access_token'], 'exp' => time() + (int)($j['expires_in'] ?? 3600)]));
    return (string)$j['access_token'];
}

function hq_gapi(string $method, string $url, $body = null, array $headers = []): array {
    $h = array_merge(['Authorization: Bearer ' . hq_g_token()], $headers);
    if (is_array($body)) { $body = json_encode($body, JSON_UNESCAPED_UNICODE); $h[] = 'Content-Type: application/json; charset=UTF-8'; }
    [$code, $res] = hq_http($method, $url, $body, $h, 120);
    $j = json_decode($res, true);
    if ($code >= 400) {
        $msg = is_array($j) ? (string)($j['error']['message'] ?? $j['error_description'] ?? $j['error'] ?? 'Fehler') : 'Fehler';
        throw new DomainException('Google meldet: ' . $msg . ' (' . $code . ')');
    }
    return is_array($j) ? $j : [];
}

function hq_drive_id(string $s): string {
    $s = trim($s);
    if (preg_match('#/folders/([A-Za-z0-9_\-]{10,})#', $s, $m)) return $m[1];
    if (preg_match('#[?&]id=([A-Za-z0-9_\-]{10,})#', $s, $m)) return $m[1];
    return preg_match('/^[A-Za-z0-9_\-]{10,}$/', $s) ? $s : '';
}

const HQ_DRIVE_Q = 'supportsAllDrives=true&includeItemsFromAllDrives=true';

function hq_drive_meta(string $id): array {
    return hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=id,name,mimeType,webViewLink,driveId');
}
function hq_drive_list(string $folder): array {
    $q = rawurlencode("'" . $folder . "' in parents and trashed = false");
    $j = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&q=' . $q . '&orderBy=folder,name&pageSize=200&fields=files(id,name,mimeType,modifiedTime,webViewLink,iconLink,size)');
    return $j['files'] ?? [];
}
function hq_drive_find(string $name, string $parent, bool $folder = false): ?array {
    $q = "name = '" . str_replace(["\\", "'"], ["\\\\", "\\'"], $name) . "' and '" . $parent . "' in parents and trashed = false" . ($folder ? " and mimeType = 'application/vnd.google-apps.folder'" : '');
    $j = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&q=' . rawurlencode($q) . '&pageSize=1&fields=files(id,name,webViewLink)');
    return $j['files'][0] ?? null;
}
function hq_drive_folder(string $name, string $parent): array {
    if ($f = hq_drive_find($name, $parent, true)) return $f;
    return hq_gapi('POST', 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,webViewLink', ['name' => $name, 'mimeType' => 'application/vnd.google-apps.folder', 'parents' => [$parent]]);
}
// Lädt eine Datei hoch; gibt es den Namen im Ordner schon und $overwrite ist gesetzt, wird ihr Inhalt ersetzt
function hq_drive_upload(string $name, string $mime, string $content, string $parent, bool $overwrite = false): array {
    $existing = hq_drive_find($name, $parent);
    if ($existing && $overwrite) {
        return hq_gapi('PATCH', 'https://www.googleapis.com/upload/drive/v3/files/' . rawurlencode($existing['id']) . '?uploadType=media&supportsAllDrives=true&fields=id,name,webViewLink', $content, ['Content-Type: ' . $mime]);
    }
    if ($existing) return $existing;
    $b = 'hqb' . bin2hex(random_bytes(8));
    $body = "--$b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" . json_encode(['name' => $name, 'parents' => [$parent]], JSON_UNESCAPED_UNICODE) . "\r\n--$b\r\nContent-Type: $mime\r\n\r\n" . $content . "\r\n--$b--";
    return hq_gapi('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink', $body, ['Content-Type: multipart/related; boundary=' . $b]);
}

function hq_mime_header(string $s): string { return preg_match('/[^\x20-\x7E]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s; }
function hq_valid_mails(string $list): array {
    $out = [];
    foreach (preg_split('/[,;\s]+/', $list) ?: [] as $m) { $m = trim($m); if ($m === '') continue; if (!filter_var($m, FILTER_VALIDATE_EMAIL)) throw new DomainException('Ungültige E-Mail-Adresse: ' . $m); $out[] = $m; }
    return $out;
}
/** Versand über Gmail als das verbundene Konto. $att: [[name, mime, content], …] */
function hq_gmail_send(array $to, array $cc, array $bcc, string $subject, string $text, array $att, string $fromName): array {
    $from = hq_secret_get('g_email') ?: 'me';
    $b = 'hqm' . bin2hex(random_bytes(8));
    $m = 'From: ' . hq_mime_header($fromName) . ' <' . $from . ">\r\n" . 'To: ' . implode(', ', $to) . "\r\n" . ($cc ? 'Cc: ' . implode(', ', $cc) . "\r\n" : '') . ($bcc ? 'Bcc: ' . implode(', ', $bcc) . "\r\n" : '')
       . 'Subject: ' . hq_mime_header($subject) . "\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$b\"\r\n\r\n"
       . "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text)) . "\r\n";
    foreach ($att as [$name, $mime, $content]) {
        $m .= "--$b\r\nContent-Type: $mime; name=\"" . hq_mime_header($name) . "\"\r\nContent-Disposition: attachment; filename=\"" . hq_mime_header($name) . "\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($content)) . "\r\n";
    }
    $m .= "--$b--";
    $raw = rtrim(strtr(base64_encode($m), '+/', '-_'), '=');
    return hq_gapi('POST', 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', ['raw' => $raw]);
}

// Tägliche Spiegelung der Sicherung nach Google Drive: aktueller Stand wird überschrieben, Belege werden einmalig ergänzt
function hq_drive_mirror(): array {
    $root = hq_secret_get('g_backup');
    if (!$root || !hq_secret_get('g_refresh')) return ['skipped' => true];
    try {
        $n = 0;
        hq_drive_upload('hq-sicherung-aktuell.json', 'application/json', json_encode(hq_export_array(), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), $root, true); $n++;
        $arch = hq_drive_folder('Belegarchiv', $root);
        $done = json_decode((string)hq_secret_get('g_mirrored'), true) ?: [];
        foreach (hq_db()->query('SELECT id, datei, xmldatei FROM archiv ORDER BY id') as $r) {
            if (in_array((int)$r['id'], $done, true)) continue;
            foreach ([$r['datei'], $r['xmldatei']] as $fl) {
                if (!$fl) continue;
                $path = hq_data_dir() . '/' . $fl;
                if (is_file($path)) { hq_drive_upload(basename($fl), str_ends_with($fl, '.xml') ? 'application/xml' : 'application/pdf', (string)file_get_contents($path), $arch['id']); $n++; }
            }
            $done[] = (int)$r['id'];
            hq_secret_set('g_mirrored', json_encode($done));
        }
        hq_secret_set('g_last_mirror', gmdate('c'));
        hq_secret_set('g_last_mirror_error', null);
        return ['ok' => true, 'dateien' => $n];
    } catch (Throwable $e) {
        hq_secret_set('g_last_mirror_error', substr($e->getMessage(), 0, 300));
        return ['ok' => false, 'error' => $e->getMessage()];
    }
}
