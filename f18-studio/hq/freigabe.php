<?php
// F18 HQ – Kunden-Freigabe: öffentliche Seite per geheimem Link. Der Club sieht nur diese eine Freigabe,
// gibt Punkte frei oder wünscht Änderungen. Änderungswünsche werden Aufgaben im HQ.
declare(strict_types=1);
define('HQ', 1);
require __DIR__ . '/lib.php';

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

function fg_find(string $tok): ?array {
    if (!preg_match('/^[a-f0-9]{32}$/', $tok)) return null;
    $s = hq_db()->prepare("SELECT id, data FROM docs WHERE col = 'freigaben' AND deleted = 0 AND json_extract(data, '$.token') = ? LIMIT 1");
    $s->execute([$tok]);
    $r = $s->fetch();
    if (!$r) return null;
    $d = json_decode((string)$r['data'], true);
    return is_array($d) ? ['id' => (string)$r['id'], 'd' => $d] : null;
}
function fg_url(string $u): string { return preg_match('~^https://[^\s"<>]+$~i', $u) ? $u : ''; }
function fg_cut(string $s, int $n): string { $s = trim(str_replace(["\r\n", "\r"], "\n", $s)); return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '', 0, $n); }
function fg_datum(string $iso): string { $t = strtotime($iso); return $t ? date('d.m.Y, H:i', $t + (int)(new DateTimeZone('Europe/Berlin'))->getOffset(new DateTime('@' . $t))) . ' Uhr' : ''; }

$tok = (string)($_GET['t'] ?? $_POST['t'] ?? '');
$f = fg_find($tok);
$msg = '';

