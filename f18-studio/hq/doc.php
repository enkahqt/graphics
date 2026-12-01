<?php
// F18 HQ – Druckansicht für Angebote, Rechnungen und Zahlungserinnerungen (im Browser als PDF speichern)
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

if (!hq_user()) { header('Location: ./'); exit; }

$typ = ($_GET['typ'] ?? '') === 'rechnung' ? 'rechnung' : 'angebot';
$id = (string)($_GET['id'] ?? '');
$mahnung = $typ === 'rechnung' && !empty($_GET['mahnung']);
$d = hq_valid_id($id) ? hq_doc($typ === 'rechnung' ? 'rechnungen' : 'angebote', $id) : null;
if (!$d) { http_response_code(404); echo 'Dokument nicht gefunden.'; exit; }
$f = hq_doc('settings', 'firma') ?: [];

function eur($n): string { return number_format((float)$n, 2, ',', '.') . ' €'; }
function dt(?string $s): string { if (!$s) return ''; $t = strtotime(substr($s, 0, 10)); return $t ? date('d.m.Y', $t) : ''; }
function nl(string $s): string { return nl2br(h($s)); }
function v(array $a, string $k, string $def = ''): string { return isset($a[$k]) && $a[$k] !== '' && $a[$k] !== null ? (string)$a[$k] : $def; }

$pos = is_array($d['positionen'] ?? null) ? $d['positionen'] : [];
$netto = 0.0;
foreach ($pos as $p) $netto += (float)($p['menge'] ?? 0) * (float)($p['preis'] ?? 0);
$satz = isset($d['mwst']) ? (float)$d['mwst'] : 19.0;
$klein = !empty($f['kleinunternehmer']);
$steuer = $klein ? 0.0 : round($netto * $satz / 100, 2);
$brutto = round($netto, 2) + $steuer;

$nr = v($d, 'nr', 'Entwurf');
$isEntwurf = $typ === 'rechnung' ? (($d['status'] ?? 'entwurf') === 'entwurf') : false;
$title = $mahnung ? 'Zahlungserinnerung' : ($typ === 'rechnung' ? 'Rechnung' : 'Angebot');
$firma = v($f, 'name', 'F18 Studio');
$logo = str_replace('fill="#141816"', 'fill="currentColor"', @file_get_contents(__DIR__ . '/assets/logo.svg') ?: '');

$intro = v($d, 'einleitung', $typ === 'rechnung'
    ? "vielen Dank für Ihren Auftrag. Für unsere Leistungen berechnen wir Ihnen:"
    : "vielen Dank für das Gespräch. Gerne bieten wir Ihnen folgende Leistungen an:");
$outro = v($d, 'schluss', $typ === 'rechnung'
    ? 'Bitte überweisen Sie den Betrag bis zum ' . dt($d['faellig'] ?? '') . ' ohne Abzug auf das unten genannte Konto. Verwendungszweck: ' . $nr . '.'
    : 'Dieses Angebot gilt bis zum ' . dt($d['gueltigBis'] ?? '') . '. Wir freuen uns auf die Zusammenarbeit.');
