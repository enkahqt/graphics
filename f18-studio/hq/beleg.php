<?php
// F18 HQ – Belege: Summen, Layout, PDF (dompdf), ZUGFeRD/Factur-X (EN 16931) und GoBD-Archiv
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

if (is_file(__DIR__ . '/vendor/autoload.php')) require_once __DIR__ . '/vendor/autoload.php';

function hq_pdf_ready(): bool { return class_exists('Dompdf\\Dompdf') && class_exists('horstoeko\\zugferd\\ZugferdDocumentBuilder'); }

function hq_eur($n): string { return number_format((float)$n, 2, ',', '.') . ' €'; }
function hq_dt(?string $s): string { if (!$s) return ''; $t = strtotime(substr($s, 0, 10)); return $t ? date('d.m.Y', $t) : ''; }
function hq_v(array $a, string $k, string $def = ''): string { return isset($a[$k]) && $a[$k] !== '' && $a[$k] !== null ? (string)$a[$k] : $def; }

const HQ_FIRMA_DEF = ['name' => 'F18 Studio', 'zusatz' => 'Design · Fotografie · Drohne · Websites', 'inhaber' => 'Dina & Nico Koch GbR', 'kontakt' => 'Nico Koch',
    'strasse' => '', 'plzort' => '', 'telefon' => '', 'email' => '', 'web' => '', 'steuernummer' => '', 'ustid' => '', 'bank' => '', 'iban' => '', 'bic' => '', 'zahlungsziel' => 14, 'kleinunternehmer' => false];

// Layout der Belege (Finanzen → Layout). Wird beim Festschreiben zusammen mit den Firmendaten eingefroren.
const HQ_LAYOUT_DEF = [
    'farbe' => '#B8975A', 'schrift' => 'figtree', 'logoArt' => 'haupt', 'logo' => '', 'logoGroesse' => 22, 'logoPos' => 'links', 'zeigeName' => false, 'zeigeZusatz' => true,
    'posNummern' => true, 'unterschrift' => true, 'gruss' => 'Mit freundlichen Grüßen', 'fussZusatz' => '', 'agb' => '',
    'angebotEinleitung' => 'vielen Dank für das Gespräch. Gerne bieten wir Ihnen folgende Leistungen an:',
    'angebotSchluss' => 'Dieses Angebot gilt bis zum {gueltig}. Wir freuen uns auf die Zusammenarbeit.',
    'rechnungEinleitung' => 'vielen Dank für Ihren Auftrag. Für unsere Leistungen berechnen wir Ihnen:',
    'rechnungSchluss' => 'Bitte überweisen Sie den Betrag von {betrag} bis zum {faellig} ohne Abzug auf das unten genannte Konto. Verwendungszweck: {nr}.',
    'mahnungEinleitung' => 'sicher ist es Ihrer Aufmerksamkeit entgangen: Wir konnten für die Rechnung {nr} vom {datum} (fällig am {faellig}) bis heute keinen Zahlungseingang feststellen.',
    'mahnungSchluss' => 'Bitte überweisen Sie den offenen Betrag von {betrag} innerhalb der nächsten 7 Tage auf das unten genannte Konto. Verwendungszweck: {nr}. Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.',
];
function hq_layout_clean(array $l): array {
    $l = array_merge(HQ_LAYOUT_DEF, array_intersect_key(array_filter($l, fn($v) => $v !== null), HQ_LAYOUT_DEF));
    if (!preg_match('/^#[0-9A-Fa-f]{6}$/', (string)$l['farbe'])) $l['farbe'] = HQ_LAYOUT_DEF['farbe'];
    if (!in_array($l['schrift'], ['figtree', 'serif', 'sans'], true)) $l['schrift'] = 'figtree';
    if (!in_array($l['logoPos'], ['links', 'rechts'], true)) $l['logoPos'] = 'links';
    if (!in_array($l['logoArt'], ['haupt', 'bildmarke', 'eigen'], true)) $l['logoArt'] = 'haupt';
    $l['logoGroesse'] = max(8, min(40, (int)$l['logoGroesse']));
    if ($l['logo'] !== '' && (!preg_match('#^data:image/(png|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$#', (string)$l['logo']) || strlen((string)$l['logo']) > 400000)) $l['logo'] = '';
    foreach (['zeigeName', 'zeigeZusatz', 'posNummern', 'unterschrift'] as $k) $l[$k] = (bool)$l[$k];
    return $l;
}
function hq_layout(): array { return hq_layout_clean(hq_doc('settings', 'layout') ?: []); }
function hq_firma(): array { $f = array_merge(HQ_FIRMA_DEF, array_filter(hq_doc('settings', 'firma') ?: [], fn($v) => $v !== null)); $f['layout'] = hq_layout(); return $f; }

