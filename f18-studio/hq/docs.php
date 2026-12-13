<?php
// F18 HQ – Docs: Versionen (Dateien im Daten-Ordner) und PDF mit Ablage im Drive-Ordner des Clubs.
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

function hq_docver_dir(string $id): string {
    if (!hq_valid_id($id)) throw new RuntimeException('bad_id');
    $d = hq_data_dir() . '/docver/' . $id;
    if (!is_dir($d)) mkdir($d, 0750, true);
    return $d;
}

/** Endpunkte doc_… ; beendet die Anfrage per out(), wenn zuständig */
function hq_docs_api(string $a, string $user): void {
    if (!str_starts_with($a, 'doc_')) return;
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $in = $post ? (json_decode((string)file_get_contents('php://input'), true) ?: []) : $_GET;
    $id = (string)($in['id'] ?? '');
    if (!hq_valid_id($id)) out(['error' => 'Doc nicht gefunden.'], 404);

    if ($a === 'doc_snap' && $post) {
        // Version sichern (höchstens 60 je Doc, ältere fallen weg)
        $doc = hq_doc('docs', $id); if (!$doc) out(['error' => 'Doc nicht gefunden.'], 404);
        $json = json_encode(['t' => gmdate('c'), 'who' => $user, 'titel' => (string)($doc['titel'] ?? ''), 'inhalt' => $doc['inhalt'] ?? null], JSON_UNESCAPED_UNICODE);
        $dir = hq_docver_dir($id);
        $files = glob($dir . '/*.json') ?: []; sort($files);
        if ($files) { $last = json_decode((string)file_get_contents(end($files)), true); if (($last['inhalt'] ?? null) == ($doc['inhalt'] ?? null) && ($last['titel'] ?? '') === (string)($doc['titel'] ?? '')) out(['ok' => true, 'same' => true]); }
        file_put_contents($dir . '/' . gmdate('Ymd\THis') . '-' . bin2hex(random_bytes(2)) . '.json', $json);
        $files = glob($dir . '/*.json') ?: []; sort($files);
        foreach (array_slice($files, 0, max(0, count($files) - 60)) as $f) @unlink($f);
        out(['ok' => true]);
    }
    if ($a === 'doc_vers') {
        $list = [];
        foreach (array_reverse(glob(hq_docver_dir($id) . '/*.json') ?: []) as $f) {
            $j = json_decode((string)file_get_contents($f), true) ?: [];
            $list[] = ['v' => basename($f, '.json'), 't' => $j['t'] ?? '', 'who' => $j['who'] ?? '', 'titel' => $j['titel'] ?? '', 'size' => filesize($f)];
        }
        out(['versions' => $list]);
    }
    if ($a === 'doc_ver') {
        $v = (string)($in['v'] ?? '');
        if (!preg_match('/^\d{8}T\d{6}-[0-9a-f]{4}$/', $v)) out(['error' => 'Version nicht gefunden.'], 404);
        $f = hq_docver_dir($id) . '/' . $v . '.json';
        if (!is_file($f)) out(['error' => 'Version nicht gefunden.'], 404);
        out(json_decode((string)file_get_contents($f), true) ?: []);
    }
    if ($a === 'doc_pdf' && $post) {
        // Der Browser schickt das fertige HTML des Inhalts; hier kommt Rahmen, Schrift und Kopf dazu.
        $doc = hq_doc('docs', $id); if (!$doc) out(['error' => 'Doc nicht gefunden.'], 404);
        $body = (string)($in['html'] ?? '');
        if (strlen($body) > 2_000_000) out(['error' => 'Das Doc ist zu groß für ein PDF.'], 400);
        $body = hq_doc_clean_html($body);
        $html = hq_doc_page($doc, $body);
        $pdf = hq_render_pdf($html);
        $name = preg_replace('/[^\w äöüÄÖÜß.,()&+-]/u', '', (string)($doc['titel'] ?? 'Doc')) ?: 'Doc';
        $name = date('Y-m-d') . ' ' . mb_substr($name, 0, 80) . '.pdf';
        $drive = null;
        if (!empty($in['drive']) && !empty($doc['clubId']) && hq_valid_id((string)$doc['clubId']) && hq_ab_ready()) {
            $c = hq_doc('clubs', (string)$doc['clubId']);
            $kunde = $c && in_array($c['phase'] ?? '', ['angebot', 'auftrag'], true);
            $drive = hq_ab_put((string)$doc['clubId'], $kunde ? '03 Design & Entwürfe' : HQ_AB_SUB_AKQUISE, $name, 'application/pdf', $pdf, $kunde);
        }
        out(['name' => $name, 'pdf' => base64_encode($pdf), 'drive' => $drive ? ($drive['webViewLink'] ?? true) : null]);
    }
    if ($a === 'doc_drive' && $post) {
        // Kopie als Google Doc im passenden Unterordner des Clubs (das HQ bleibt das Original)
        $doc = hq_doc('docs', $id); if (!$doc) out(['error' => 'Doc nicht gefunden.'], 404);
        if (empty($doc['clubId']) || !hq_valid_id((string)$doc['clubId'])) out(['skip' => 'club']);
        if (!hq_ab_ready()) out(['skip' => 'google']);
        $body = (string)($in['html'] ?? '');
        if (strlen($body) > 2_000_000) out(['error' => 'Das Doc ist zu groß für das Drive.'], 400);
        try { $r = hq_doc_drive($id, $doc, hq_doc_clean_html($body), !empty($in['final'])); }
        catch (Throwable $e) { error_log('F18 HQ Doc-Ablage: ' . $e->getMessage()); out(['error' => $e instanceof DomainException ? $e->getMessage() : 'Ablage im Drive fehlgeschlagen.'], 502); }
        out($r);
    }
    out(['error' => 'unbekannt'], 404);
}