if ($f && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $d = $f['d'];
    $name = fg_cut((string)($_POST['name'] ?? ''), 80);
    $verlauf = is_array($d['verlauf'] ?? null) ? $d['verlauf'] : [];
    if (($d['status'] ?? '') === 'geschlossen') $msg = 'Diese Freigabe ist abgeschlossen.';
    elseif ($name === '') $msg = 'Bitte tragen Sie Ihren Namen ein.';
    elseif (count($verlauf) > 400) $msg = 'Zu viele Rückmeldungen. Bitte melden Sie sich direkt bei uns.';
    else {
        $now = gmdate('c');
        $punkte = is_array($d['punkte'] ?? null) ? $d['punkte'] : [];
        $neu = []; $tasks = [];
        foreach ($punkte as $i => $p) {
            $pid = (string)($p['id'] ?? '');
            if ($pid === '' || ($p['status'] ?? 'offen') === 'ok') continue;
            $st = (string)($_POST['s'][$pid] ?? '');
            $km = fg_cut((string)($_POST['k'][$pid] ?? ''), 2000);
            if (!in_array($st, ['ok', 'aenderung'], true)) { if ($km === '') continue; $st = 'aenderung'; }
            if ($st === 'aenderung' && $km === '') { $msg = 'Bitte beschreiben Sie kurz, was geändert werden soll („' . (string)($p['titel'] ?? '') . '“).'; break; }
            $punkte[$i] = array_merge($p, ['status' => $st, 'kommentar' => $km, 'von' => $name, 'am' => $now]);
            $neu[] = ['am' => $now, 'name' => $name, 'punkt' => $pid, 'titel' => (string)($p['titel'] ?? ''), 'status' => $st, 'kommentar' => $km, 'runde' => (int)($d['runde'] ?? 1)];
            if ($st === 'aenderung') $tasks[] = [$p, $km];
        }
        $allg = fg_cut((string)($_POST['allg'] ?? ''), 3000);
        if ($msg === '' && !$neu && $allg === '') $msg = 'Bitte wählen Sie mindestens einen Punkt aus.';
        if ($msg === '') {
            if ($allg !== '') { $neu[] = ['am' => $now, 'name' => $name, 'punkt' => '', 'titel' => 'Allgemeine Anmerkung', 'status' => 'notiz', 'kommentar' => $allg, 'runde' => (int)($d['runde'] ?? 1)]; $tasks[] = [['titel' => 'Allgemeine Anmerkung'], $allg]; }
            $alle = count($punkte) > 0 && !array_filter($punkte, fn($p) => ($p['status'] ?? 'offen') !== 'ok');
            $aend = (bool)array_filter($punkte, fn($p) => ($p['status'] ?? '') === 'aenderung');
            $upd = ['punkte' => $punkte, 'verlauf' => array_merge($verlauf, $neu), 'status' => $alle ? 'freigegeben' : ($aend ? 'aenderungen' : 'offen'), 'antwortAm' => $now, 'antwortVon' => $name, 'gelesen' => false];
            if ($alle) $upd['freigegebenAm'] = $now;
            $by = 'kunde';
            $db = hq_db(); $db->beginTransaction();
            try {
                hq_put_tx($db, 'freigaben', $f['id'], $upd, 'update', $by, true);
                $wer = (string)($d['von'] ?? '');
                foreach ($tasks as [$p, $km]) {
                    $tid = 't-' . bin2hex(random_bytes(6));
                    hq_put_tx($db, 'tasks', $tid, array_filter(['titel' => 'Änderungswunsch: ' . (string)($p['titel'] ?? ''), 'beschreibung' => $km . "\n\n– " . $name . ' über die Freigabe „' . (string)($d['titel'] ?? '') . '“',
                        'status' => 'offen', 'erledigt' => false, 'zustaendig' => $wer ?: null, 'von' => $by, 'angelegt' => $now, 'faellig' => date('Y-m-d', strtotime('+2 weekdays')),
                        'clubId' => $d['clubId'] ?? null, 'projektId' => $d['projektId'] ?? null, 'freigabeId' => $f['id']], fn($v) => $v !== null), 'set', $by, true);
                }
                $cid = (string)($d['clubId'] ?? '');
                if ($cid !== '' && hq_doc('clubs', $cid)) {
                    $ok = count(array_filter($neu, fn($x) => $x['status'] === 'ok')); $ae = count(array_filter($neu, fn($x) => $x['status'] === 'aenderung'));
                    $text = 'Freigabe „' . (string)($d['titel'] ?? '') . '“: ' . $name . ' – ' . ($alle ? 'alles freigegeben' : trim(($ok ? $ok . ' freigegeben' : '') . ($ok && $ae ? ', ' : '') . ($ae ? $ae . ($ae === 1 ? ' Änderungswunsch' : ' Änderungswünsche') : '') ?: 'Anmerkung'));
                    hq_put_tx($db, 'clubs', $cid, ['field' => 'verlauf', 'item' => ['t' => $now, 'typ' => 'freigabe', 'text' => $text, 'who' => 'kunde'], 'also' => ['letzte' => $now]], 'push', $by, true);
                }
                $db->commit();
                header('Location: freigabe.php?t=' . $tok . '&danke=1', true, 303); exit;
            } catch (Throwable $e) { $db->rollBack(); $msg = 'Das hat leider nicht geklappt. Bitte versuchen Sie es noch einmal.'; }
        }
    }
}