// Summen zeilenweise auf Cent gerundet, wie in der E-Rechnung gefordert
function hq_summen(array $d, array $f): array {
    $lines = []; $netto = 0.0;
    foreach (($d['positionen'] ?? []) as $p) {
        $m = round((float)($p['menge'] ?? 0), 4); $pr = round((float)($p['preis'] ?? 0), 2);
        $t = round($m * $pr, 2); $lines[] = $t; $netto += $t;
    }
    $netto = round($netto, 2);
    $klein = !empty($f['kleinunternehmer']);
    $satz = $klein ? 0.0 : (isset($d['mwst']) ? (float)$d['mwst'] : 19.0);
    $steuer = round($netto * $satz / 100, 2);
    return ['lines' => $lines, 'netto' => $netto, 'satz' => $satz, 'steuer' => $steuer, 'brutto' => round($netto + $steuer, 2), 'klein' => $klein];
}

// Empfänger: strukturiert (für die E-Rechnung) oder alter Freitext
function hq_empf(array $d): array {
    $e = is_array($d['empf'] ?? null) ? $d['empf'] : [];
    if (!$e && !empty($d['empfaenger'])) { $l = array_values(array_filter(array_map('trim', explode("\n", (string)$d['empfaenger'])))); $e = ['name' => $l[0] ?? '', 'zusatz' => $l[1] ?? '', 'strasse' => '', 'plz' => '', 'ort' => $l[count($l) - 1] ?? '']; }
    return array_merge(['name' => '', 'zusatz' => '', 'strasse' => '', 'plz' => '', 'ort' => '', 'land' => 'DE', 'ustid' => '', 'email' => '', 'leitweg' => ''], $e);
}
function hq_empf_lines(array $e): array { return array_values(array_filter([$e['name'], $e['zusatz'], $e['strasse'], trim($e['plz'] . ' ' . $e['ort']), ($e['land'] && $e['land'] !== 'DE') ? $e['land'] : ''])); }

function hq_unit(string $u): string {
    $u = mb_strtolower(trim($u));
    return ['monat' => 'MON', 'monate' => 'MON', 'std.' => 'HUR', 'std' => 'HUR', 'stunde' => 'HUR', 'stunden' => 'HUR', 'tag' => 'DAY', 'tage' => 'DAY', 'pauschal' => 'LS', 'stk.' => 'H87', 'stk' => 'H87', 'stück' => 'H87', 'jahr' => 'ANN'][$u] ?? 'C62';
}