if ($mahnung) {
    $intro = 'sicher ist es Ihrer Aufmerksamkeit entgangen: Für die Rechnung ' . $nr . ' vom ' . dt($d['datum'] ?? '') . ' konnten wir bis heute keinen Zahlungseingang feststellen.';
    $outro = 'Bitte überweisen Sie den offenen Betrag von ' . eur($brutto) . ' innerhalb der nächsten 7 Tage auf das unten genannte Konto. Verwendungszweck: ' . $nr . '. Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.';
}
$anrede = v($d, 'anrede', 'Sehr geehrte Damen und Herren,');
$absender = implode(' · ', array_filter([v($f, 'name', 'F18 Studio'), v($f, 'inhaber') !== v($f, 'name') ? v($f, 'inhaber') : '', v($f, 'strasse'), v($f, 'plzort')]));
?><!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= h($title . ' ' . $nr . ' – ' . $firma) ?></title>
<style>
@font-face{font-family:Figtree;src:url(assets/figtree-latin.woff2) format("woff2");font-weight:400 700}
@font-face{font-family:Figtree;src:url(assets/figtree-latin-ext.woff2) format("woff2");font-weight:400 700;unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C4}
@page{size:A4;margin:0}
*{box-sizing:border-box}
html{background:#E9ECEF;color-scheme:light}
body{margin:0;font:10pt/1.45 Figtree,system-ui,sans-serif;color:#1D2724;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;justify-content:center;align-items:center;padding:10px;background:#1D2724;color:#fff;font-size:14px}
.bar button{font:600 14px Figtree,sans-serif;height:36px;padding:0 16px;border-radius:6px;border:0;cursor:pointer;background:#fff;color:#1D2724}
.bar button.p{background:#B8975A;color:#fff}
.page{width:210mm;min-height:297mm;margin:16px auto;background:#fff;padding:18mm 20mm 34mm;position:relative;box-shadow:0 4px 24px rgba(0,0,0,.12)}
.head{display:flex;justify-content:space-between;align-items:flex-start}
.brand{display:flex;align-items:center;gap:10px}
.brand svg{width:15mm;height:15mm;color:#152621}
.brand b{font-size:15pt;display:block;letter-spacing:-.01em}
.brand small{color:#6B7570;font-size:8.5pt}
.gold{height:2px;background:#B8975A;width:28mm;margin:7mm 0 9mm}
.addr{display:flex;justify-content:space-between;gap:12mm;min-height:40mm}
.sender{font-size:7.5pt;color:#6B7570;border-bottom:.5pt solid #C9CED2;padding-bottom:1mm;margin-bottom:3mm;display:inline-block}
.rcpt{font-size:10.5pt;line-height:1.5;white-space:pre-line}
.meta{min-width:62mm;font-size:9pt}
.meta div{display:flex;justify-content:space-between;gap:6mm;padding:1.1mm 0;border-bottom:.5pt solid #EEF0F2}
.meta span{color:#6B7570}
h1{font-size:20pt;margin:10mm 0 2mm;letter-spacing:-.01em;font-weight:700}
.sub{color:#6B7570;margin:0 0 6mm;font-size:10.5pt}
.draft{position:absolute;top:60mm;right:20mm;transform:rotate(-8deg);border:2px solid #D13550;color:#D13550;font-weight:700;padding:2mm 4mm;font-size:13pt;letter-spacing:.1em}
table{width:100%;border-collapse:collapse;margin:5mm 0 3mm}
th{font-size:8pt;text-transform:uppercase;letter-spacing:.06em;color:#6B7570;text-align:left;padding:2mm 1.5mm;border-bottom:1pt solid #1D2724;font-weight:600}
td{padding:2.6mm 1.5mm;border-bottom:.5pt solid #E3E6E9;vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap}
td .t{font-weight:600}
td .x{color:#4C5A53;font-size:9pt;white-space:pre-line;margin-top:.8mm}
.sum{margin-left:auto;width:80mm;font-size:10pt}
.sum div{display:flex;justify-content:space-between;padding:1.4mm 1.5mm}
.sum .tot{border-top:1pt solid #1D2724;font-weight:700;font-size:12pt;margin-top:1mm;padding-top:2.2mm}
.txt{margin:6mm 0 0;white-space:pre-line}
.sign{margin-top:8mm}
.accept{margin-top:12mm;display:flex;gap:10mm}
.accept div{flex:1;border-top:.5pt solid #1D2724;padding-top:1.5mm;font-size:8pt;color:#6B7570}
.foot{position:absolute;left:20mm;right:20mm;bottom:12mm;display:grid;grid-template-columns:repeat(4,1fr);gap:5mm;font-size:7.3pt;color:#6B7570;border-top:.5pt solid #C9CED2;padding-top:3mm;line-height:1.45}
.foot b{color:#1D2724;font-weight:600}
@media print{html{background:#fff}.bar{display:none}.page{margin:0;box-shadow:none;width:auto;min-height:297mm}}
@media (max-width:820px){.page{width:auto;margin:0;padding:10mm 7mm 40mm}.addr{flex-direction:column;gap:6mm}.foot{position:static;margin-top:12mm;grid-template-columns:1fr 1fr}}
</style></head><body>
<div class="bar"><span><?= h($title . ' ' . $nr) ?></span><button class="p" type="button" onclick="window.print()">Als PDF speichern / Drucken</button><button type="button" onclick="window.close()">Schließen</button></div>
<main class="page">
  <?php if ($isEntwurf && !$mahnung): ?><div class="draft">ENTWURF</div><?php endif; ?>
  <div class="head">
    <div class="brand"><?= $logo ?><div><b><?= h($firma) ?></b><small><?= h(v($f, 'zusatz', 'Design · Fotografie · Drohne · Websites')) ?></small></div></div>
  </div>
  <div class="gold"></div>
  <div class="addr">
    <div><div class="sender"><?= h($absender) ?></div><div class="rcpt"><?= h(v($d, 'empfaenger')) ?></div></div>
    <div class="meta">
      <div><span><?= $typ === 'rechnung' ? 'Rechnungsnr.' : 'Angebotsnr.' ?></span><b><?= h($nr) ?></b></div>
      <div><span>Datum</span><b><?= h($mahnung ? date('d.m.Y') : dt($d['datum'] ?? '')) ?></b></div>
      <?php if ($typ === 'angebot'): ?><div><span>Gültig bis</span><b><?= h(dt($d['gueltigBis'] ?? '')) ?></b></div><?php endif; ?>
      <?php if ($typ === 'rechnung' && v($d, 'leistung') !== ''): ?><div><span>Leistungszeitraum</span><b><?= h(v($d, 'leistung')) ?></b></div><?php endif; ?>
      <?php if ($typ === 'rechnung' && v($d, 'leistung') === ''): ?><div><span>Leistungsdatum</span><b><?= h(dt($d['datum'] ?? '')) ?></b></div><?php endif; ?>
      <?php if ($typ === 'rechnung'): ?><div><span>Fällig am</span><b><?= h(dt($d['faellig'] ?? '')) ?></b></div><?php endif; ?>
      <?php if ($mahnung): ?><div><span>Rechnung vom</span><b><?= h(dt($d['datum'] ?? '')) ?></b></div><?php endif; ?>
      <div><span>Ansprechpartner</span><b><?= h(v($f, 'kontakt', 'Nico Koch')) ?></b></div>
    </div>
  </div>
  <h1><?= h($title) ?></h1>
  <?php if (v($d, 'titel') !== ''): ?><p class="sub"><?= h(v($d, 'titel')) ?></p><?php endif; ?>
  <p class="txt" style="margin-top:0"><?= h($anrede) ?></p>
  <p class="txt" style="margin-top:3mm"><?= h($intro) ?></p>
  <table>
    <thead><tr><th style="width:8mm">Pos.</th><th>Leistung</th><th class="n">Menge</th><th class="n">Einzelpreis</th><th class="n">Gesamt</th></tr></thead>
    <tbody>
    <?php foreach ($pos as $i => $p): $m = (float)($p['menge'] ?? 0); $pr = (float)($p['preis'] ?? 0); ?>
      <tr><td><?= $i + 1 ?></td><td><div class="t"><?= h((string)($p['titel'] ?? '')) ?></div><?php if (!empty($p['text'])): ?><div class="x"><?= h((string)$p['text']) ?></div><?php endif; ?></td>
        <td class="n"><?= h(rtrim(rtrim(number_format($m, 2, ',', '.'), '0'), ',') . ' ' . (string)($p['einheit'] ?? '')) ?></td><td class="n"><?= eur($pr) ?></td><td class="n"><?= eur($m * $pr) ?></td></tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <div class="sum">
    <div><span>Summe netto</span><span><?= eur($netto) ?></span></div>
    <?php if ($klein): ?><div><span>Keine Umsatzsteuer (§ 19 UStG)</span><span>0,00 €</span></div>
    <?php else: ?><div><span>Umsatzsteuer <?= h(rtrim(rtrim(number_format($satz, 1, ',', ''), '0'), ',')) ?> %</span><span><?= eur($steuer) ?></span></div><?php endif; ?>
    <div class="tot"><span><?= $typ === 'rechnung' ? 'Rechnungsbetrag' : 'Gesamt brutto' ?></span><span><?= eur($brutto) ?></span></div>
  </div>
  <p class="txt"><?= h($outro) ?></p>
  <p class="sign">Mit freundlichen Grüßen<br><?= h(v($f, 'kontakt', 'Nico Koch')) ?> · <?= h($firma) ?></p>
  <?php if ($typ === 'angebot'): ?>
  <div class="accept"><div>Ort, Datum</div><div>Unterschrift und Stempel Auftraggeber</div></div>
  <?php endif; ?>
  <div class="foot">
    <div><b><?= h($firma) ?></b><br><?= h(v($f, 'inhaber')) ?><br><?= h(v($f, 'strasse')) ?><br><?= h(v($f, 'plzort')) ?></div>
    <div><b>Kontakt</b><br><?= h(v($f, 'telefon')) ?><br><?= h(v($f, 'email')) ?><br><?= h(v($f, 'web')) ?></div>
    <div><b>Steuer</b><br><?php if (v($f, 'steuernummer') !== ''): ?>Steuernummer <?= h(v($f, 'steuernummer')) ?><br><?php endif; ?><?php if (v($f, 'ustid') !== ''): ?>USt-IdNr. <?= h(v($f, 'ustid')) ?><?php endif; ?></div>
    <div><b>Bankverbindung</b><br><?= h(v($f, 'bank')) ?><br><?php if (v($f, 'iban') !== ''): ?>IBAN <?= h(v($f, 'iban')) ?><br><?php endif; ?><?php if (v($f, 'bic') !== ''): ?>BIC <?= h(v($f, 'bic')) ?><?php endif; ?></div>
  </div>
</main>
</body></html>
