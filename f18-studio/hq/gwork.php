<?php
// F18 HQ – Google-Arbeitsplatz im HQ: Dateien (Drive, Docs, Tabellen, Präsentationen), Posteingang (Gmail), Kalender.
// Alle Aufrufe laufen über das unter Einstellungen verbundene Google-Konto; Tokens bleiben auf dem Server.
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

const HQ_GW_MIME = [
    'doc' => 'application/vnd.google-apps.document', 'sheet' => 'application/vnd.google-apps.spreadsheet',
    'slide' => 'application/vnd.google-apps.presentation', 'form' => 'application/vnd.google-apps.form',
    'folder' => 'application/vnd.google-apps.folder',
];
const HQ_GW_FILE_FIELDS = 'id,name,mimeType,modifiedTime,webViewLink,iconLink,size,parents,lastModifyingUser(displayName),thumbnailLink';
const HQ_GW_TZ = 'Europe/Berlin';

/** Welche Berechtigungen fehlen dem verbundenen Konto (nach Erweiterung der Scopes muss einmal neu verbunden werden) */
function hq_gw_missing(): array {
    $have = preg_split('/\s+/', (string)hq_secret_get('g_scope')) ?: [];
    $need = ['mail' => 'https://www.googleapis.com/auth/gmail.modify', 'kalender' => 'https://www.googleapis.com/auth/calendar'];
    return array_keys(array_filter($need, fn($s) => !in_array($s, $have, true)));
}

/** Mehrere GET-Anfragen an Google gleichzeitig (spart bei Mail-Listen viel Zeit) */
function hq_gapi_multi(array $urls): array {
    $tok = hq_g_token(); $mh = curl_multi_init(); $hs = [];
    foreach ($urls as $k => $u) {
        $u = hq_g_url($u);
        $ch = curl_init($u);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $tok]]);
        curl_multi_add_handle($mh, $ch); $hs[$k] = $ch;
    }
    do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 1.0); } while ($run && $st === CURLM_OK);
    $out = [];
    foreach ($hs as $k => $ch) {
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $j = json_decode((string)curl_multi_getcontent($ch), true);
        $out[$k] = $code >= 200 && $code < 300 && is_array($j) ? $j : null;
        curl_multi_remove_handle($mh, $ch); curl_close($ch);
    }
    curl_multi_close($mh);
    return $out;
}

/* ---------------- Dateien ---------------- */

function hq_gw_file_out(array $f): array {
    return ['id' => $f['id'], 'name' => $f['name'] ?? '', 'mime' => $f['mimeType'] ?? '', 'modified' => $f['modifiedTime'] ?? '',
        'link' => $f['webViewLink'] ?? '', 'icon' => $f['iconLink'] ?? '', 'size' => isset($f['size']) ? (int)$f['size'] : null,
        'folder' => ($f['mimeType'] ?? '') === HQ_GW_MIME['folder'], 'by' => $f['lastModifyingUser']['displayName'] ?? '', 'parents' => $f['parents'] ?? []];
}

function hq_gw_files(array $in): array {
    $root = (string)hq_secret_get('g_root');
    $q = trim((string)($in['q'] ?? ''));
    $base = 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&corpora=allDrives&fields=' . rawurlencode('files(' . HQ_GW_FILE_FIELDS . ')');
    if ($q !== '') {
        $e = str_replace(["\\", "'"], ["\\\\", "\\'"], $q);
        $j = hq_gapi('GET', $base . '&pageSize=60&q=' . rawurlencode("trashed = false and (name contains '$e' or fullText contains '$e')"));
        return ['mode' => 'suche', 'files' => array_map('hq_gw_file_out', $j['files'] ?? [])];
    }
    if (!empty($in['recent'])) {
        $j = hq_gapi('GET', $base . '&pageSize=40&orderBy=modifiedTime%20desc&q=' . rawurlencode("trashed = false and mimeType != '" . HQ_GW_MIME['folder'] . "'"));
        return ['mode' => 'zuletzt', 'files' => array_map('hq_gw_file_out', $j['files'] ?? [])];
    }
    $id = hq_drive_id((string)($in['folder'] ?? '')) ?: $root;
    if ($id === '') throw new DomainException('Bitte unter Einstellungen zuerst den Hauptordner in Google Drive festlegen.');
    $meta = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=id,name,parents,webViewLink');
    // Pfad bis zum Hauptordner (höchstens 8 Ebenen)
    $path = [['id' => $meta['id'], 'name' => $meta['name']]]; $p = $meta;
    for ($i = 0; $i < 8 && $p['id'] !== $root && !empty($p['parents'][0]); $i++) {
        try { $p = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($p['parents'][0]) . '?supportsAllDrives=true&fields=id,name,parents'); }
        catch (Throwable $e) { break; }
        array_unshift($path, ['id' => $p['id'], 'name' => $p['name']]);
    }
    $j = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&orderBy=folder,name&pageSize=300&fields=' . rawurlencode('files(' . HQ_GW_FILE_FIELDS . ')') . '&q=' . rawurlencode("'" . $id . "' in parents and trashed = false"));
    return ['mode' => 'ordner', 'folder' => ['id' => $meta['id'], 'name' => $meta['name'], 'link' => $meta['webViewLink'] ?? ''], 'path' => $path, 'root' => $root, 'files' => array_map('hq_gw_file_out', $j['files'] ?? [])];
}