const HQ_DOC_SUBS = [HQ_AB_SUB_ANGEBOT, '02 Inhalte vom Kunden', '03 Design & Entwürfe', '04 Fotos', '05 Abnahme & Übergabe'];
/** Unterordner je Vorlage: Akquise-Clubs immer „00 Akquise“, Kunden nach Art des Docs; von Hand gewählter Ordner geht vor */
function hq_doc_sub(array $doc, array $c): ?string {
    $ziel = hq_ab_ziel($c);
    if ($ziel === 'archiv') return null; // direkt in den Club-Ordner
    if ($ziel === 'akquise') return HQ_AB_SUB_AKQUISE;
    $wahl = (string)($doc['driveSub'] ?? '');
    if ($wahl !== '' && in_array($wahl, array_merge([HQ_AB_SUB_AKQUISE], HQ_DOC_SUBS), true)) return $wahl;
    return ['gespraech' => HQ_AB_SUB_ANGEBOT, 'pitch' => HQ_AB_SUB_ANGEBOT, 'briefing' => '02 Inhalte vom Kunden', 'shooting' => '04 Fotos', 'abnahme' => '05 Abnahme & Übergabe'][(string)($doc['vorlage'] ?? '')] ?? '03 Design & Entwürfe';
}
function hq_doc_drive(string $id, array $doc, string $body, bool $final): array {
    $cid = (string)$doc['clubId'];
    $c = hq_doc('clubs', $cid); if (!$c) return ['skip' => 'club'];
    $club = hq_ab_club($cid); if (!$club) return ['skip' => 'google'];
    $sub = hq_doc_sub($doc, $c);
    $parent = $sub === null ? $club : (string)hq_drive_folder($sub, $club)['id'];
    $name = trim((string)($doc['titel'] ?? '')) ?: 'Ohne Titel';
    $html = hq_doc_page($doc, $body);
    $meta = ['name' => $name, 'description' => 'Kopie aus dem F18 HQ. Bitte im HQ bearbeiten: Änderungen hier werden beim nächsten Speichern im HQ überschrieben.'];
    $fields = 'id,name,webViewLink,parents';
    // vorhandene Kopie: gespeicherte ID, sonst über die Kennung am File suchen (falls die ID beim Speichern verloren ging)
    $fileId = hq_drive_id((string)($doc['driveFile'] ?? ''));
    if ($fileId === '') {
        $q = "appProperties has { key='hqDoc' and value='" . $id . "' } and trashed = false";
        $f = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&corpora=allDrives&q=' . rawurlencode($q) . '&pageSize=1&fields=files(id)')['files'][0] ?? null;
        if ($f) $fileId = (string)$f['id'];
    }
    $b = 'hqd' . bin2hex(random_bytes(8));
    $multi = fn(array $m) => "--$b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" . json_encode($m, JSON_UNESCAPED_UNICODE) . "\r\n--$b\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n" . $html . "\r\n--$b--";
    $hdr = ['Content-Type: multipart/related; boundary=' . $b];
    $file = null;
    if ($fileId !== '') {
        try {
            $cur = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($fileId) . '?supportsAllDrives=true&fields=id,parents,trashed');
            if (empty($cur['trashed'])) {
                $mv = in_array($parent, (array)($cur['parents'] ?? []), true) ? '' : '&addParents=' . rawurlencode($parent) . '&removeParents=' . rawurlencode(implode(',', (array)($cur['parents'] ?? [])));
                $file = hq_gapi('PATCH', 'https://www.googleapis.com/upload/drive/v3/files/' . rawurlencode($fileId) . '?uploadType=multipart&supportsAllDrives=true&fields=' . $fields . $mv, $multi($meta), $hdr);
            }
        } catch (DomainException $e) { if (!str_contains($e->getMessage(), '(404)')) throw $e; }
    }
    if (!$file) {
        $file = hq_gapi('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=' . $fields,
            $multi($meta + ['parents' => [$parent], 'mimeType' => 'application/vnd.google-apps.document', 'appProperties' => ['hqDoc' => $id]]), $hdr);
    }
    $pdf = null;
    if ($final && ($doc['vorlage'] ?? '') === 'abnahme' && hq_ab_ziel($c) === 'kunden') {
        // Abnahmeprotokoll zusätzlich als feste PDF-Fassung
        $pdf = hq_drive_upload(preg_replace('~[/\\\\:*?"<>|]+~', '-', $name) . '.pdf', 'application/pdf', hq_render_pdf($html), (string)hq_drive_folder('05 Abnahme & Übergabe', $club)['id'], true);
    }
    $info = ['driveFile' => (string)$file['id'], 'driveLink' => (string)($file['webViewLink'] ?? ''), 'driveOrdner' => $sub ?? '', 'driveAt' => gmdate('c')];
    hq_put('docs', $id, $info, 'update', 'hq', true);
    return $info + ['pdf' => $pdf ? ($pdf['webViewLink'] ?? true) : null, 'subs' => hq_ab_ziel($c) === 'kunden' ? HQ_DOC_SUBS : []];
}