if (!$f) http_response_code(404);
$d = $f['d'] ?? [];
$club = ($f && !empty($d['clubId'])) ? hq_doc('clubs', (string)$d['clubId']) : null;
$punkte = is_array($d['punkte'] ?? null) ? $d['punkte'] : [];
$st = (string)($d['status'] ?? 'offen');
$offen = array_filter($punkte, fn($p) => ($p['status'] ?? 'offen') !== 'ok');
$zu = $st === 'geschlossen';
?><!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= $f ? h((string)($d['titel'] ?? 'Freigabe')) . ' · F18 Studio' : 'Freigabe nicht gefunden' ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap">
<style>
:root{--bg:#F7F7F6;--s:#fff;--t:#18181B;--t2:#52525B;--t3:#8A8A93;--b:#E4E4E7;--b2:#EFEFF1}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--t);font:15px/1.55 Figtree,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.w{max-width:760px;margin:0 auto;padding:28px 16px 80px}.logo{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:-.01em;margin-bottom:28px}
.logo span{width:30px;height:30px;border-radius:50%;border:1.6px solid var(--t);display:inline-flex;align-items:center;justify-content:center;font-size:12px}
h1{font-size:28px;line-height:1.2;letter-spacing:-.02em;margin:0 0 6px}.sub{color:var(--t3);font-size:14px}.intro{margin:18px 0 26px;white-space:pre-wrap;color:var(--t2)}
.card{background:var(--s);border:1px solid var(--b);border-radius:14px;margin-bottom:14px;overflow:hidden}
.ci{padding:18px 20px}.ci h2{font-size:17px;margin:0 0 4px;display:flex;gap:10px;align-items:center}.ci p{margin:4px 0 0;color:var(--t2);white-space:pre-wrap}
.img{display:block;width:100%;max-height:520px;object-fit:contain;background:#F1F1F2;border-bottom:1px solid var(--b)}
.lnk{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-weight:600;color:var(--t);text-decoration:underline;text-underline-offset:3px}
.ch{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.ch label{display:flex;align-items:center;gap:8px;border:1px solid var(--b);border-radius:10px;padding:9px 14px;cursor:pointer;font-weight:500}
.ch input{accent-color:var(--t);width:17px;height:17px;margin:0}.ch label:has(input:checked){border-color:var(--t);background:#F4F4F5}
textarea,input[type=text]{width:100%;border:1px solid var(--b);border-radius:10px;padding:10px 12px;font:inherit;background:#fff;color:var(--t)}textarea{min-height:76px;margin-top:10px;resize:vertical}
textarea:focus,input:focus{outline:2px solid var(--t);outline-offset:-1px}
.pill{font-size:12px;font-weight:600;border-radius:999px;padding:2px 10px;background:#F1F1F2;color:var(--t2);white-space:nowrap}.pill.ok{background:var(--t);color:#fff}
.done{color:var(--t3);font-size:13.5px;margin-top:8px}
.foot{background:var(--s);border:1px solid var(--b);border-radius:14px;padding:18px 20px}.foot b{display:block;margin-bottom:6px}
button{margin-top:14px;width:100%;height:48px;border:0;border-radius:12px;background:var(--t);color:#fff;font:600 16px Figtree,system-ui,sans-serif;cursor:pointer}
.msg{border:1px solid var(--t);border-radius:12px;padding:12px 16px;margin-bottom:16px;background:#fff;font-weight:500}
.hist{margin-top:30px;font-size:13.5px;color:var(--t2)}.hist div{padding:8px 0;border-top:1px solid var(--b2)}
.small{font-size:12.5px;color:var(--t3);margin-top:28px}
</style></head><body><div class="w">
<div class="logo"><span>18</span>F18 Studio</div>
<?php if (!$f): ?>
<h1>Diese Freigabe gibt es nicht (mehr).</h1><p class="sub">Bitte prüfen Sie den Link oder melden Sie sich bei uns.</p>
<?php else: ?>
<?php if (!empty($_GET['danke'])): ?><div class="msg">Vielen Dank, Ihre Rückmeldung ist bei uns angekommen. <?= $st === 'freigegeben' ? 'Alles ist freigegeben.' : 'Wir melden uns, sobald die Änderungen umgesetzt sind.' ?></div><?php endif; ?>
<?php if ($msg !== ''): ?><div class="msg"><?= h($msg) ?></div><?php endif; ?>
<h1><?= h((string)($d['titel'] ?? 'Freigabe')) ?></h1>
<div class="sub"><?= $club ? h((string)($club['name'] ?? '')) . ' · ' : '' ?><?= $st === 'freigegeben' ? 'Freigegeben am ' . h(fg_datum((string)($d['freigegebenAm'] ?? ''))) : ($zu ? 'Abgeschlossen' : count($offen) . ' von ' . count($punkte) . ' Punkten offen') ?><?= (int)($d['runde'] ?? 1) > 1 ? ' · Runde ' . (int)$d['runde'] : '' ?></div>
<?php if (trim((string)($d['nachricht'] ?? '')) !== ''): ?><div class="intro"><?= h((string)$d['nachricht']) ?></div><?php else: ?><div style="height:22px"></div><?php endif; ?>
<form method="post" action="freigabe.php">
<input type="hidden" name="t" value="<?= h($tok) ?>">
<?php foreach ($punkte as $p): $pid = h((string)($p['id'] ?? '')); $ps = (string)($p['status'] ?? 'offen'); $img = fg_url((string)($p['bild'] ?? '')); $url = fg_url((string)($p['url'] ?? '')); ?>
<div class="card">
<?php if ($img): ?><img class="img" src="<?= h($img) ?>" alt="" loading="lazy"><?php endif; ?>
<div class="ci"><h2><?= h((string)($p['titel'] ?? '')) ?><?php if ($ps === 'ok'): ?><span class="pill ok">Freigegeben</span><?php elseif ($ps === 'aenderung'): ?><span class="pill">Änderung gewünscht</span><?php endif; ?></h2>
<?php if (trim((string)($p['text'] ?? '')) !== ''): ?><p><?= h((string)$p['text']) ?></p><?php endif; ?>
<?php if ($url): ?><a class="lnk" href="<?= h($url) ?>" target="_blank" rel="noopener noreferrer">Ansehen ↗</a><?php endif; ?>
<?php if ($ps === 'ok'): ?><div class="done">Freigegeben von <?= h((string)($p['von'] ?? '')) ?>, <?= h(fg_datum((string)($p['am'] ?? ''))) ?></div>
<?php elseif (!$zu): ?>
<?php if ($ps === 'aenderung'): ?><div class="done">Ihr Wunsch vom <?= h(fg_datum((string)($p['am'] ?? ''))) ?>: „<?= h((string)($p['kommentar'] ?? '')) ?>“</div><?php endif; ?>
<div class="ch"><label><input type="radio" name="s[<?= $pid ?>]" value="ok"> Passt so, freigegeben</label><label><input type="radio" name="s[<?= $pid ?>]" value="aenderung"> Bitte ändern</label></div>
<textarea name="k[<?= $pid ?>]" placeholder="Was soll geändert werden? (nur bei „Bitte ändern“)" maxlength="2000"></textarea>
<?php endif; ?>
</div></div>
<?php endforeach; ?>
<?php if (!$zu && $offen): ?>
<div class="foot"><b>Noch etwas?</b><textarea name="allg" placeholder="Allgemeine Anmerkungen (optional)" maxlength="3000" style="margin-top:0"></textarea>
<b style="margin-top:14px">Ihr Name</b><input type="text" name="name" required maxlength="80" autocomplete="name" placeholder="Vor- und Nachname">
<button type="submit">Rückmeldung senden</button>
<div class="small">Mit „Passt so“ geben Sie den Punkt verbindlich frei. Spätere Änderungen daran sind ggf. ein Zusatzaufwand.</div></div>
<?php endif; ?>
</form>
<?php $vl = array_reverse(is_array($d['verlauf'] ?? null) ? $d['verlauf'] : []); if ($vl): ?>
<div class="hist"><b style="color:var(--t)">Verlauf</b><?php foreach (array_slice($vl, 0, 30) as $v): ?>
<div><?= h(fg_datum((string)($v['am'] ?? ''))) ?> · <?= h((string)($v['name'] ?? '')) ?> · <?= h((string)($v['titel'] ?? '')) ?>: <?= ($v['status'] ?? '') === 'ok' ? 'freigegeben' : (($v['status'] ?? '') === 'aenderung' ? 'Änderung gewünscht' : 'Anmerkung') ?><?= trim((string)($v['kommentar'] ?? '')) !== '' ? ' – „' . h((string)$v['kommentar']) . '“' : '' ?></div>
<?php endforeach; ?></div><?php endif; ?>
<div class="small">F18 Studio · Diese Seite ist nur über den persönlichen Link erreichbar.</div>
<?php endif; ?>
</div></body></html>
