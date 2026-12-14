<?php
// F18 HQ – Daten-Schnittstelle
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/beleg.php';
require __DIR__ . '/gapi.php';
require __DIR__ . '/werk.php';
require __DIR__ . '/ablage.php';
require __DIR__ . '/gwork.php';
require __DIR__ . '/docs.php';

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
    hq_gw_api($a, $user); // Google-Arbeitsplatz: Dateien, Posteingang, Kalender (gw_…)
    hq_docs_api($a, $user); // Docs: Versionen und PDF (doc_…)
    if ($a === 'desk_diag' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        // Messwerte aus dem Google-Fenster der Mac-App (Darstellungsprobleme); landen nur im Server-Log
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        error_log('F18 DIAG ' . substr(preg_replace('/[\r\n]+/', ' ', (string)($in['data'] ?? '')), 0, 20000));
        out(['ok' => true]);
    }
    if ($a === 'pull') {
        try { if (hq_daily_backup()) hq_drive_mirror(); } catch (Throwable $e) { error_log('F18 HQ Sicherung: ' . $e->getMessage()); }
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
        // Drive-Ablage nachziehen: Status-Wechsel verschiebt den Club-Ordner, neue Projekte bekommen den Ordner ihres Clubs
        try {
            if ($col === 'clubs' && in_array($mode, ['set', 'update'], true) && (array_key_exists('phase', $data) || array_key_exists('archiviert', $data)) && hq_ab_ready()) hq_ab_sync($id);
            if ($col === 'projects' && in_array($mode, ['set', 'update'], true) && hq_ab_ready() && ($pd = hq_doc('projects', $id)) && !empty($pd['clubId']) && empty($pd['driveFolder'])) {
                if ($cf = hq_ab_club((string)$pd['clubId'], true)) hq_put('projects', $id, ['driveFolder' => $cf], 'update', $user, true);
            }
        } catch (Throwable $e) { error_log('F18 HQ Ablage (write): ' . $e->getMessage()); }
        out(['ok' => true, 'rev' => $rev]);
    }
    if ($a === 'export') {
        $res = hq_export_array();
        header('Content-Disposition: attachment; filename="f18-hq-sicherung-' . date('Y-m-d') . '.json"');
        echo json_encode($res, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }
    // --- GoBD: Belege festschreiben (alles in einer Transaktion: Nummer, PDF/ZUGFeRD, Archiv, Sperre)
    if (in_array($a, ['rechnung_stellen', 'rechnung_storno', 'angebot_senden', 'mahnung'], true) && $_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!hq_pdf_ready()) out(['error' => 'Die PDF-Bibliothek ist auf dem Server noch nicht installiert. Bitte später erneut versuchen.'], 500);
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        $id = (string)($in['id'] ?? '');
        $col = $a === 'angebot_senden' ? 'angebote' : 'rechnungen';
        $db = hq_db(); $written = [];
        $fail = function (string $m) { throw new DomainException($m); };
        $db->exec('BEGIN IMMEDIATE');
        try {
            $d = hq_valid_id($id) ? hq_doc($col, $id) : null;
            if (!$d) $fail('Beleg nicht gefunden.');
            $now = gmdate('c'); $today = date('Y-m-d');
            $log = function (array &$doc, string $text) use ($now, $user) { $doc['verlauf'] = array_slice(array_merge(is_array($doc['verlauf'] ?? null) ? $doc['verlauf'] : [], [['t' => $now, 'who' => $user, 'text' => $text]]), -300); };
            $res = ['ok' => true];
            if ($a === 'rechnung_stellen') {
                if (($d['status'] ?? 'entwurf') !== 'entwurf') $fail('Diese Rechnung ist bereits gestellt.');
                $f = hq_firma(); if ($m = hq_check_firma($f)) $fail($m);
                $e = hq_empf($d); if ($m = hq_check_recipient($e)) $fail($m);
                if (empty($d['positionen'])) $fail('Bitte mindestens eine Position eintragen.');
                $nr = hq_next_number_tx($db, 'R');
                $d = array_merge($d, ['nr' => $nr, 'art' => 'rechnung', 'datum' => $today, 'faellig' => date('Y-m-d', strtotime('+' . ((int)$f['zahlungsziel'] ?: 14) . ' days')), 'status' => 'gestellt', 'gestelltAm' => $now, 'gestelltVon' => $user, 'firma' => $f, 'empf' => $e]);
                if (empty($d['leistungVon']) && empty($d['leistungsdatum'])) $d['leistungsdatum'] = $today;
                $d['summen'] = hq_summen($d, $f);
                $xml = hq_zugferd_xml($d, $f, 'rechnung');
                if ($errs = hq_zugferd_validate($xml)) $fail('Die E-Rechnung ist nicht gültig: ' . $errs[0]);
                $pdf = hq_zugferd_pdf(hq_render_pdf(hq_beleg_html($d, $f, 'rechnung', ['zugferd' => true])), $xml);
                $d['archivId'] = hq_archive_put($db, 'rechnung', 'rechnungen', $id, $nr, $d, $pdf, $xml, $user, $written);
                $log($d, 'Rechnung ' . $nr . ' gestellt und unveränderbar archiviert (PDF mit ZUGFeRD)');
                hq_put_tx($db, 'rechnungen', $id, $d, 'set', $user, true);
                $res += ['nr' => $nr, 'archivId' => $d['archivId']];
            }
            if ($a === 'rechnung_storno') {
                if (!in_array($d['status'] ?? '', ['gestellt', 'bezahlt'], true) || ($d['art'] ?? 'rechnung') === 'storno') $fail('Nur gestellte Rechnungen können storniert werden.');
                $f = hq_firma(); if ($m = hq_check_firma($f)) $fail($m);
                $sid = 'r-' . bin2hex(random_bytes(6));
                $nr = hq_next_number_tx($db, 'R');
                $neg = array_map(fn($p) => array_merge($p, ['menge' => -1 * (float)($p['menge'] ?? 0)]), $d['positionen'] ?? []);
                $s = ['nr' => $nr, 'art' => 'storno', 'status' => 'storno', 'clubId' => $d['clubId'] ?? null, 'projektId' => $d['projektId'] ?? null, 'refId' => $id, 'refNr' => $d['nr'], 'refDatum' => $d['datum'],
                      'datum' => $today, 'titel' => 'Storno zu ' . $d['nr'] . (!empty($d['titel']) ? ' · ' . $d['titel'] : ''), 'empf' => hq_empf($d), 'anrede' => $d['anrede'] ?? 'Sehr geehrte Damen und Herren,',
                      'leistungVon' => $d['leistungVon'] ?? null, 'leistungBis' => $d['leistungBis'] ?? null, 'leistungsdatum' => $d['leistungsdatum'] ?? $d['datum'], 'positionen' => $neg, 'mwst' => $d['mwst'] ?? 19,
                      'grund' => (string)($in['grund'] ?? ''), 'gestelltAm' => $now, 'gestelltVon' => $user, 'firma' => $f, 'angelegt' => $now, 'von' => $user, 'verlauf' => []];
                if ($s['grund'] !== '') $s['einleitung'] = 'hiermit stornieren wir die Rechnung ' . $d['nr'] . ' vom ' . hq_dt($d['datum']) . ' vollständig. Grund: ' . $s['grund'];
                $s['summen'] = hq_summen($s, $f);
                $xml = hq_zugferd_xml($s, $f, 'storno');
                if ($errs = hq_zugferd_validate($xml)) $fail('Die E-Rechnung ist nicht gültig: ' . $errs[0]);
                $pdf = hq_zugferd_pdf(hq_render_pdf(hq_beleg_html($s, $f, 'storno', ['zugferd' => true])), $xml);
                $s['archivId'] = hq_archive_put($db, 'storno', 'rechnungen', $sid, $nr, $s, $pdf, $xml, $user, $written);
                $log($s, 'Stornorechnung ' . $nr . ' zu ' . $d['nr'] . ' gestellt und archiviert');
                hq_put_tx($db, 'rechnungen', $sid, $s, 'set', $user, true);
                $d['status'] = 'storniert'; $d['stornoId'] = $sid; $d['stornoNr'] = $nr; $d['storniertAm'] = $now;
                $log($d, 'Storniert durch ' . $nr . ($s['grund'] !== '' ? ' (' . $s['grund'] . ')' : ''));
                hq_put_tx($db, 'rechnungen', $id, $d, 'set', $user, true);
                $res += ['nr' => $nr, 'stornoId' => $sid];
            }
            if ($a === 'angebot_senden') {
                if (($d['status'] ?? 'entwurf') !== 'entwurf') $fail('Dieses Angebot wurde bereits gesendet.');
                if (empty($d['positionen'])) $fail('Bitte mindestens eine Position eintragen.');
                $f = hq_firma(); $e = hq_empf($d); if ($e['name'] === '') $fail('Bitte den Empfänger eintragen.');
                if (empty($d['nr'])) $d['nr'] = hq_next_number_tx($db, 'A');
                $d = array_merge($d, ['status' => 'gesendet', 'gesendetAm' => $today, 'firma' => $f, 'empf' => $e]);
                $d['summen'] = hq_summen($d, $f);
                $pdf = hq_render_pdf(hq_beleg_html($d, $f, 'angebot'));
                $d['archivId'] = hq_archive_put($db, 'angebot', 'angebote', $id, (string)$d['nr'], $d, $pdf, null, $user, $written);
                $log($d, 'Als gesendet markiert und archiviert');
                hq_put_tx($db, 'angebote', $id, $d, 'set', $user, true);
                $res += ['nr' => (string)$d['nr'], 'archivId' => $d['archivId'], 'netto' => $d['summen']['netto']];
            }
            if ($a === 'mahnung') {
                if (($d['status'] ?? '') !== 'gestellt') $fail('Eine Zahlungserinnerung geht nur für offene Rechnungen.');
                $f = is_array($d['firma'] ?? null) ? array_merge($d['firma'], array_intersect_key(hq_firma(), array_flip(['iban', 'bic', 'bank', 'telefon', 'email']))) : hq_firma();
                $stufe = count(is_array($d['mahnungen'] ?? null) ? $d['mahnungen'] : []) + 1;
                $pdf = hq_render_pdf(hq_beleg_html($d, $f, 'mahnung', ['stufe' => $stufe, 'datum' => $today]));
                $aid = hq_archive_put($db, 'mahnung', 'rechnungen', $id, (string)$d['nr'], ['rechnung' => $d['nr'], 'stufe' => $stufe, 'datum' => $today], $pdf, null, $user, $written);
                $d['mahnungen'] = array_merge(is_array($d['mahnungen'] ?? null) ? $d['mahnungen'] : [], [['t' => $now, 'who' => $user, 'stufe' => $stufe, 'archivId' => $aid]]);
                $log($d, ($stufe > 1 ? $stufe . '. ' : '') . 'Zahlungserinnerung erstellt und archiviert');
                hq_put_tx($db, 'rechnungen', $id, $d, 'set', $user, true);
                $res += ['archivId' => $aid];
            }
            $db->exec('COMMIT');
            // Ablage in Google Drive: zentral unter 00 Verwaltung und im Kunden-Ordner (Fehler blockieren nichts)
            try {
                $aid = (int)($res['archivId'] ?? 0);
                if ($a === 'rechnung_storno') { $sd = hq_doc('rechnungen', (string)$res['stornoId']); $aid = (int)($sd['archivId'] ?? 0); }
                $row = $aid ? hq_archive_row($aid) : null;
                if ($row) {
                    $pdf = (string)file_get_contents(hq_data_dir() . '/' . $row['datei']);
                    $fname = (['rechnung' => 'Rechnung', 'storno' => 'Stornorechnung', 'angebot' => 'Angebot', 'mahnung' => 'Zahlungserinnerung'][$row['art']] ?? 'Beleg') . ' ' . $row['nr'] . ($row['art'] === 'mahnung' ? ' ' . date('Y-m-d') : '') . '.pdf';
                    hq_ab_zentral($col === 'angebote' ? 'Angebote' : 'Rechnungen', $fname, $pdf);
                    if (!empty($d['clubId']) && hq_ab_put((string)$d['clubId'], HQ_AB_SUB_ANGEBOT, $fname, 'application/pdf', $pdf, true)) $res['drive'] = true;
                }
            } catch (Throwable $e) { error_log('F18 HQ Drive-Ablage: ' . $e->getMessage()); }
            out($res);
        } catch (Throwable $e) {
            $db->exec('ROLLBACK');
            foreach ($written as $w) { @chmod($w, 0640); @unlink($w); }
            if ($e instanceof DomainException) out(['error' => $e->getMessage()], 400);
            error_log('F18 HQ Beleg: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
            out(['error' => 'Der Beleg konnte nicht erstellt werden (' . substr($e->getMessage(), 0, 160) . ').'], 500);
        }
    }
    // --- Google Workspace: Status, Einstellungen, Drive, Gmail
    if ($a === 'google_status') out(hq_g_status());
    if (in_array($a, ['google_config', 'google_settings', 'google_disconnect', 'google_mirror'], true)) {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'invalid_argument'], 400);
        if (!hq_is_admin()) out(['error' => 'Nur Admins können die Google-Verbindung ändern.'], 403);
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        try {
            if ($a === 'google_config') {
                $cid = trim((string)($in['client_id'] ?? '')); $sec = trim((string)($in['client_secret'] ?? ''));
                if (!preg_match('/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/', $cid)) out(['error' => 'Die Client-ID sieht nicht richtig aus (endet auf .apps.googleusercontent.com).'], 400);
                if (strlen($sec) < 10) out(['error' => 'Bitte das Client-Secret eintragen.'], 400);
                hq_secret_set('g_client_id', $cid); hq_secret_set('g_client_secret', $sec);
            }
            if ($a === 'google_settings') {
                foreach (['root' => 'g_root', 'backup' => 'g_backup'] as $k => $sk) if (array_key_exists($k, $in)) {
                    $v = trim((string)$in[$k]); $id = $v === '' ? '' : hq_drive_id($v);
                    if ($v !== '' && $id === '') out(['error' => 'Bitte einen Link zu einem Drive-Ordner einfügen.'], 400);
                    if ($id !== '' && hq_secret_get('g_refresh')) hq_drive_meta($id);
                    hq_secret_set($sk, $id ?: null);
                }
                if (array_key_exists('belegeKopie', $in)) hq_secret_set('g_belege_kopie', $in['belegeKopie'] ? '1' : '0');
            }
            if ($a === 'google_disconnect') { foreach (['g_refresh', 'g_access', 'g_email'] as $k) hq_secret_set($k, null); }
            if ($a === 'google_mirror') { $r = hq_drive_mirror(); if (empty($r['ok'])) out(['error' => $r['error'] ?? 'Bitte zuerst Google verbinden und einen Sicherungsordner wählen.'], 400); out(hq_g_status() + ['dateien' => $r['dateien']]); }
            out(hq_g_status());
        } catch (DomainException $e) { out(['error' => $e->getMessage()], 400); }
    }
    // --- Akquise-Unterlagen am Club (Werkstatt)
    if (in_array($a, ['werk_check', 'werk_brief', 'werk_score', 'unterlage_del'], true) && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        $cid = (string)($in['club'] ?? '');
        if (!hq_valid_id($cid) || !($c = hq_doc('clubs', $cid))) out(['error' => 'Club nicht gefunden.'], 404);
        $kurz = hq_short_name((string)($c['name'] ?? $cid)); $tag = date('Y-m-d');
        try {
            if ($a === 'werk_check') {
                if (empty($c['website'])) out(['error' => 'Bitte zuerst die Website des Clubs eintragen.'], 400);
                $j = hq_werk('check', ['name' => (string)$c['name'], 'website' => (string)$c['website']]);
                $r = $j['result'] ?? [];
                $also = ['score' => $j['score'], 'mb' => $r['mb'] ?? null, 'kleineTipp' => $r['smallTargets'] ?? null, 'telLink' => !empty($r['tel']) ? 'Ja' : 'Nein',
                    'cms' => (string)($r['cms'] ?? ''), 'beobachtungen' => array_values($j['beobachtungen'] ?? []), 'beobachtung' => (string)(($j['beobachtungen'] ?? [''])[0] ?? ''), 'checkDatum' => $tag];
                foreach (['email' => 'email', 'telefon' => 'phone'] as $k => $rk) if (empty($c[$k]) && !empty($r[$rk])) $also[$k] = (string)$r[$rk];
                $item = hq_unterlage_save($cid, $c, 'website-check', "Website-Check $kurz $tag.pdf", 'application/pdf', base64_decode((string)$j['pdf']), $user, $also);
                out(['ok' => true, 'item' => $item, 'score' => $j['score'], 'beobachtungen' => $also['beobachtungen']]);
            }
            if ($a === 'werk_brief') {
                $clean = fn($v, $n) => array_values(array_filter(array_map(fn($x) => trim(mb_substr((string)$x, 0, 400)), is_array($v) ? array_slice($v, 0, $n) : []), 'strlen'));
                $q = ['club' => trim((string)($in['clubname'] ?? $c['name'])), 'empfaenger' => $clean($in['empfaenger'] ?? [], 8), 'datum' => date('d.m.Y'),
                    'anrede' => trim((string)($in['anrede'] ?? '')) ?: 'Sehr geehrte Damen und Herren,', 'beobachtungen' => $clean($in['beobachtungen'] ?? [], 4),
                    'anlage' => trim((string)($in['anlage'] ?? '')), 'mitQr' => !empty($in['mitQr'])];
                if (!$q['empfaenger']) out(['error' => 'Bitte die Anschrift eintragen.'], 400);
                if (!$q['beobachtungen']) out(['error' => 'Bitte mindestens eine Beobachtung eintragen.'], 400);
                if ($q['anlage'] === '') unset($q['anlage']);
                $j = hq_werk('brief', $q, 60);
                $item = hq_unterlage_save($cid, $c, 'anschreiben', "Anschreiben $kurz $tag.docx", 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', base64_decode((string)$j['docx']), $user);
                out(['ok' => true, 'item' => $item]);
            }
            if ($a === 'werk_score') {
                $platz = is_array($in['platz'] ?? null) ? $in['platz'] : json_decode((string)($in['platz'] ?? ''), true);
                if (!is_array($platz)) out(['error' => 'Die Platzdaten sind kein gültiges JSON.'], 400);
                $dir = hq_unterlagen_dir($cid);
                if (!empty($in['logo'])) {
                    $logo = base64_decode((string)$in['logo'], true);
                    if ($logo === false || strlen($logo) > 5_000_000 || !in_array(substr($logo, 0, 4), ["\x89PNG", "\xFF\xD8\xFF\xE0", "\xFF\xD8\xFF\xE1", "\xFF\xD8\xFF\xDB"], true)) out(['error' => 'Bitte das Logo als PNG oder JPG (max. 5 MB) hochladen.'], 400);
                    file_put_contents($dir . '/logo.bin', $logo, LOCK_EX);
                }
                if (!is_file($dir . '/logo.bin')) out(['error' => 'Bitte ein Logo des Clubs hochladen.'], 400);
                $q = ['platz' => $platz, 'logo' => base64_encode((string)file_get_contents($dir . '/logo.bin')), 'layout' => (string)($in['layout'] ?? ($c['scoreLayout'] ?? 'zufall'))];
                foreach (['oben', 'unten', 'links', 'rechts'] as $k) if (!empty($in[$k]) && preg_match('/^\d{1,2}(,\d{1,2})*$/', (string)$in[$k])) $q[$k] = (string)$in[$k];
                $j = hq_werk('scorekarte', $q);
                $lay = (string)($j['layout'] ?? '');
                $item = hq_unterlage_save($cid, $c, 'scorekarte', "Scorekarte $kurz ($lay) $tag.pdf", 'application/pdf', base64_decode((string)$j['pdf']), $user,
                    ['platz' => $platz, 'scoreLayout' => $lay, 'logoDa' => true]);
                out(['ok' => true, 'item' => $item, 'layout' => $lay]);
            }
            if ($a === 'unterlage_del') {
                $f = basename((string)($in['f'] ?? ''));
                $list = array_values(array_filter($c['unterlagen'] ?? [], fn($x) => ($x['f'] ?? '') !== $f));
                hq_put('clubs', $cid, ['unterlagen' => $list], 'update', $user);
                if (preg_match('/^[0-9]{8}-[0-9]{6}-[a-z\-]+\.(pdf|docx)$/', $f)) @unlink(hq_unterlagen_dir($cid) . '/' . $f);
                out(['ok' => true]);
            }
        } catch (DomainException $e) { out(['error' => $e->getMessage()], 400); }
    }
    if ($a === 'unterlage') {
        $cid = (string)($_GET['club'] ?? ''); $f = basename((string)($_GET['f'] ?? ''));
        if (!hq_valid_id($cid) || !preg_match('/^[0-9]{8}-[0-9]{6}-[a-z\-]+\.(pdf|docx)$/', $f, $m)) out(['error' => 'not_found'], 404);
        $c = hq_doc('clubs', $cid); $p = hq_unterlagen_dir($cid) . '/' . $f;
        $it = null; foreach (($c['unterlagen'] ?? []) as $x) if (($x['f'] ?? '') === $f) $it = $x;
        if (!$it || !is_file($p)) out(['error' => 'not_found'], 404);
        header('Content-Type: ' . ($m[1] === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
        header('Content-Disposition: ' . (isset($_GET['dl']) || $m[1] !== 'pdf' ? 'attachment' : 'inline') . "; filename*=UTF-8''" . rawurlencode((string)$it['name']));
        header('Content-Length: ' . filesize($p));
        readfile($p); exit;
    }
    if ($a === 'werk_status') out(['ok' => hq_werk_ok()]);
    if ($a === 'drive_list') {
        try {
            $id = hq_drive_id((string)($_GET['folder'] ?? ''));
            if ($id === '') out(['error' => 'Kein Ordner angegeben.'], 400);
            $meta = hq_drive_meta($id);
            out(['folder' => ['id' => $meta['id'], 'name' => $meta['name'], 'link' => $meta['webViewLink'] ?? ''], 'files' => array_map(fn($f) => ['id' => $f['id'], 'name' => $f['name'], 'mime' => $f['mimeType'], 'modified' => $f['modifiedTime'] ?? '', 'link' => $f['webViewLink'] ?? '', 'icon' => $f['iconLink'] ?? '', 'folder' => $f['mimeType'] === 'application/vnd.google-apps.folder'], hq_drive_list($id))]);
        } catch (DomainException $e) { out(['error' => $e->getMessage()], 400); }
    }
    if ($a === 'drive_folder_create' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        try {
            $col = (string)($in['col'] ?? ''); $docid = (string)($in['id'] ?? '');
            if (!in_array($col, ['clubs', 'projects'], true) || !hq_valid_id($docid) || !($doc = hq_doc($col, $docid))) out(['error' => 'Datensatz nicht gefunden.'], 404);
            $root = hq_secret_get('g_root'); if (!$root) out(['error' => 'Bitte unter Einstellungen zuerst den Hauptordner in Google Drive festlegen.'], 400);
            if ($col === 'clubs' || !empty($doc['clubId'])) {
                $cf = hq_ab_club($col === 'clubs' ? $docid : (string)$doc['clubId'], $col === 'projects');
                if (!$cf) out(['error' => 'Der Ordner ließ sich nicht anlegen.'], 400);
                if ($col === 'projects') hq_put('projects', $docid, ['driveFolder' => $cf], 'update', $user);
                out(['ok' => true, 'id' => $cf, 'link' => 'https://drive.google.com/drive/folders/' . $cf]);
            }
            $parent = hq_drive_folder($col === 'clubs' ? 'Kunden' : 'Projekte', $root);
            $name = trim((string)($in['name'] ?? '')) ?: (string)($doc['name'] ?? $docid);
            $f = hq_drive_folder(preg_replace('/[\/\\]+/', '-', $name), $parent['id']);
            hq_put($col, $docid, ['driveFolder' => $f['id']], 'update', $user);
            out(['ok' => true, 'id' => $f['id'], 'link' => $f['webViewLink'] ?? '']);
        } catch (DomainException $e) { out(['error' => $e->getMessage()], 400); }
    }
    if ($a === 'mail_send' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        try {
            $col = (string)($in['col'] ?? ''); $docid = (string)($in['id'] ?? '');
            if (!in_array($col, ['rechnungen', 'angebote'], true) || !hq_valid_id($docid) || !($d = hq_doc($col, $docid))) out(['error' => 'Beleg nicht gefunden.'], 404);
            $aid = (int)($in['archivId'] ?? 0) ?: (int)($d['archivId'] ?? 0);
            $row = $aid ? hq_archive_row($aid) : null;
            if (!$row || $row['docid'] !== $docid) out(['error' => 'Versendet werden können nur festgeschriebene Belege.'], 400);
            $to = hq_valid_mails((string)($in['to'] ?? '')); if (!$to) out(['error' => 'Bitte einen Empfänger eintragen.'], 400);
            $cc = hq_valid_mails((string)($in['cc'] ?? ''));
            $bcc = !empty($in['kopie']) && hq_secret_get('g_email') ? [hq_secret_get('g_email')] : [];
            $subject = trim((string)($in['betreff'] ?? '')); $text = (string)($in['text'] ?? '');
            if ($subject === '' || trim($text) === '') out(['error' => 'Bitte Betreff und Text eintragen.'], 400);
            $pdf = (string)file_get_contents(hq_data_dir() . '/' . $row['datei']);
            if (hash('sha256', $pdf) !== $row['sha256']) out(['error' => 'Die archivierte Datei ist beschädigt (Prüfsumme). Bitte die Sicherung prüfen.'], 500);
            $f = hq_firma();
            $fname = ['rechnung' => 'Rechnung', 'storno' => 'Stornorechnung', 'angebot' => 'Angebot', 'mahnung' => 'Zahlungserinnerung'][$row['art']] ?? 'Beleg';
            $sent = hq_gmail_send($to, $cc, $bcc, $subject, $text, [[$fname . '_' . $row['nr'] . '.pdf', 'application/pdf', $pdf]], trim(str_replace(hq_v($f, 'inhaber', '§§'), '', hq_v($f, 'name', 'F18 Studio')), ' ·-') ?: 'F18 Studio');
            hq_put($col, $docid, ['field' => 'verlauf', 'item' => ['t' => gmdate('c'), 'who' => $user, 'text' => $fname . ' ' . $row['nr'] . ' per E-Mail an ' . implode(', ', $to) . ' gesendet']], 'push', $user, true);
            hq_put($col, $docid, ['field' => 'mails', 'item' => ['t' => gmdate('c'), 'who' => $user, 'to' => $to, 'cc' => $cc, 'betreff' => $subject, 'archivId' => $aid, 'gmailId' => $sent['id'] ?? null]], 'push', $user, true);
            // Kopie der E-Mail als PDF in den Kunden-Ordner
            if (!empty($d['clubId']) && hq_ab_on()) {
                try {
                    $mh = '<html><head><meta charset="utf-8"><style>body{font-family:DejaVu Sans,sans-serif;font-size:10pt;color:#1d2724;margin:20mm}table{border-collapse:collapse;margin-bottom:8mm}td{padding:1.2mm 4mm 1.2mm 0;vertical-align:top}td:first-child{color:#6b766e}pre{white-space:pre-wrap;font-family:DejaVu Sans,sans-serif}</style></head><body><h2 style="font-size:13pt">' . h($subject) . '</h2><table>'
                        . '<tr><td>Gesendet</td><td>' . date('d.m.Y H:i') . ' Uhr von ' . h((string)(hq_secret_get('g_email') ?: $user)) . '</td></tr><tr><td>An</td><td>' . h(implode(', ', $to)) . '</td></tr>'
                        . ($cc ? '<tr><td>Kopie</td><td>' . h(implode(', ', $cc)) . '</td></tr>' : '') . '<tr><td>Anhang</td><td>' . h($fname . '_' . $row['nr'] . '.pdf') . '</td></tr></table><pre>' . h($text) . '</pre></body></html>';
                    hq_ab_put((string)$d['clubId'], HQ_AB_SUB_ANGEBOT, date('Y-m-d') . ' E-Mail ' . $fname . ' ' . $row['nr'] . '.pdf', 'application/pdf', hq_render_pdf($mh), $col === 'angebote' || $col === 'rechnungen');
                } catch (Throwable $e) { error_log('F18 HQ Mail-Ablage: ' . $e->getMessage()); }
            }
            out(['ok' => true]);
        } catch (DomainException $e) { out(['error' => $e->getMessage()], 400); }
    }
    // --- Archiv, Ausgangsbuch, Änderungsprotokoll
    if ($a === 'archiv') {
        $rows = [];
        foreach (hq_db()->query('SELECT id, t, user, art, col, docid, nr, datei, sha256, xmldatei, xmlsha256 FROM archiv ORDER BY id DESC') as $r) { $r['ok'] = hq_archive_check($r); unset($r['datei'], $r['xmldatei']); $r['xml'] = !empty($r['xmlsha256']); $rows[] = $r; }
        out(['archiv' => $rows]);
    }
    if ($a === 'protokoll') {
        $col = (string)($_GET['col'] ?? ''); $docid = (string)($_GET['id'] ?? '');
        $s = hq_db()->prepare('SELECT id, t, user, mode, rev FROM audit WHERE col = ? AND docid = ? ORDER BY id DESC LIMIT 200');
        $s->execute([$col, $docid]);
        out(['protokoll' => $s->fetchAll()]);
    }
    if ($a === 'datev') {
        // DATEV-Buchungsstapel (EXTF 700, Kategorie 21) für Ausgangsrechnungen + Rechnungs-PDFs aus dem Archiv, als ZIP
        $von = (string)($_GET['von'] ?? ''); $bis = (string)($_GET['bis'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $von) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $bis) || $bis < $von || substr($von, 0, 4) !== substr($bis, 0, 4)) out(['error' => 'Bitte einen Zeitraum innerhalb eines Jahres wählen.'], 400);
        $cfg = array_merge(['berater' => '', 'mandant' => '', 'skr' => '03', 'sachlaenge' => 4, 'debitor' => '10000', 'wjBeginn' => '01-01'], hq_doc('settings', 'datev') ?: []);
        $skr4 = (string)$cfg['skr'] === '04';
        $def = $skr4 ? ['k19' => '4400', 'k7' => '4300', 'k0' => '4200', 'klein' => '4185'] : ['k19' => '8400', 'k7' => '8300', 'k0' => '8200', 'klein' => '8195'];
        foreach ($def as $k => $v) if (empty($cfg[$k])) $cfg[$k] = $v;
        $txt = fn($s, $n) => '"' . str_replace('"', '""', mb_substr(trim(preg_replace('/\s+/u', ' ', (string)$s)), 0, $n)) . '"';
        $rows = []; $pdfs = []; $fehlt = [];
        foreach (hq_db()->query("SELECT id, data FROM docs WHERE col = 'rechnungen' AND deleted = 0") as $r) {
            $d = json_decode((string)$r['data'], true) ?: [];
            if (($d['status'] ?? 'entwurf') === 'entwurf') continue;
            $dt = substr((string)($d['datum'] ?? ''), 0, 10);
            if ($dt < $von || $dt > $bis) continue;
            $f = is_array($d['firma'] ?? null) ? $d['firma'] : hq_firma();
            $sm = $d['summen'] ?? hq_summen($d, $f);
            $konto = !empty($sm['klein']) ? $cfg['klein'] : ((float)$sm['satz'] >= 18 ? $cfg['k19'] : ((float)$sm['satz'] >= 6 ? $cfg['k7'] : $cfg['k0']));
            $club = !empty($d['clubId']) ? hq_doc('clubs', (string)$d['clubId']) : null;
            $deb = preg_replace('/\D/', '', (string)($club['debitorNr'] ?? '')) ?: preg_replace('/\D/', '', (string)$cfg['debitor']);
            $br = round((float)$sm['brutto'], 2);
            $e = hq_empf($d);
            $rows[] = [number_format(abs($br), 2, ',', ''), $br < 0 ? '"H"' : '"S"', '"EUR"', '', '', '', $deb, $konto, '', substr($dt, 8, 2) . substr($dt, 5, 2),
                $txt($d['nr'] ?? '', 36), '', '', $txt((($d['art'] ?? '') === 'storno' ? 'Storno ' : '') . ($d['nr'] ?? '') . ' ' . $e['name'], 60)];
            if (!empty($d['archivId']) && ($ar = hq_archive_row((int)$d['archivId'])) && is_file(hq_data_dir() . '/' . $ar['datei'])) $pdfs[] = [hq_data_dir() . '/' . $ar['datei'], preg_replace('/[^A-Za-z0-9_\-.]/', '_', (string)($d['nr'] ?? $r['id'])) . '.pdf'];
            else $fehlt[] = (string)($d['nr'] ?? $r['id']);
        }
        $wj = substr($von, 0, 4) . str_replace('-', '', preg_match('/^\d{2}-\d{2}$/', (string)$cfg['wjBeginn']) ? (string)$cfg['wjBeginn'] : '01-01');
        $head = ['"EXTF"', 700, 21, '"Buchungsstapel"', 13, gmdate('YmdHis') . '000', '', '"RE"', '""', '""', (int)$cfg['berater'] ?: '', (int)$cfg['mandant'] ?: '', $wj, (int)$cfg['sachlaenge'] ?: 4,
            str_replace('-', '', $von), str_replace('-', '', $bis), $txt('F18 RA ' . substr(hq_dt($von), 0, 6) . '-' . hq_dt($bis), 30), '""', 1, 0, 0, '"EUR"', '', '""', '', '', '"' . ($skr4 ? '04' : '03') . '"', '', '', '', '""'];
        $cols = ['Umsatz (ohne Soll/Haben-Kz)', 'Soll/Haben-Kennzeichen', 'WKZ Umsatz', 'Kurs', 'Basis-Umsatz', 'WKZ Basis-Umsatz', 'Konto', 'Gegenkonto (ohne BU-Schlüssel)', 'BU-Schlüssel', 'Belegdatum', 'Belegfeld 1', 'Belegfeld 2', 'Skonto', 'Buchungstext'];
        $csv = implode(';', $head) . "\r\n" . implode(';', $cols) . "\r\n";
        foreach ($rows as $row) $csv .= implode(';', $row) . "\r\n";
        $csv = mb_convert_encoding($csv, 'Windows-1252', 'UTF-8');
        $name = 'EXTF_Buchungsstapel_' . str_replace('-', '', $von) . '_' . str_replace('-', '', $bis);
        if (!empty($_GET['nurcsv'])) { header('Content-Type: text/csv; charset=windows-1252'); header('Content-Disposition: attachment; filename="' . $name . '.csv"'); echo $csv; exit; }
        $tmp = sys_get_temp_dir() . '/f18-datev-' . bin2hex(random_bytes(4)) . '.zip';
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::CREATE) !== true) out(['error' => 'ZIP konnte nicht erstellt werden.'], 500);
        $zip->addFromString($name . '.csv', $csv);
        foreach ($pdfs as [$src, $dst]) $zip->addFile($src, 'Belege/' . $dst);
        $zip->addFromString('LIESMICH.txt', mb_convert_encoding("F18 HQ – DATEV-Export " . hq_dt($von) . " bis " . hq_dt($bis) . "\r\n\r\n" . count($rows) . " Ausgangsrechnungen als DATEV-Buchungsstapel (EXTF). Debitor Soll an Erlöskonto Haben, Bruttobetrag; die Umsatzsteuer ergibt sich aus dem Erlöskonto (Automatikkonto).\r\nKontenrahmen SKR " . ($skr4 ? '04' : '03') . ", Erlöse 19 %: " . $cfg['k19'] . ", 7 %: " . $cfg['k7'] . ", ohne USt: " . $cfg['k0'] . ", Kleinunternehmer: " . $cfg['klein'] . ".\r\nZahlungseingänge sind nicht enthalten (die kommen über die Bankdaten).\r\nIm Ordner Belege liegen die festgeschriebenen Rechnungen (PDF mit eingebetteter E-Rechnung)." . ($fehlt ? "\r\nOhne archiviertes PDF: " . implode(', ', $fehlt) : '') . "\r\n", 'Windows-1252', 'UTF-8'));
        $zip->close();
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="F18-DATEV-' . $von . '_' . $bis . '.zip"');
        header('Content-Length: ' . filesize($tmp));
        readfile($tmp); @unlink($tmp); exit;
    }
    if ($a === 'ausgangsbuch' || $a === 'archiv_export') {
        $csv = function (array $rows): string { $o = "\xEF\xBB\xBF"; foreach ($rows as $r) $o .= implode(';', array_map(fn($v) => '"' . str_replace('"', '""', (string)$v) . '"', $r)) . "\r\n"; return $o; };
        $buch = [['Nummer', 'Art', 'Datum', 'Leistung', 'Kunde', 'Netto', 'USt-Satz', 'USt', 'Brutto', 'Status', 'Bezahlt am', 'Bezug', 'Archiv-ID']];
        $all = [];
        foreach (hq_db()->query("SELECT id, data FROM docs WHERE col = 'rechnungen' AND deleted = 0") as $r) { $d = json_decode((string)$r['data'], true) ?: []; if (($d['status'] ?? 'entwurf') !== 'entwurf') $all[] = $d; }
        usort($all, fn($x, $y) => strcmp((string)$x['nr'], (string)$y['nr']));
        foreach ($all as $d) { $sm = $d['summen'] ?? hq_summen($d, $d['firma'] ?? hq_firma()); $e = hq_empf($d);
            $buch[] = [$d['nr'] ?? '', ($d['art'] ?? 'rechnung') === 'storno' ? 'Stornorechnung' : 'Rechnung', hq_dt($d['datum'] ?? ''), (!empty($d['leistungVon']) ? hq_dt($d['leistungVon']) . ' – ' . hq_dt($d['leistungBis'] ?? '') : hq_dt($d['leistungsdatum'] ?? ($d['datum'] ?? ''))), $e['name'],
                number_format($sm['netto'], 2, ',', ''), number_format($sm['satz'], 1, ',', ''), number_format($sm['steuer'], 2, ',', ''), number_format($sm['brutto'], 2, ',', ''), $d['status'] ?? '', hq_dt($d['bezahltAm'] ?? ''), $d['refNr'] ?? ($d['stornoNr'] ?? ''), $d['archivId'] ?? '']; }
        if ($a === 'ausgangsbuch') { header('Content-Type: text/csv; charset=utf-8'); header('Content-Disposition: attachment; filename="f18-rechnungsausgangsbuch-' . date('Y-m-d') . '.csv"'); echo $csv($buch); exit; }
        if (!hq_is_admin()) out(['error' => 'Nur Admins.'], 403);
        $tmp = sys_get_temp_dir() . '/f18-archiv-' . bin2hex(random_bytes(4)) . '.tar';
        $tar = new PharData($tmp);
        $idx = [['Archiv-ID', 'Zeitpunkt (UTC)', 'Benutzer', 'Art', 'Nummer', 'Datei', 'SHA-256', 'XML-Datei', 'XML SHA-256', 'Prüfung']];
        foreach (hq_db()->query('SELECT * FROM archiv ORDER BY id') as $r) {
            $idx[] = [$r['id'], $r['t'], $r['user'], $r['art'], $r['nr'], $r['datei'], $r['sha256'], $r['xmldatei'], $r['xmlsha256'], hq_archive_check($r) ? 'ok' : 'FEHLER'];
            foreach ([$r['datei'], $r['xmldatei']] as $fl) if ($fl && is_file(hq_data_dir() . '/' . $fl)) $tar->addFile(hq_data_dir() . '/' . $fl, $fl);
        }
        $aud = [['ID', 'Zeitpunkt (UTC)', 'Benutzer', 'Bereich', 'Dokument', 'Aktion', 'Revision', 'Inhalt nach der Änderung (JSON)']];
        foreach (hq_db()->query("SELECT * FROM audit WHERE col IN ('rechnungen','angebote','abos','settings') ORDER BY id") as $r) $aud[] = [$r['id'], $r['t'], $r['user'], $r['col'], $r['docid'], $r['mode'], $r['rev'], $r['data']];
        $tar->addFromString('index.csv', $csv($idx));
        $tar->addFromString('rechnungsausgangsbuch.csv', $csv($buch));
        $tar->addFromString('aenderungsprotokoll.csv', $csv($aud));
        $tar->addFromString('LIESMICH.txt', "F18 HQ – Beleg-Archiv, exportiert am " . date('d.m.Y H:i') . "\r\nindex.csv: alle archivierten Belege mit SHA-256-Prüfsumme.\r\nrechnungsausgangsbuch.csv: alle gestellten Rechnungen und Stornos.\r\naenderungsprotokoll.csv: jede Änderung an Angeboten, Rechnungen, Abos und Firmendaten.\r\nDie PDF-Rechnungen enthalten die E-Rechnung (ZUGFeRD/Factur-X EN 16931) als eingebettete XML-Datei.\r\n");
        unset($tar);
        header('Content-Type: application/x-tar');
        header('Content-Disposition: attachment; filename="f18-beleg-archiv-' . date('Y-m-d') . '.tar"');
        header('Content-Length: ' . filesize($tmp));
        readfile($tmp); @unlink($tmp); exit;
    }
    // --- Belegnummern
    if ($a === 'nextnr' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
        out(['nr' => hq_next_number((string)($in['type'] ?? 'A'))]);
    }
    // --- Daten importieren (nur Admins): Clubs, Projekte, Aufgaben, Abos, Einstellungen; vorhandene bleiben unverändert
    if ($a === 'import' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!hq_is_admin()) out(['error' => 'Nur Admins können Daten importieren.'], 403);
        $in = json_decode((string)file_get_contents('php://input'), true);
        if (!is_array($in) || !is_array($in['data'] ?? null)) out(['error' => 'Die Datei ist keine gültige HQ-Importdatei (JSON).'], 400);
        out(['ok' => true, 'dry' => !empty($in['dry'])] + hq_import_run($in['data'], $user, !empty($in['dry'])));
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
        $db->prepare('UPDATE users SET hash = ?, must_change = 0, sv = sv + 1 WHERE id = ?')->execute([password_hash((string)$in['new'], PASSWORD_DEFAULT), $user]);
        // andere Geräte abmelden, dieses bleibt angemeldet
        $s = $db->prepare('SELECT sv FROM users WHERE id = ?'); $s->execute([$user]);
        hq_session(); $_SESSION['sv'] = (int)$s->fetchColumn(); session_write_close();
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
            $db->prepare('UPDATE users SET hash = ?, must_change = 1, sv = sv + 1 WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $id]);
            out(['ok' => true]);
        }
    }
    out(['error' => 'unknown_action'], 400);
} catch (RuntimeException $e) {
    if ($e->getMessage() === 'locked') out(['error' => 'Dieser Beleg ist festgeschrieben und kann nicht mehr geändert werden.'], 409);
    out(['error' => in_array($e->getMessage(), ['too_large', 'not_found', 'bad_field'], true) ? 'invalid_argument' : 'unavailable'], 400);
} catch (Throwable $e) {
    error_log('F18 HQ: ' . $e->getMessage());
    out(['error' => 'unavailable'], 500);
}