/** Layout für Vorschau und PDF (tabellenbasiert, damit dompdf es exakt so druckt). $art: angebot | rechnung | storno | mahnung */
function hq_beleg_html(array $d, array $f, string $art, array $o = []): string {
    $sum = hq_summen($d, $f);
    $e = hq_empf($d);
    $nr = hq_v($d, 'nr', 'Entwurf');
    $title = ['angebot' => 'Angebot', 'rechnung' => 'Rechnung', 'storno' => 'Stornorechnung', 'mahnung' => 'Zahlungserinnerung'][$art];
    $firma = hq_v($f, 'name', 'F18 Studio');
    $L = hq_layout_clean(is_array($f['layout'] ?? null) ? $f['layout'] : []);
    $acc = $L['farbe'];
    $font = ['figtree' => '"Figtree",DejaVu Sans,sans-serif', 'serif' => 'DejaVu Serif,Georgia,serif', 'sans' => 'DejaVu Sans,Helvetica,Arial,sans-serif'][$L['schrift']];
    $svg = fn(string $file) => 'data:image/svg+xml;base64,' . base64_encode((string)preg_replace('#<title>.*?</title>#', '', (string)@file_get_contents(__DIR__ . '/assets/' . $file)));
    $logo = ($L['logoArt'] === 'eigen' && $L['logo'] !== '') ? $L['logo'] : ($L['logoArt'] === 'bildmarke' ? $svg('logo.svg') : $svg('logo-haupt.svg'));
    // Kurzname ohne Rechtsform (z. B. „F18 Studio“) für Briefkopf und Absenderzeile; die Rechtsform steht in der Fußzeile
    $kurz = trim(str_replace(hq_v($f, 'inhaber', '§§§'), '', $firma), " ·-–,");
    $kurz = trim((string)preg_replace('/\s*[·\-–,|]\s*[^·\-–,|]*\b(GbR|GmbH|UG|e\.\s?K\.|OHG|KG|PartG)\b.*$/u', '', $kurz)) ?: $firma;
    $absender = implode(' · ', array_filter([$kurz, hq_v($f, 'strasse'), hq_v($f, 'plzort')]));
    $leistung = (!empty($d['leistungVon']) && !empty($d['leistungBis'])) ? hq_dt($d['leistungVon']) . ' – ' . hq_dt($d['leistungBis']) : hq_v($d, 'leistung');
    $faellig = hq_dt($d['faellig'] ?? '');
    $ph = fn(string $t) => strtr($t, ['{nr}' => $nr, '{datum}' => hq_dt($d['datum'] ?? ''), '{faellig}' => $faellig, '{gueltig}' => hq_dt($d['gueltigBis'] ?? ''), '{betrag}' => hq_eur($sum['brutto']), '{netto}' => hq_eur($sum['netto']), '{kunde}' => hq_empf($d)['name'], '{titel}' => hq_v($d, 'titel')]);
    $intro = $ph(hq_v($d, 'einleitung', ['angebot' => $L['angebotEinleitung'], 'rechnung' => $L['rechnungEinleitung'],
        'storno' => 'hiermit stornieren wir die Rechnung ' . hq_v($d, 'refNr') . ' vom ' . hq_dt($d['refDatum'] ?? '') . ' vollständig.', 'mahnung' => ''][$art]));
    $outro = $ph(hq_v($d, 'schluss', ['angebot' => $L['angebotSchluss'], 'rechnung' => $L['rechnungSchluss'],
        'storno' => 'Bereits gezahlte Beträge erstatten wir Ihnen. Diese Stornorechnung gleicht die ursprüngliche Rechnung aus.', 'mahnung' => ''][$art]));
    if ($art === 'mahnung') {
        $stufe = (int)($o['stufe'] ?? 1);
        $intro = $ph($stufe > 1 ? 'leider konnten wir trotz unserer Erinnerung für die Rechnung {nr} vom {datum} (fällig am {faellig}) noch keinen Zahlungseingang feststellen.' : $L['mahnungEinleitung']);
        $outro = $ph($L['mahnungSchluss']);
    }
    $meta = [[$art === 'angebot' ? 'Angebotsnr.' : 'Rechnungsnr.', $nr], ['Datum', $art === 'mahnung' ? hq_dt($o['datum'] ?? date('Y-m-d')) : hq_dt($d['datum'] ?? '')]];
    if ($art === 'angebot') $meta[] = ['Gültig bis', hq_dt($d['gueltigBis'] ?? '')];
    if (in_array($art, ['rechnung', 'storno'], true)) $meta[] = [$leistung !== '' && !empty($d['leistungBis']) ? 'Leistungszeitraum' : 'Leistungsdatum', $leistung !== '' ? $leistung : hq_dt($d['leistungsdatum'] ?? ($d['datum'] ?? ''))];
    if ($art === 'storno') $meta[] = ['Zur Rechnung', hq_v($d, 'refNr') . ' vom ' . hq_dt($d['refDatum'] ?? '')];
    if ($art === 'rechnung') $meta[] = ['Fällig am', $faellig];
    if ($art === 'mahnung') { $meta[] = ['Rechnung vom', hq_dt($d['datum'] ?? '')]; $meta[] = ['Fällig seit', $faellig]; }
    if ($e['leitweg'] !== '') $meta[] = ['Ihre Referenz', $e['leitweg']];
    $meta[] = ['Ansprechpartner', hq_v($f, 'kontakt')];
    $h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
    $rows = '';
    foreach (($d['positionen'] ?? []) as $i => $p) {
        $m = (float)($p['menge'] ?? 0);
        $mt = rtrim(rtrim(number_format($m, 2, ',', '.'), '0'), ',');
        $rows .= '<tr>' . ($L['posNummern'] ? '<td class="c">' . ($i + 1) . '</td>' : '') . '<td><b>' . $h($p['titel'] ?? '') . '</b>' . (!empty($p['text']) ? '<div class="x">' . nl2br($h($p['text'])) . '</div>' : '') . '</td><td class="n">' . $h($mt . ' ' . ($p['einheit'] ?? '')) . '</td><td class="n">' . hq_eur($p['preis'] ?? 0) . '</td><td class="n">' . hq_eur($sum['lines'][$i] ?? 0) . '</td></tr>';
    }
    $metaHtml = '';
    foreach ($meta as $m) $metaHtml .= '<tr><td class="ml">' . $h($m[0]) . '</td><td class="mv">' . $h($m[1]) . '</td></tr>';
    $taxRow = $sum['klein'] ? '<tr><td>Keine Umsatzsteuer (Kleinunternehmer, § 19 UStG)</td><td class="n">0,00 €</td></tr>'
        : '<tr><td>Umsatzsteuer ' . $h(rtrim(rtrim(number_format($sum['satz'], 1, ',', ''), '0'), ',')) . ' %</td><td class="n">' . hq_eur($sum['steuer']) . '</td></tr>';
    $fz = trim($L['fussZusatz']) !== '' ? '<tr><td colspan="4" style="padding-top:1.5mm;width:auto">' . $h($L['fussZusatz']) . '</td></tr>' : '';
    $foot = '<table class="ft"><tr><td><b>' . $h($kurz) . '</b><br>' . $h(hq_v($f, 'inhaber')) . '<br>' . $h(hq_v($f, 'strasse')) . '<br>' . $h(hq_v($f, 'plzort')) . '</td>'
        . '<td><b>Kontakt</b><br>' . $h(hq_v($f, 'telefon')) . '<br>' . $h(hq_v($f, 'email')) . '<br>' . $h(hq_v($f, 'web')) . '</td>'
        . '<td><b>Steuer</b><br>' . (hq_v($f, 'steuernummer') !== '' ? 'Steuernummer ' . $h($f['steuernummer']) . '<br>' : '') . (hq_v($f, 'ustid') !== '' ? 'USt-IdNr. ' . $h($f['ustid']) : '') . '</td>'
        . '<td><b>Bankverbindung</b><br>' . $h(hq_v($f, 'bank')) . '<br>' . (hq_v($f, 'iban') !== '' ? 'IBAN ' . $h($f['iban']) . '<br>' : '') . (hq_v($f, 'bic') !== '' ? 'BIC ' . $h($f['bic']) : '') . '</td></tr>' . $fz . '</table>';
    $brandImg = '<td><img src="' . $logo . '" alt="" style="height:' . $L['logoGroesse'] . 'mm;width:auto;max-width:70mm"></td>';
    $brandText = ($L['zeigeName'] || $L['zeigeZusatz']) ? '<td' . ($L['logoPos'] === 'rechts' ? ' style="text-align:right;padding-right:3mm"' : '') . '>' . ($L['zeigeName'] ? '<div class="bn">' . $h($kurz) . '</div>' : '') . ($L['zeigeZusatz'] && hq_v($f, 'zusatz') !== '' ? '<div class="bz">' . $h(hq_v($f, 'zusatz')) . '</div>' : '') . '</td>' : '';
    $draft = !empty($o['entwurf']) ? '<div class="draft">ENTWURF</div>' : '';
    $zugferd = !empty($o['zugferd']) ? '<div class="zf">E-Rechnung (ZUGFeRD/Factur-X EN 16931) – die strukturierten Rechnungsdaten sind in dieser PDF-Datei eingebettet.</div>' : '';
    $agb = $art === 'angebot' && trim($L['agb']) !== '' ? '<p class="agb">' . nl2br($h($ph($L['agb']))) . '</p>' : '';
    $accept = $art === 'angebot' && $L['unterschrift'] ? '<table class="acc"><tr><td>Ort, Datum</td><td style="width:8mm;border:0"></td><td>Unterschrift und Stempel Auftraggeber</td></tr></table>' : '';
    return '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>' . $h($title . ' ' . $nr) . '</title><style>
@font-face{font-family:"Figtree";font-weight:normal;font-style:normal;src:url("assets/fonts/Figtree-Regular.ttf") format("truetype")}
@font-face{font-family:"Figtree";font-weight:bold;font-style:normal;src:url("assets/fonts/Figtree-SemiBold.ttf") format("truetype")}
@page{size:A4;margin:16mm 20mm 34mm 20mm}
body{font-family:' . $font . ';font-size:9.6pt;line-height:1.45;color:#1D2724;margin:0}
.ft{position:fixed;left:0;right:0;bottom:-12mm;width:100%;border-top:.5pt solid #C9CED2;font-size:7pt;color:#6B7570;line-height:1.4}
.ft td{vertical-align:top;padding-top:2.5mm;width:25%}.ft b{color:#1D2724}
.brand td{vertical-align:middle}.agb{margin-top:5mm;font-size:7.8pt;color:#6B7570}
.bn{font-size:15pt;font-weight:bold;padding-left:3mm}.bz{font-size:8pt;color:#6B7570;padding-left:3mm}
.gold{height:2px;background:' . $acc . ';width:28mm;margin:6mm 0 8mm}
.addr{width:100%;border-collapse:collapse}.addr td{vertical-align:top}
.snd{font-size:7pt;color:#6B7570;border-bottom:.5pt solid #C9CED2;padding-bottom:1mm;margin-bottom:3mm}
.rc{font-size:10.5pt;line-height:1.5}
.meta{border-collapse:collapse;width:100%}.ml{color:#6B7570;font-size:8.6pt;padding:1mm 0;border-bottom:.5pt solid #EEF0F2}.mv{text-align:right;font-weight:bold;font-size:8.6pt;padding:1mm 0;border-bottom:.5pt solid #EEF0F2}
h1{font-size:19pt;margin:10mm 0 1mm;font-weight:bold}.sub{color:#6B7570;margin:0 0 5mm;font-size:10pt}
.pos{width:100%;border-collapse:collapse;margin:5mm 0 2mm}
.pos th{font-size:7.4pt;text-transform:uppercase;letter-spacing:.5pt;color:#6B7570;text-align:left;padding:2mm 1.5mm;border-bottom:1pt solid ' . $acc . ';font-weight:bold}
.pos td{padding:2.4mm 1.5mm;border-bottom:.5pt solid #E3E6E9;vertical-align:top}
.n{text-align:right;white-space:nowrap}.c{width:7mm}.pos th.n{text-align:right}
.x{color:#4C5A53;font-size:8.6pt;margin-top:.6mm}
.sum{width:78mm;margin-left:auto;border-collapse:collapse}.sum td{padding:1.2mm 1.5mm}.sum .tot td{border-top:1pt solid ' . $acc . ';font-weight:bold;font-size:11.5pt;padding-top:2mm}
p{margin:0 0 3mm}
.draft{position:fixed;top:55mm;right:0;border:2px solid #D13550;color:#D13550;font-weight:bold;padding:2mm 4mm;font-size:13pt;letter-spacing:2pt}
.zf{margin-top:5mm;font-size:7.4pt;color:#6B7570}
.acc{width:100%;margin-top:12mm;border-collapse:collapse}.acc td{border-top:.5pt solid #1D2724;padding-top:1.5mm;font-size:7.6pt;color:#6B7570;width:46%}
</style></head><body>' . $foot . $draft . '
<table class="brand" style="' . ($L['logoPos'] === 'rechts' ? 'margin-left:auto' : '') . '"><tr>' . ($L['logoPos'] === 'rechts' ? $brandText . $brandImg : $brandImg . $brandText) . '</tr></table>
<div class="gold"' . ($L['logoPos'] === 'rechts' ? ' style="margin-left:auto"' : '') . '></div>
<table class="addr"><tr><td style="width:58%;padding-right:10mm"><div class="snd">' . $h($absender) . '</div><div class="rc">' . implode('<br>', array_map($h, hq_empf_lines($e))) . '</div></td>
<td style="width:42%"><table class="meta">' . $metaHtml . '</table></td></tr></table>
<h1>' . $h($title) . '</h1>' . (hq_v($d, 'titel') !== '' ? '<p class="sub">' . $h($d['titel']) . '</p>' : '') . '
<p style="margin-top:2mm">' . $h(hq_v($d, 'anrede', 'Sehr geehrte Damen und Herren,')) . '</p><p>' . nl2br($h($intro)) . '</p>
<table class="pos"><thead><tr>' . ($L['posNummern'] ? '<th class="c">Pos.</th>' : '') . '<th>Leistung</th><th class="n">Menge</th><th class="n">Einzelpreis</th><th class="n">Gesamt</th></tr></thead><tbody>' . $rows . '</tbody></table>
<table class="sum"><tr><td>Summe netto</td><td class="n">' . hq_eur($sum['netto']) . '</td></tr>' . $taxRow . '<tr class="tot"><td>' . ($art === 'angebot' ? 'Gesamt brutto' : ($art === 'storno' ? 'Gutschriftsbetrag' : 'Rechnungsbetrag')) . '</td><td class="n">' . hq_eur($sum['brutto']) . '</td></tr></table>
<p style="margin-top:6mm">' . nl2br($h($outro)) . '</p>
<p style="margin-top:6mm">' . $h($L['gruss']) . '<br>' . $h(hq_v($f, 'kontakt')) . ' · ' . $h($kurz) . '</p>' . $agb . $accept . $zugferd . '
</body></html>';
}

function hq_render_pdf(string $html): string {
    $fc = hq_data_dir() . '/fontcache';
    if (!is_dir($fc)) @mkdir($fc, 0750, true);
    $o = new \Dompdf\Options();
    $o->setChroot([__DIR__, $fc]);
    $o->setFontDir($fc); $o->setFontCache($fc);
    $o->setIsRemoteEnabled(false);
    $o->setDefaultFont('Figtree');
    $o->setIsFontSubsettingEnabled(true);
    $p = new \Dompdf\Dompdf($o);
    $p->setBasePath(__DIR__ . '/');
    $p->loadHtml($html, 'UTF-8');
    $p->setPaper('A4');
    $p->render();
    return (string)$p->output();
}

function hq_dtobj(?string $s): ?\DateTime { if (!$s) return null; $d = \DateTime::createFromFormat('Y-m-d', substr($s, 0, 10)); return $d ?: null; }

/** ZUGFeRD 2.x / Factur-X, Profil EN 16931 (Comfort). $art: rechnung | storno */
function hq_zugferd_xml(array $d, array $f, string $art): string {
    $sum = hq_summen($d, $f);
    $e = hq_empf($d);
    $b = \horstoeko\zugferd\ZugferdDocumentBuilder::CreateNew(\horstoeko\zugferd\ZugferdProfiles::PROFILE_EN16931);
    $b->setDocumentInformation((string)$d['nr'], $art === 'storno' ? '384' : '380', hq_dtobj($d['datum']) ?? new \DateTime(), 'EUR');
    if (hq_v($d, 'titel') !== '') $b->addDocumentNote((string)$d['titel']);
    $plz = ''; $ort = hq_v($f, 'plzort');
    if (preg_match('/^\s*(\d{4,5})\s+(.+)$/u', $ort, $m)) { $plz = $m[1]; $ort = $m[2]; }
    $b->setDocumentSeller(hq_v($f, 'inhaber', hq_v($f, 'name')));
    if (hq_v($f, 'steuernummer') !== '') $b->addDocumentSellerTaxRegistration('FC', $f['steuernummer']);
    if (hq_v($f, 'ustid') !== '') $b->addDocumentSellerTaxRegistration('VA', $f['ustid']);
    $b->setDocumentSellerAddress(hq_v($f, 'strasse'), null, null, $plz, $ort, 'DE');
    $b->setDocumentSellerContact(hq_v($f, 'kontakt') ?: null, null, hq_v($f, 'telefon') ?: null, null, hq_v($f, 'email') ?: null);
    if (hq_v($f, 'email') !== '') $b->setDocumentSellerCommunication('EM', $f['email']);
    $b->setDocumentBuyer($e['name'] !== '' ? $e['name'] : 'Kunde');
    $b->setDocumentBuyerAddress($e['strasse'] ?: null, $e['zusatz'] ?: null, null, $e['plz'] ?: null, $e['ort'] ?: null, $e['land'] ?: 'DE');
    if ($e['ustid'] !== '') $b->addDocumentBuyerTaxRegistration('VA', $e['ustid']);
    if ($e['email'] !== '') $b->setDocumentBuyerCommunication('EM', $e['email']);
    if ($e['leitweg'] !== '') $b->setDocumentBuyerReference($e['leitweg']);
    if (!empty($d['leistungVon']) && !empty($d['leistungBis'])) $b->setDocumentBillingPeriod(hq_dtobj($d['leistungVon']), hq_dtobj($d['leistungBis']), 'Leistungszeitraum');
    else $b->setDocumentSupplyChainEvent(hq_dtobj($d['leistungsdatum'] ?? null) ?? hq_dtobj($d['datum']));
    if ($art === 'storno' && hq_v($d, 'refNr') !== '') $b->addDocumentInvoiceReferencedDocument((string)$d['refNr'], null, hq_dtobj($d['refDatum'] ?? null));
    if (hq_v($f, 'iban') !== '') $b->addDocumentPaymentMeanToCreditTransfer(str_replace(' ', '', $f['iban']), hq_v($f, 'inhaber', hq_v($f, 'name')), null, hq_v($f, 'bic') !== '' ? str_replace(' ', '', $f['bic']) : null, (string)$d['nr']);
    if ($art === 'rechnung') $b->addDocumentPaymentTerm('Zahlbar ohne Abzug bis ' . hq_dt($d['faellig'] ?? ''), hq_dtobj($d['faellig'] ?? null));
    $cat = $sum['klein'] ? 'E' : 'S';
    $reason = $sum['klein'] ? 'Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG' : null;
    $b->addDocumentTax($cat, 'VAT', $sum['netto'], $sum['steuer'], $sum['satz'], $reason, $sum['klein'] ? 'VATEX-EU-O' : null);
    $b->setDocumentSummation($sum['brutto'], $sum['brutto'], $sum['netto'], 0.0, 0.0, $sum['netto'], $sum['steuer'], null, 0.0);
    foreach (($d['positionen'] ?? []) as $i => $p) {
        $b->addNewPosition((string)($i + 1));
        $b->setDocumentPositionProductDetails((string)($p['titel'] ?? 'Leistung'), !empty($p['text']) ? (string)$p['text'] : null);
        $b->setDocumentPositionNetPrice(round((float)($p['preis'] ?? 0), 2));
        $b->setDocumentPositionQuantity(round((float)($p['menge'] ?? 0), 4), hq_unit((string)($p['einheit'] ?? '')));
        $b->addDocumentPositionTax($cat, 'VAT', $sum['satz'], null, $reason, $sum['klein'] ? 'VATEX-EU-O' : null);
        $b->setDocumentPositionLineSummation($sum['lines'][$i]);
    }
    return $b->getContent();
}

function hq_zugferd_validate(string $xml): array {
    try {
        $doc = \horstoeko\zugferd\ZugferdDocumentReader::readAndGuessFromContent($xml);
        $v = (new \horstoeko\zugferd\ZugferdXsdValidator($doc))->validate();
        return $v->hasValidationErrors() ? array_map('strval', $v->validationErrors()) : [];
    } catch (Throwable $e) { return [$e->getMessage()]; }
}

function hq_zugferd_pdf(string $pdf, string $xml): string {
    $m = new \horstoeko\zugferd\ZugferdDocumentPdfMerger($xml, $pdf);
    return $m->generateDocument()->downloadString();
}

// Legt eine Datei unveränderbar im Archiv ab und trägt sie mit Prüfsumme ein (innerhalb der laufenden Transaktion)
function hq_archive_put(PDO $db, string $art, string $col, string $docid, string $nr, array $snapshot, string $pdf, ?string $xml, string $user, array &$written): int {
    $dir = hq_data_dir() . '/archiv/' . date('Y');
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) throw new RuntimeException('archiv_dir');
    $base = preg_replace('/[^A-Za-z0-9_\-]/', '_', $nr . '_' . $art);
    $name = $base; $n = 2;
    while (file_exists($dir . '/' . $name . '.pdf')) $name = $base . '-' . $n++;
    $pf = $dir . '/' . $name . '.pdf';
    if (file_put_contents($pf, $pdf, LOCK_EX) === false) throw new RuntimeException('archiv_write');
    $written[] = $pf; @chmod($pf, 0440);
    $xf = null; $xs = null;
    if ($xml !== null) { $xf = $dir . '/' . $name . '.xml'; if (file_put_contents($xf, $xml, LOCK_EX) === false) throw new RuntimeException('archiv_write'); $written[] = $xf; @chmod($xf, 0440); $xs = hash('sha256', $xml); }
    $rel = fn($p) => $p === null ? null : substr($p, strlen(hq_data_dir()) + 1);
    $db->prepare('INSERT INTO archiv (t, user, art, col, docid, nr, datei, sha256, xmldatei, xmlsha256, json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
       ->execute([gmdate('c'), $user, $art, $col, $docid, $nr, $rel($pf), hash('sha256', $pdf), $rel($xf), $xs, json_encode($snapshot, JSON_UNESCAPED_UNICODE)]);
    return (int)$db->lastInsertId();
}

function hq_archive_row(int $id): ?array { $s = hq_db()->prepare('SELECT * FROM archiv WHERE id = ?'); $s->execute([$id]); return $s->fetch() ?: null; }

function hq_archive_check(array $row): bool {
    $f = hq_data_dir() . '/' . $row['datei'];
    if (!is_file($f) || hash_file('sha256', $f) !== $row['sha256']) return false;
    if ($row['xmldatei']) { $x = hq_data_dir() . '/' . $row['xmldatei']; if (!is_file($x) || hash_file('sha256', $x) !== $row['xmlsha256']) return false; }
    return true;
}

function hq_check_recipient(array $e): ?string {
    if ($e['name'] === '') return 'Bitte den Namen des Empfängers eintragen.';
    if ($e['strasse'] === '' || $e['plz'] === '' || $e['ort'] === '') return 'Für die Rechnung braucht der Empfänger eine vollständige Anschrift (Straße, PLZ, Ort).';
    return null;
}
function hq_check_firma(array $f): ?string {
    foreach (['name' => 'Firmenname', 'strasse' => 'Straße', 'plzort' => 'PLZ und Ort', 'iban' => 'IBAN'] as $k => $l) if (hq_v($f, $k) === '') return 'In den Firmendaten fehlt noch: ' . $l . '.';
    if (hq_v($f, 'steuernummer') === '' && hq_v($f, 'ustid') === '') return 'In den Firmendaten fehlt Steuernummer oder USt-IdNr.';
    return null;
}