function hq_gw_create(array $in): array {
    $type = (string)($in['type'] ?? '');
    if (!isset(HQ_GW_MIME[$type])) throw new DomainException('Unbekannter Dateityp.');
    $folder = hq_drive_id((string)($in['folder'] ?? '')) ?: (string)hq_secret_get('g_root');
    if ($folder === '') throw new DomainException('Kein Zielordner.');
    $name = trim(preg_replace('/[\r\n\t]+/', ' ', (string)($in['name'] ?? ''))) ?: ['doc' => 'Unbenanntes Dokument', 'sheet' => 'Unbenannte Tabelle', 'slide' => 'Unbenannte Präsentation', 'form' => 'Unbenanntes Formular', 'folder' => 'Neuer Ordner'][$type];
    $f = hq_gapi('POST', 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=' . rawurlencode(HQ_GW_FILE_FIELDS), ['name' => mb_substr($name, 0, 200), 'mimeType' => HQ_GW_MIME[$type], 'parents' => [$folder]]);
    return hq_gw_file_out($f);
}

/** Startet ein direktes Hochladen vom Browser zu Google (große Dateien laufen nicht über den Server) */
function hq_gw_upload_start(array $in): array {
    $folder = hq_drive_id((string)($in['folder'] ?? '')) ?: (string)hq_secret_get('g_root');
    $name = trim((string)($in['name'] ?? '')); $mime = (string)($in['mime'] ?? '') ?: 'application/octet-stream'; $size = (int)($in['size'] ?? 0);
    if ($folder === '' || $name === '' || $size <= 0) throw new DomainException('Datei oder Zielordner fehlt.');
    if ($size > 2_000_000_000) throw new DomainException('Die Datei ist zu groß (maximal 2 GB).');
    $origin = 'https://' . ($_SERVER['HTTP_HOST'] ?? 'hq.f18studio.de');
    $ch = curl_init(hq_g_url('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=' . rawurlencode(HQ_GW_FILE_FIELDS)));
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_TIMEOUT => 40,
        CURLOPT_POSTFIELDS => json_encode(['name' => mb_substr($name, 0, 200), 'parents' => [$folder]], JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . hq_g_token(), 'Content-Type: application/json; charset=UTF-8', 'X-Upload-Content-Type: ' . $mime, 'X-Upload-Content-Length: ' . $size, 'Origin: ' . $origin]]);
    $res = (string)curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($code !== 200 || !preg_match('/^location:\s*(\S+)/mi', $res, $m)) throw new DomainException('Google hat das Hochladen nicht angenommen (' . $code . ').');
    return ['url' => trim($m[1])];
}

