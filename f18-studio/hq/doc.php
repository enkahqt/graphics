<?php
// F18 HQ – Belege anzeigen: festgeschriebene Belege unverändert aus dem Archiv, Entwürfe als Vorschau
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/beleg.php';

header('X-Frame-Options: SAMEORIGIN');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

if (!hq_user()) { header('Location: ./'); exit; }

// Archivierte Datei ausliefern (PDF oder E-Rechnungs-XML), mit Prüfung der Prüfsumme
if (isset($_GET['archiv'])) {
    $row = hq_archive_row((int)$_GET['archiv']);
    if (!$row) { http_response_code(404); echo 'Archiveintrag nicht gefunden.'; exit; }
    $xml = !empty($_GET['xml']) && $row['xmldatei'];
    $file = hq_data_dir() . '/' . ($xml ? $row['xmldatei'] : $row['datei']);
    if (!is_file($file)) { http_response_code(410); echo 'Die archivierte Datei fehlt. Bitte die Sicherung prüfen.'; exit; }
    $ok = hash_file('sha256', $file) === ($xml ? $row['xmlsha256'] : $row['sha256']);
    header('X-Archiv-Pruefung: ' . ($ok ? 'ok' : 'FEHLER'));
    $name = preg_replace('/[^A-Za-z0-9_\-.]/', '_', basename($file));
    header('Content-Type: ' . ($xml ? 'application/xml' : 'application/pdf'));
    header('Content-Disposition: ' . (!empty($_GET['download']) || $xml ? 'attachment' : 'inline') . '; filename="F18-' . $name . '"');
    header('Content-Length: ' . filesize($file));
    readfile($file);
    exit;
}

$screen = '<style>@media screen{html{background:#E9ECEF}body{max-width:210mm;margin:16px auto!important;background:#fff;padding:16mm 20mm 40mm;box-shadow:0 4px 24px rgba(0,0,0,.12);position:relative;min-height:297mm;box-sizing:border-box}.ft{position:absolute!important;left:20mm!important;right:20mm!important;bottom:12mm!important;width:auto!important}.draft{position:absolute!important;right:20mm!important}}@media screen and (max-width:820px){body{padding:8mm 6mm 50mm;margin:0!important}}</style>';

// Musterbeleg für die Layout-Vorschau (Finanzen → Layout); ungespeichertes Layout kommt per POST
if (isset($_GET['muster'])) {
    $art = in_array($_GET['muster'], ['angebot', 'rechnung', 'mahnung'], true) ? $_GET['muster'] : 'rechnung';
    $f = hq_firma();
    if (!empty($_POST['layout'])) { $l = json_decode((string)$_POST['layout'], true); if (is_array($l)) $f['layout'] = hq_layout_clean($l); }
    $t = date('Y-m-d');
    $muster = ['nr' => $art === 'angebot' ? 'A-' . date('Y') . '-000' : 'R-' . date('Y') . '-000', 'datum' => $t, 'gueltigBis' => date('Y-m-d', strtotime('+21 days')), 'faellig' => date('Y-m-d', strtotime('+14 days')), 'leistungsdatum' => $t,
        'titel' => 'Website-Relaunch Saison ' . (date('Y') + 1), 'anrede' => 'Sehr geehrte Damen und Herren,',
        'empf' => ['name' => 'Golfclub Musterstadt e.V.', 'zusatz' => 'z. Hd. Max Mustermann', 'strasse' => 'Am Golfplatz 1', 'plz' => '12345', 'ort' => 'Musterstadt', 'land' => 'DE'],
        'positionen' => [['titel' => 'Paket B · Club + Saison', 'text' => 'Neuer Auftritt mit allen Seiten, ganzer Shooting-Tag und Luftbilder per Drohne', 'menge' => 1, 'einheit' => 'pauschal', 'preis' => 7900], ['titel' => 'Zusatzwunsch', 'text' => 'Startzeiten-Anbindung', 'menge' => 3, 'einheit' => 'Std.', 'preis' => 95]], 'mwst' => 19];
    echo str_replace('</head>', $screen . '</head>', hq_beleg_html($muster, $f, $art, ['stufe' => 1, 'datum' => $t, 'zugferd' => $art === 'rechnung']));
    exit;
}

$typ = ($_GET['typ'] ?? '') === 'rechnung' ? 'rechnung' : 'angebot';
$id = (string)($_GET['id'] ?? '');
$d = hq_valid_id($id) ? hq_doc($typ === 'rechnung' ? 'rechnungen' : 'angebote', $id) : null;
if (!$d) { http_response_code(404); echo 'Dokument nicht gefunden.'; exit; }

// Festgeschrieben: immer die archivierte Originaldatei zeigen
if (!empty($d['archivId']) && empty($_GET['vorschau'])) { header('Location: doc.php?archiv=' . (int)$d['archivId']); exit; }

$f = is_array($d['firma'] ?? null) ? $d['firma'] : hq_firma();
$art = $typ === 'rechnung' ? (($d['art'] ?? '') === 'storno' ? 'storno' : 'rechnung') : 'angebot';
$html = hq_beleg_html($d, $f, $art, ['entwurf' => ($d['status'] ?? 'entwurf') === 'entwurf']);
$bar = '<div class="bar" style="position:sticky;top:0;z-index:9;display:flex;gap:10px;justify-content:center;align-items:center;padding:10px;background:#1D2724;color:#fff;font:14px Figtree,system-ui,sans-serif">'
    . 'Vorschau – ' . ($art === 'angebot' ? 'erst beim Senden' : 'erst beim Stellen') . ' wird der Beleg als PDF festgeschrieben und archiviert.'
    . '<button type="button" onclick="window.close()" style="font:600 14px Figtree,sans-serif;height:34px;padding:0 14px;border:0;border-radius:6px;background:#fff;color:#1D2724;cursor:pointer">Schließen</button></div>';
echo str_replace(['</head>', '<body>'], [$screen . '</head>', '<body>' . $bar], $html);