/** Ganze Seite für PDF und Drive-Kopie */
function hq_doc_page(array $doc, string $body): string {
    $titel = htmlspecialchars((string)($doc['titel'] ?? '') ?: 'Ohne Titel', ENT_QUOTES);
    $f = hq_firma();
    return '<!doctype html><html><head><meta charset="utf-8"><title>' . $titel . '</title><style>
@page{margin:22mm 20mm 20mm}body{font-family:DejaVu Sans,sans-serif;font-size:10.5pt;line-height:1.5;color:#18181B}
h1{font-size:20pt;margin:0 0 4mm}h2{font-size:14pt;margin:7mm 0 2mm}h3{font-size:12pt;margin:5mm 0 2mm}
.meta{color:#71717A;font-size:9pt;margin-bottom:8mm;border-bottom:0.3mm solid #E4E4E7;padding-bottom:3mm}
p{margin:0 0 2mm}ul,ol{margin:1mm 0 3mm;padding-left:6mm}li{margin:0 0 1mm}li p{margin:0}
ul[data-type=taskList]{list-style:none;padding-left:0}ul[data-type=taskList] li{margin:0 0 1.2mm}ul[data-type=taskList] li label,ul[data-type=taskList] li div,ul[data-type=taskList] li div p{display:inline}ul[data-type=taskList] li[data-checked=true] div{color:#71717A;text-decoration:line-through}
blockquote{border-left:0.8mm solid #D4D4D8;margin:3mm 0;padding:0 0 0 4mm;color:#52525B}
pre{background:#F4F4F5;padding:3mm;font-size:9pt;white-space:pre-wrap}code{font-family:DejaVu Sans Mono,monospace;font-size:9pt}
table{border-collapse:collapse;width:100%;margin:3mm 0}td,th{border:0.3mm solid #D4D4D8;padding:1.5mm 2mm;text-align:left;vertical-align:top}th{background:#F4F4F5}
.mn{background:#F4F4F5;padding:0 1mm}hr{border:0;border-top:0.3mm solid #E4E4E7;margin:5mm 0}
</style></head><body><h1>' . $titel . '</h1><div class="meta">' . htmlspecialchars(hq_v($f, 'name', 'F18 Studio'), ENT_QUOTES) . ' · ' . date('d.m.Y') . '</div>' . $body . '</body></html>';
}

/** Nur harmlose Tags und Attribute für das PDF behalten */
function hq_doc_clean_html(string $h): string {
    $h = preg_replace('#<(script|style|iframe|object|embed)[^>]*>.*?</\1>#is', '', $h);
    $h = strip_tags($h, '<p><br><h1><h2><h3><ul><ol><li><strong><b><em><i><u><s><mark><blockquote><pre><code><hr><table><thead><tbody><tr><td><th><a><span><input><label><div>');
    $h = preg_replace('/\s(on\w+|style|src|srcdoc)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $h);
    $h = preg_replace('/href\s*=\s*("|\')\s*(?!https?:)[^"\']*\1/i', '', $h);
    // Checkboxen als Zeichen
    $h = preg_replace('/<input[^>]*checked[^>]*>/i', '☑ ', $h);
    $h = preg_replace('/<input[^>]*>/i', '☐ ', $h);
    return $h;
}