function hq_gw_rename(array $in): array {
    $id = hq_drive_id((string)($in['id'] ?? '')); $name = trim((string)($in['name'] ?? ''));
    if ($id === '' || $name === '') throw new DomainException('Name fehlt.');
    return hq_gw_file_out(hq_gapi('PATCH', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=' . rawurlencode(HQ_GW_FILE_FIELDS), ['name' => mb_substr($name, 0, 200)]));
}
function hq_gw_trash(array $in): array {
    $id = hq_drive_id((string)($in['id'] ?? '')); if ($id === '') throw new DomainException('Datei fehlt.');
    hq_gapi('PATCH', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=id', ['trashed' => true]);
    return ['ok' => true];
}
function hq_gw_file(string $id): array {
    $id = hq_drive_id($id); if ($id === '') throw new DomainException('Datei fehlt.');
    return hq_gw_file_out(hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=' . rawurlencode(HQ_GW_FILE_FIELDS)));
}

/* ---------------- Posteingang ---------------- */

const HQ_GW_GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

function hq_gw_b64(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/')); }
function hq_gw_hdr(array $headers, string $name): string {
    foreach ($headers as $h) if (strcasecmp((string)($h['name'] ?? ''), $name) === 0) return (string)($h['value'] ?? '');
    return '';
}
/** "Max Muster <max@club.de>, b@c.de" → [[name, email], …] */
function hq_gw_addrs(string $s): array {
    $out = [];
    if (preg_match_all('/(?:"?([^",<]*?)"?\s*)?<([^>]+@[^>]+)>|([^\s,<>"]+@[^\s,<>"]+)/u', $s, $m, PREG_SET_ORDER)) {
        foreach ($m as $x) {
            $mail = strtolower(trim($x[2] !== '' ? $x[2] : ($x[3] ?? '')));
            if ($mail !== '') $out[] = ['name' => trim((string)$x[1]) ?: $mail, 'email' => $mail];
        }
    }
    return $out;
}
// Gmail liefert Kopfzeilen meist schon als UTF-8; nur echte RFC-2047-Wörter (=?…?=) dekodieren, sonst gingen Umlaute verloren
function hq_gw_mime_decode(string $s): string {
    if (!str_contains($s, '=?')) return $s;
    $d = function_exists('mb_decode_mimeheader') ? (string)@mb_decode_mimeheader($s) : $s;
    return mb_check_encoding($d, 'UTF-8') ? $d : $s;
}

function hq_gw_mail_list(array $in): array {
    $q = trim((string)($in['q'] ?? '')) ?: 'in:inbox';
    $url = HQ_GW_GMAIL . '/threads?maxResults=' . max(5, min(50, (int)($in['n'] ?? 30))) . '&q=' . rawurlencode($q) . (!empty($in['page']) ? '&pageToken=' . rawurlencode((string)$in['page']) : '');
    $j = hq_gapi('GET', $url);
    $ids = array_column($j['threads'] ?? [], 'id');
    $meta = hq_gapi_multi(array_combine($ids, array_map(fn($id) => HQ_GW_GMAIL . '/threads/' . rawurlencode($id) . '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date', $ids)) ?: []);
    $me = strtolower((string)hq_secret_get('g_email'));
    $out = [];
    foreach ($j['threads'] ?? [] as $t) {
        $th = $meta[$t['id']] ?? null; if (!$th) continue;
        $msgs = $th['messages'] ?? []; $last = end($msgs) ?: []; $first = $msgs[0] ?? [];
        $people = []; $unread = false; $labels = [];
        foreach ($msgs as $m) {
            $labels = array_merge($labels, $m['labelIds'] ?? []);
            if (in_array('UNREAD', $m['labelIds'] ?? [], true)) $unread = true;
            foreach (hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($m['payload']['headers'] ?? [], 'From'))) as $a) if ($a['email'] !== $me) $people[$a['email']] = $a['name'];
        }
        $to = []; foreach ($msgs as $m) foreach (hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($m['payload']['headers'] ?? [], 'To'))) as $a) if ($a['email'] !== $me) $to[$a['email']] = $a['name'];
        $out[] = ['id' => $t['id'], 'subject' => hq_gw_mime_decode(hq_gw_hdr($first['payload']['headers'] ?? [], 'Subject')) ?: '(kein Betreff)',
            'snippet' => html_entity_decode((string)($t['snippet'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'), 'date' => (int)(($last['internalDate'] ?? 0) / 1000),
            'from' => $people ?: [], 'to' => $to, 'count' => count($msgs), 'unread' => $unread,
            'inbox' => in_array('INBOX', $labels, true), 'starred' => in_array('STARRED', $labels, true)];
    }
    return ['threads' => $out, 'next' => $j['nextPageToken'] ?? null, 'me' => $me];
}

/** Text- und HTML-Teil, Anhänge aus einer Nachricht holen */
function hq_gw_parts(array $p, array &$o): void {
    $mime = strtolower((string)($p['mimeType'] ?? '')); $hdrs = $p['headers'] ?? [];
    $fn = (string)($p['filename'] ?? '');
    if ($fn !== '' || (!empty($p['body']['attachmentId']) && !str_starts_with($mime, 'text/'))) {
        $o['att'][] = ['id' => (string)($p['body']['attachmentId'] ?? ''), 'name' => hq_gw_mime_decode($fn ?: 'Anhang'), 'mime' => $mime, 'size' => (int)($p['body']['size'] ?? 0),
            'cid' => trim(hq_gw_hdr($hdrs, 'Content-ID'), '<> '), 'inline' => stripos(hq_gw_hdr($hdrs, 'Content-Disposition'), 'inline') === 0];
        return;
    }
    if (($mime === 'text/plain' || $mime === 'text/html') && isset($p['body']['data'])) {
        $raw = hq_gw_b64((string)$p['body']['data']);
        $cs = preg_match('/charset="?([\w\-]+)/i', hq_gw_hdr($hdrs, 'Content-Type'), $m) ? strtoupper($m[1]) : 'UTF-8';
        if ($cs !== 'UTF-8' && $cs !== 'US-ASCII') $raw = (string)@mb_convert_encoding($raw, 'UTF-8', $cs);
        $k = $mime === 'text/html' ? 'html' : 'text';
        if (!isset($o[$k])) $o[$k] = $raw;
    }
    foreach ($p['parts'] ?? [] as $c) hq_gw_parts($c, $o);
}

function hq_gw_mail_thread(string $id, bool $markRead = true): array {
    if (!preg_match('/^[A-Za-z0-9]{6,40}$/', $id)) throw new DomainException('Ungültige Nachricht.');
    $t = hq_gapi('GET', HQ_GW_GMAIL . '/threads/' . $id . '?format=full');
    $msgs = []; $unread = [];
    foreach ($t['messages'] ?? [] as $m) {
        $h = $m['payload']['headers'] ?? []; $o = ['att' => []];
        hq_gw_parts($m['payload'] ?? [], $o);
        if (in_array('UNREAD', $m['labelIds'] ?? [], true)) $unread[] = $m['id'];
        $msgs[] = ['id' => $m['id'], 'from' => hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($h, 'From')))[0] ?? ['name' => '', 'email' => ''],
            'to' => hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($h, 'To'))), 'cc' => hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($h, 'Cc'))),
            'replyTo' => hq_gw_addrs(hq_gw_mime_decode(hq_gw_hdr($h, 'Reply-To'))),
            'subject' => hq_gw_mime_decode(hq_gw_hdr($h, 'Subject')), 'date' => (int)(($m['internalDate'] ?? 0) / 1000),
            'msgid' => hq_gw_hdr($h, 'Message-ID'), 'refs' => hq_gw_hdr($h, 'References'),
            'text' => $o['text'] ?? '', 'html' => $o['html'] ?? '', 'att' => array_values(array_filter($o['att'], fn($a) => $a['id'] !== '')),
            'labels' => $m['labelIds'] ?? [], 'snippet' => html_entity_decode((string)($m['snippet'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8')];
    }
    if ($markRead && $unread) {
        try { hq_gapi('POST', HQ_GW_GMAIL . '/threads/' . $id . '/modify', ['removeLabelIds' => ['UNREAD']]); } catch (Throwable $e) {}
    }
    return ['id' => $t['id'], 'messages' => $msgs, 'me' => strtolower((string)hq_secret_get('g_email'))];
}

function hq_gw_mail_att(string $msg, string $att): string {
    if (!preg_match('/^[A-Za-z0-9]{6,40}$/', $msg) || !preg_match('/^[A-Za-z0-9_\-]{6,2000}$/', $att)) throw new DomainException('Ungültiger Anhang.');
    $j = hq_gapi('GET', HQ_GW_GMAIL . '/messages/' . $msg . '/attachments/' . $att);
    return hq_gw_b64((string)($j['data'] ?? ''));
}

/** Senden (neu oder als Antwort im selben Verlauf). Anhänge: [[name, mime, inhalt], …] */
function hq_gw_mail_send(array $in, array $att = []): array {
    $to = hq_valid_mails((string)($in['to'] ?? '')); if (!$to) throw new DomainException('Bitte einen Empfänger eintragen.');
    $cc = hq_valid_mails((string)($in['cc'] ?? '')); $bcc = hq_valid_mails((string)($in['bcc'] ?? ''));
    $subject = trim((string)($in['subject'] ?? '')); $text = (string)($in['text'] ?? '');
    if ($subject === '' && trim($text) === '') throw new DomainException('Bitte Betreff oder Text eintragen.');
    $thread = (string)($in['threadId'] ?? ''); $irt = trim((string)($in['inReplyTo'] ?? '')); $refs = trim((string)($in['references'] ?? ''));
    $f = hq_doc('settings', 'firma') ?? [];
    $fromName = trim((string)($in['fromName'] ?? '')) ?: (trim((string)($f['name'] ?? '')) ?: 'F18 Studio');
    $from = hq_secret_get('g_email') ?: 'me';
    $b = 'hqm' . bin2hex(random_bytes(8));
    $m = 'From: ' . hq_mime_header($fromName) . ' <' . $from . ">\r\nTo: " . implode(', ', $to) . "\r\n" . ($cc ? 'Cc: ' . implode(', ', $cc) . "\r\n" : '') . ($bcc ? 'Bcc: ' . implode(', ', $bcc) . "\r\n" : '')
       . 'Subject: ' . hq_mime_header($subject) . "\r\n" . ($irt !== '' && preg_match('/^<[^\s<>]+>$/', $irt) ? "In-Reply-To: $irt\r\nReferences: " . trim(preg_replace('/[^\x21-\x7E ]/', '', $refs) . ' ' . $irt) . "\r\n" : '')
       . "MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$b\"\r\n\r\n"
       . "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text)) . "\r\n";
    foreach ($att as [$name, $mime, $content]) {
        $m .= "--$b\r\nContent-Type: $mime; name=\"" . hq_mime_header($name) . "\"\r\nContent-Disposition: attachment; filename=\"" . hq_mime_header($name) . "\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($content)) . "\r\n";
    }
    $m .= "--$b--";
    $body = ['raw' => rtrim(strtr(base64_encode($m), '+/', '-_'), '=')];
    if ($thread !== '' && preg_match('/^[A-Za-z0-9]{6,40}$/', $thread)) $body['threadId'] = $thread;
    $r = hq_gapi('POST', HQ_GW_GMAIL . '/messages/send', $body);
    return ['ok' => true, 'id' => $r['id'] ?? '', 'threadId' => $r['threadId'] ?? $thread];
}

/** Mail-Anhang in einen Drive-Ordner legen (z. B. den Ordner des Clubs) */
function hq_gw_mail_save(array $in): array {
    $folder = hq_drive_id((string)($in['folder'] ?? '')) ?: (string)hq_secret_get('g_root');
    if ($folder === '') throw new DomainException('Kein Zielordner.');
    $name = trim(preg_replace('/[\/\\:*?"<>|\r\n]+/', '-', (string)($in['name'] ?? ''))) ?: 'Anhang';
    $mime = preg_match('#^[a-z]+/[a-z0-9.+\-]+$#i', (string)($in['mime'] ?? '')) ? (string)$in['mime'] : 'application/octet-stream';
    $data = hq_gw_mail_att((string)($in['msg'] ?? ''), (string)($in['att'] ?? ''));
    if ($data === '') throw new DomainException('Der Anhang ist leer.');
    return hq_gw_file_out(hq_drive_upload($name, $mime, $data, $folder) + ['mimeType' => $mime]);
}

function hq_gw_mail_modify(array $in): array {
    $id = (string)($in['id'] ?? ''); if (!preg_match('/^[A-Za-z0-9]{6,40}$/', $id)) throw new DomainException('Ungültige Nachricht.');
    $ok = ['INBOX', 'UNREAD', 'STARRED', 'TRASH', 'SPAM', 'IMPORTANT'];
    $add = array_values(array_intersect((array)($in['add'] ?? []), $ok)); $rem = array_values(array_intersect((array)($in['remove'] ?? []), $ok));
    if (in_array('TRASH', $add, true)) { hq_gapi('POST', HQ_GW_GMAIL . '/threads/' . $id . '/trash'); return ['ok' => true]; }
    hq_gapi('POST', HQ_GW_GMAIL . '/threads/' . $id . '/modify', ['addLabelIds' => $add, 'removeLabelIds' => $rem]);
    return ['ok' => true];
}

function hq_gw_mail_count(): array {
    $j = hq_gapi('GET', HQ_GW_GMAIL . '/labels/INBOX');
    return ['unread' => (int)($j['threadsUnread'] ?? 0), 'total' => (int)($j['threadsTotal'] ?? 0)];
}

/* ---------------- Kalender ---------------- */

const HQ_GW_CAL = 'https://www.googleapis.com/calendar/v3';

function hq_gw_cal_events(array $in): array {
    $from = (string)($in['from'] ?? date('Y-m-d')); $to = (string)($in['to'] ?? date('Y-m-d', strtotime('+14 days')));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new DomainException('Ungültiger Zeitraum.');
    $tz = new DateTimeZone(HQ_GW_TZ);
    $min = (new DateTimeImmutable($from . ' 00:00', $tz))->format(DATE_RFC3339); $max = (new DateTimeImmutable($to . ' 23:59:59', $tz))->format(DATE_RFC3339);
    $list = hq_gapi('GET', HQ_GW_CAL . '/users/me/calendarList?minAccessRole=reader');
    $cals = array_values(array_filter($list['items'] ?? [], fn($c) => !empty($c['selected']) || !empty($c['primary'])));
    $q = trim((string)($in['q'] ?? ''));
    $urls = [];
    foreach ($cals as $c) $urls[$c['id']] = HQ_GW_CAL . '/calendars/' . rawurlencode($c['id']) . '/events?singleEvents=true&orderBy=startTime&maxResults=250&timeZone=' . rawurlencode(HQ_GW_TZ) . '&timeMin=' . rawurlencode($min) . '&timeMax=' . rawurlencode($max) . ($q !== '' ? '&q=' . rawurlencode($q) : '');
    $res = hq_gapi_multi($urls); $ev = [];
    foreach ($cals as $c) {
        foreach (($res[$c['id']]['items'] ?? []) as $e) {
            if (($e['status'] ?? '') === 'cancelled') continue;
            $ev[] = ['id' => $e['id'], 'cal' => $c['id'], 'calName' => $c['summaryOverride'] ?? $c['summary'] ?? '', 'color' => $c['backgroundColor'] ?? '#579BFC',
                'title' => $e['summary'] ?? '(ohne Titel)', 'start' => $e['start']['dateTime'] ?? $e['start']['date'] ?? '', 'end' => $e['end']['dateTime'] ?? $e['end']['date'] ?? '',
                'allDay' => isset($e['start']['date']), 'location' => $e['location'] ?? '', 'desc' => mb_substr((string)($e['description'] ?? ''), 0, 2000),
                'link' => $e['htmlLink'] ?? '', 'meet' => $e['hangoutLink'] ?? '', 'attendees' => array_map(fn($a) => ['email' => $a['email'] ?? '', 'name' => $a['displayName'] ?? '', 'status' => $a['responseStatus'] ?? ''], $e['attendees'] ?? [])];
        }
    }
    usort($ev, fn($a, $b) => strcmp($a['start'], $b['start']));
    return ['events' => $ev, 'calendars' => array_map(fn($c) => ['id' => $c['id'], 'name' => $c['summaryOverride'] ?? $c['summary'] ?? '', 'color' => $c['backgroundColor'] ?? '', 'primary' => !empty($c['primary'])], $cals)];
}

function hq_gw_cal_create(array $in): array {
    $title = trim((string)($in['title'] ?? '')); if ($title === '') throw new DomainException('Bitte einen Titel eintragen.');
    $date = (string)($in['date'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) throw new DomainException('Bitte ein Datum wählen.');
    $allDay = !empty($in['allDay']) || (string)($in['time'] ?? '') === '';
    $ev = ['summary' => mb_substr($title, 0, 300), 'location' => mb_substr((string)($in['location'] ?? ''), 0, 300), 'description' => mb_substr((string)($in['desc'] ?? ''), 0, 4000)];
    if ($allDay) { $ev['start'] = ['date' => $date]; $ev['end'] = ['date' => date('Y-m-d', strtotime($date . ' +1 day'))]; }
    else {
        if (!preg_match('/^\d{2}:\d{2}$/', (string)$in['time'])) throw new DomainException('Ungültige Uhrzeit.');
        $dur = max(15, min(1440, (int)($in['minutes'] ?? 60)));
        $s = new DateTimeImmutable($date . ' ' . $in['time'], new DateTimeZone(HQ_GW_TZ));
        $ev['start'] = ['dateTime' => $s->format(DATE_RFC3339), 'timeZone' => HQ_GW_TZ]; $ev['end'] = ['dateTime' => $s->modify('+' . $dur . ' minutes')->format(DATE_RFC3339), 'timeZone' => HQ_GW_TZ];
    }
    $att = hq_valid_mails((string)($in['guests'] ?? ''));
    if ($att) $ev['attendees'] = array_map(fn($m) => ['email' => $m], $att);
    $e = hq_gapi('POST', HQ_GW_CAL . '/calendars/primary/events' . ($att ? '?sendUpdates=all' : ''), $ev);
    return ['ok' => true, 'id' => $e['id'] ?? '', 'link' => $e['htmlLink'] ?? ''];
}

/* ---------------- Schnittstelle (aus api.php) ---------------- */

const HQ_GW_TEXT_EXT = '/\.(md|markdown|mdx|txt|text|csv|tsv|json|jsonl|ya?ml|xml|html?|css|scss|js|mjs|cjs|ts|tsx|jsx|php|py|rb|sh|bash|zsh|ini|conf|cfg|log|env|sql|toml|vtt|srt|tex|bib|gitignore|htaccess)$/i';
const HQ_GW_OFFICE = [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'document', 'application/msword' => 'document', 'application/vnd.oasis.opendocument.text' => 'document', 'application/rtf' => 'document', 'text/rtf' => 'document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'spreadsheet', 'application/vnd.ms-excel' => 'spreadsheet', 'application/vnd.oasis.opendocument.spreadsheet' => 'spreadsheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation' => 'presentation', 'application/vnd.ms-powerpoint' => 'presentation', 'application/vnd.oasis.opendocument.presentation' => 'presentation',
];

function hq_gw_meta(string $id, string $fields = 'id,name,mimeType,size,modifiedTime'): array {
    if (!preg_match('/^[A-Za-z0-9_\-]{10,}$/', $id)) out(['error' => 'Ungültige Datei'], 400);
    return hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=' . rawurlencode($fields));
}
function hq_gw_is_text(string $mime, string $name): bool {
    if (isset(HQ_GW_OFFICE[$mime])) return false;
    if (str_starts_with($mime, 'text/') || preg_match('#^application/(json|xml|javascript|x-javascript|x-yaml|yaml|x-sh|sql|x-httpd-php|toml|ld\+json)$#', $mime)) return true;
    return (bool)preg_match(HQ_GW_TEXT_EXT, $name) && !str_starts_with($mime, 'application/vnd.google-apps.');
}
function hq_gw_media(string $id): array {
    [$code, $res] = hq_http('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?alt=media&supportsAllDrives=true', null, ['Authorization: Bearer ' . hq_g_token()], 120);
    if ($code >= 400) throw new DomainException('Google hat die Datei nicht geliefert (' . $code . ').');
    return [$code, $res];
}

/** Textdatei (Markdown, TXT, CSV, Code …) zum Bearbeiten im HQ laden */
function hq_gw_text(string $id): array {
    $f = hq_gw_meta($id);
    $mime = (string)($f['mimeType'] ?? ''); $name = (string)($f['name'] ?? '');
    if (!hq_gw_is_text($mime, $name)) out(['error' => 'Keine Textdatei.'], 415);
    if ((int)($f['size'] ?? 0) > 3 * 1024 * 1024) out(['error' => 'Die Datei ist zu groß für den Editor (über 3 MB) – bitte herunterladen.'], 413);
    [, $t] = hq_gw_media($id);
    $bom = str_starts_with($t, "\xEF\xBB\xBF"); if ($bom) $t = substr($t, 3);
    $enc = 'utf-8';
    if (!mb_check_encoding($t, 'UTF-8')) { $t = mb_convert_encoding($t, 'UTF-8', 'Windows-1252'); $enc = 'windows-1252'; }
    return ['id' => $f['id'], 'name' => $name, 'mime' => $mime, 'modified' => $f['modifiedTime'] ?? '', 'content' => $t, 'bom' => $bom, 'enc' => $enc];
}

/** Textdatei zurück nach Drive schreiben (neue Version derselben Datei); erkennt Änderungen von anderer Seite */
function hq_gw_text_save(array $in): array {
    $id = (string)($in['id'] ?? ''); $content = (string)($in['content'] ?? '');
    if (strlen($content) > 3 * 1024 * 1024) out(['error' => 'Zu groß (über 3 MB).'], 413);
    $f = hq_gw_meta($id);
    $mime = (string)($f['mimeType'] ?? ''); $name = (string)($f['name'] ?? '');
    if (!hq_gw_is_text($mime, $name)) out(['error' => 'Keine Textdatei.'], 415);
    $base = (string)($in['base'] ?? '');
    if ($base !== '' && empty($in['force']) && ($f['modifiedTime'] ?? '') !== $base) out(['error' => 'Die Datei wurde inzwischen an anderer Stelle geändert.', 'code' => 'konflikt'], 409);
    if (($in['enc'] ?? '') === 'windows-1252') { $c = @mb_convert_encoding($content, 'Windows-1252', 'UTF-8'); if (is_string($c) && mb_convert_encoding($c, 'UTF-8', 'Windows-1252') === $content) $content = $c; }
    if (!empty($in['bom'])) $content = "\xEF\xBB\xBF" . $content;
    $r = hq_gapi('PATCH', 'https://www.googleapis.com/upload/drive/v3/files/' . rawurlencode($id) . '?uploadType=media&supportsAllDrives=true&fields=id,modifiedTime', $content, ['Content-Type: ' . ($mime !== '' ? $mime : 'text/plain')]);
    return ['ok' => true, 'modified' => $r['modifiedTime'] ?? ''];
}

/** Word, Excel, PowerPoint (auch OpenDocument): über eine kurzlebige Google-Kopie in PDF umwandeln, Ergebnis zwischenspeichern */
function hq_gw_office(string $id): void {
    $f = hq_gw_meta($id);
    $mime = (string)($f['mimeType'] ?? '');
    $kind = HQ_GW_OFFICE[$mime] ?? null;
    if (!$kind) out(['error' => 'Kein Office-Dokument.'], 415);
    if ((int)($f['size'] ?? 0) > 50 * 1024 * 1024) out(['error' => 'Zu groß für die Vorschau – bitte herunterladen.'], 413);
    $dir = hq_data_dir() . '/vorschau'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $cache = $dir . '/' . sha1($id . '|' . ($f['modifiedTime'] ?? '')) . '.pdf';
    if (!is_file($cache)) {
        $tmp = hq_gapi('POST', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '/copy?supportsAllDrives=true&fields=id', ['name' => 'HQ-Vorschau (wird sofort gelöscht) ' . ($f['name'] ?? ''), 'mimeType' => 'application/vnd.google-apps.' . $kind]);
        $tid = (string)($tmp['id'] ?? '');
        try {
            [$code, $pdf] = hq_http('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($tid) . '/export?mimeType=application%2Fpdf', null, ['Authorization: Bearer ' . hq_g_token()], 120);
            if ($code >= 400 || !str_starts_with($pdf, '%PDF')) throw new DomainException('Google konnte die Datei nicht umwandeln (' . $code . ').');
        } finally {
            // nur die eben angelegte Vorschau-Kopie entfernen – das Original bleibt unberührt
            if ($tid !== '') { try { hq_gapi('DELETE', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($tid) . '?supportsAllDrives=true'); } catch (Throwable $e) { try { hq_gapi('PATCH', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($tid) . '?supportsAllDrives=true', ['trashed' => true]); } catch (Throwable $e2) { error_log('F18 HQ Vorschau-Kopie nicht entfernt: ' . $tid); } } }
        }
        file_put_contents($cache, $pdf);
        foreach (glob($dir . '/*.pdf') ?: [] as $old) if (filemtime($old) < time() - 14 * 86400) @unlink($old);
    }
    header('Content-Type: application/pdf');
    header('Content-Length: ' . filesize($cache));
    header('Content-Disposition: inline; filename="Vorschau.pdf"');
    header('Cache-Control: private, max-age=300');
    readfile($cache);
    exit;
}

/** Google Docs, Tabellen, Präsentationen, Zeichnungen als PDF anzeigen – funktioniert auch, wenn der Browser Google-Einbettungen blockiert */
function hq_gw_export(string $id): void {
    $f = hq_gw_meta($id);
    $mime = (string)($f['mimeType'] ?? '');
    if (!in_array($mime, ['application/vnd.google-apps.document', 'application/vnd.google-apps.spreadsheet', 'application/vnd.google-apps.presentation', 'application/vnd.google-apps.drawing'], true)) out(['error' => 'Für diese Google-Datei gibt es keine Vorschau.'], 415);
    $dir = hq_data_dir() . '/vorschau'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $cache = $dir . '/' . sha1('g|' . $id . '|' . ($f['modifiedTime'] ?? '')) . '.pdf';
    if (!is_file($cache)) {
        [$code, $pdf] = hq_http('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '/export?mimeType=application%2Fpdf', null, ['Authorization: Bearer ' . hq_g_token()], 120);
        if ($code >= 400 || !str_starts_with($pdf, '%PDF')) out(['error' => $code === 403 ? 'Die Datei ist zu groß für die Vorschau – bitte in Google öffnen.' : 'Google konnte keine Vorschau erzeugen (' . $code . ').'], 502);
        file_put_contents($cache, $pdf);
        foreach (glob($dir . '/*.pdf') ?: [] as $old) if (filemtime($old) < time() - 14 * 86400) @unlink($old);
    }
    header('Content-Type: application/pdf');
    header('Content-Length: ' . filesize($cache));
    header('Content-Disposition: inline; filename="Vorschau.pdf"');
    header('Cache-Control: private, no-cache');
    readfile($cache);
    exit;
}

/** Vorschaubild, das Google für fast jede Datei erzeugt (PSD, AI, ZIP-Inhalte nicht, aber viele Bild- und Layoutformate) */
function hq_gw_thumb(string $id): void {
    $f = hq_gw_meta($id, 'id,thumbnailLink,hasThumbnail');
    $u = (string)($f['thumbnailLink'] ?? '');
    if ($u === '' || !preg_match('#^https://[a-z0-9.\-]+\.(googleusercontent|google)\.com/#', $u)) out(['error' => 'Kein Vorschaubild'], 404);
    $u = preg_replace('/=s\d+$/', '=s1600', $u);
    $ch = curl_init(hq_g_url($u));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 40, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . hq_g_token()]]);
    $img = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $ct = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE); curl_close($ch);
    if (!is_string($img) || $code >= 400 || !preg_match('#^image/(png|jpeg|gif|webp)#', $ct)) out(['error' => 'Kein Vorschaubild'], 404);
    header('Content-Type: ' . explode(';', $ct)[0]);
    header('Cache-Control: private, max-age=600');
    echo $img; exit;
}

/** Datei-Inhalt über das verbundene Konto ausliefern (PDF, Bilder, Video, Audio) – unabhängig von der Google-Anmeldung im Browser */
function hq_gw_raw(string $id, bool $download): void {
    if (!preg_match('/^[A-Za-z0-9_\-]{10,}$/', $id)) out(['error' => 'Ungültige Datei'], 400);
    $f = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?supportsAllDrives=true&fields=id,name,mimeType,size');
    $mime = (string)($f['mimeType'] ?? '');
    if (str_starts_with($mime, 'application/vnd.google-apps.')) out(['error' => 'Google-Dateien bitte in Google öffnen.'], 415);
    if (!$download && !preg_match('#^(application/pdf|image/(png|jpeg|gif|webp|heic|avif|svg\+xml|bmp)|video/(mp4|quicktime|webm)|audio/(mpeg|mp4|wav|x-wav|aac|ogg))$#', $mime)) out(['error' => 'Für diese Datei gibt es keine direkte Ansicht.'], 415);
    if (!$download && (int)($f['size'] ?? 0) > 300 * 1024 * 1024) out(['error' => 'Datei zu groß für die Vorschau – bitte herunterladen.'], 413);
    $name = preg_replace('/[\r\n"\\\\]+/', '_', (string)($f['name'] ?? 'Datei')) ?: 'Datei';
    $ch = curl_init(hq_g_url('https://www.googleapis.com/drive/v3/files/' . rawurlencode($id) . '?alt=media&supportsAllDrives=true'));
    $started = false;
    curl_setopt_array($ch, [CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . hq_g_token()], CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 600,
        CURLOPT_WRITEFUNCTION => function ($ch, $chunk) use (&$started, $mime, $name, $download, $f) {
            if (!$started) {
                if ((int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE) >= 400) return 0;
                $started = true;
                header('Content-Type: ' . ($mime !== '' ? $mime : 'application/octet-stream'));
                if (!empty($f['size'])) header('Content-Length: ' . (int)$f['size']);
                header('Content-Disposition: ' . ($download ? 'attachment' : 'inline') . "; filename=\"" . $name . "\"; filename*=UTF-8''" . rawurlencode((string)($f['name'] ?? 'Datei')));
                header('X-Content-Type-Options: nosniff');
                if ($mime === 'image/svg+xml' || $download) header("Content-Security-Policy: sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'");
                header('Cache-Control: private, max-age=300');
            }
            echo $chunk; flush();
            return strlen($chunk);
        }]);
    curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if (!$started) out(['error' => 'Google hat die Datei nicht geliefert (' . $code . ').'], 502);
    exit;
}

function hq_gw_api(string $a, string $user): void {
    if (!str_starts_with($a, 'gw_')) return;
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $in = $post ? (json_decode((string)file_get_contents('php://input'), true) ?: []) : $_GET;
    try {
        if (!hq_secret_get('g_refresh')) out(['error' => 'Google ist noch nicht verbunden. Ein Admin verbindet es unter Einstellungen → Google Workspace.', 'code' => 'nicht_verbunden'], 400);
        $miss = hq_gw_missing();
        if ((str_starts_with($a, 'gw_mail') && in_array('mail', $miss, true)) || (str_starts_with($a, 'gw_cal') && in_array('kalender', $miss, true)))
            out(['error' => 'Für Posteingang und Kalender muss Google einmal neu verbunden werden (Einstellungen → Google Workspace → Neu verbinden).', 'code' => 'neu_verbinden'], 400);
        switch ($a) {
            case 'gw_status': out(['missing' => $miss, 'email' => hq_secret_get('g_email') ?? '', 'root' => hq_secret_get('g_root') ?? '']);
            case 'gw_files': out(hq_gw_files($in));
            case 'gw_file': out(hq_gw_file((string)($in['id'] ?? '')));
            case 'gw_text': out(hq_gw_text((string)($in['id'] ?? '')));
            case 'gw_text_save': if ($post) out(hq_gw_text_save($in)); break;
            case 'gw_office': hq_gw_office((string)($in['id'] ?? ''));
            case 'gw_export': hq_gw_export((string)($in['id'] ?? ''));
            case 'gw_thumb': hq_gw_thumb((string)($in['id'] ?? ''));
            case 'gw_raw': hq_gw_raw((string)($in['id'] ?? ''), !empty($in['download']));
            case 'gw_create': if ($post) out(hq_gw_create($in)); break;
            case 'gw_upload': if ($post) out(hq_gw_upload_start($in)); break;
            case 'gw_rename': if ($post) out(hq_gw_rename($in)); break;
            case 'gw_trash': if ($post) out(hq_gw_trash($in)); break;
            case 'gw_mail_list': out(hq_gw_mail_list($in));
            case 'gw_mail_count': out(hq_gw_mail_count());
            case 'gw_mail_thread': out(hq_gw_mail_thread((string)($in['id'] ?? ''), ($in['read'] ?? '1') !== '0'));
            case 'gw_mail_send': if ($post) out(hq_gw_mail_send($in)); break;
            case 'gw_mail_modify': if ($post) out(hq_gw_mail_modify($in)); break;
            case 'gw_mail_save': if ($post) out(hq_gw_mail_save($in)); break;
            case 'gw_mail_att':
                $data = hq_gw_mail_att((string)($in['msg'] ?? ''), (string)($in['att'] ?? ''));
                $name = preg_replace('/[\r\n"\\\\]+/', '_', (string)($in['name'] ?? 'Anhang')) ?: 'Anhang';
                $mime = preg_match('#^[a-z]+/[a-z0-9.+\-]+$#i', (string)($in['mime'] ?? '')) ? (string)$in['mime'] : 'application/octet-stream';
                header_remove('Content-Type'); header('Content-Type: ' . $mime); header('Content-Length: ' . strlen($data));
                header('Content-Disposition: ' . (!empty($in['view']) && preg_match('#^(image/(png|jpe?g|gif|webp)|application/pdf)$#i', $mime) ? 'inline' : 'attachment') . '; filename="' . $name . '"; filename*=UTF-8\'\'' . rawurlencode((string)($in['name'] ?? 'Anhang')));
                header("Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
                echo $data; exit;
            case 'gw_cal_events': out(hq_gw_cal_events($in));
            case 'gw_cal_create': if ($post) out(hq_gw_cal_create($in)); break;
        }
        out(['error' => 'unknown_action'], 400);
    } catch (DomainException $e) {
        $msg = $e->getMessage();
        if (preg_match('/insufficient|scope|403/i', $msg)) out(['error' => 'Google verweigert den Zugriff. Bitte unter Einstellungen → Google Workspace einmal „Neu verbinden“. (' . $msg . ')', 'code' => 'neu_verbinden'], 400);
        out(['error' => $msg], 400);
    } catch (RuntimeException $e) {
        out(['error' => $e->getMessage()], 502);
    }
}
