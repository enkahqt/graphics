<?php
// F18 HQ – Akquise-Unterlagen über die Werkstatt (eigener Container): Website-Check, Anschreiben, Scorekarte
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

function hq_werk_ok(): bool { return (bool)getenv('HQ_WERK_URL') && (bool)getenv('HQ_WERK_TOKEN'); }

/** Auftrag an die Werkstatt schicken; wirft DomainException mit lesbarer Meldung */
function hq_werk(string $job, array $q, int $timeout = 200): array {
    if (!hq_werk_ok()) throw new DomainException('Die Werkstatt ist auf diesem Server nicht eingerichtet.');
    @set_time_limit($timeout + 30);
    $ch = curl_init(rtrim((string)getenv('HQ_WERK_URL'), '/') . '/' . $job);
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($q, JSON_UNESCAPED_UNICODE), CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'X-Werk-Token: ' . getenv('HQ_WERK_TOKEN')]]);
    $res = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
    if ($res === false) throw new DomainException('Die Werkstatt antwortet nicht (' . $err . '). Bitte später noch einmal versuchen.');
    $j = json_decode((string)$res, true);
    if (!is_array($j)) throw new DomainException('Unerwartete Antwort der Werkstatt.');
    if (!empty($j['error'])) throw new DomainException((string)$j['error']);
    if ($code !== 200) throw new DomainException('Werkstatt-Fehler ' . $code);
    return $j;
}

function hq_unterlagen_dir(string $club): string {
    $d = hq_data_dir() . '/unterlagen/' . $club;
    if (!is_dir($d)) @mkdir($d, 0750, true);
    return $d;
}

/** Datei am Club ablegen, in die Liste „unterlagen“ eintragen und – falls verbunden – in den Drive-Ordner des Clubs kopieren */
function hq_unterlage_save(string $club, array $doc, string $art, string $name, string $mime, string $content, string $user, array $also = []): array {
    $ext = pathinfo($name, PATHINFO_EXTENSION);
    $f = date('Ymd-His') . '-' . $art . '.' . $ext;
    file_put_contents(hq_unterlagen_dir($club) . '/' . $f, $content, LOCK_EX);
    $item = ['f' => $f, 'name' => $name, 'art' => $art, 't' => gmdate('c'), 'by' => $user, 'groesse' => strlen($content)];
    try {
        if (!empty($doc['driveFolder']) && hq_g_status()['connected']) {
            $r = hq_drive_upload($name, $mime, $content, (string)$doc['driveFolder'], true);
            $item['drive'] = (string)($r['webViewLink'] ?? '');
        }
    } catch (Throwable $e) { error_log('F18 HQ Unterlage → Drive: ' . $e->getMessage()); }
    $data = ['field' => 'unterlagen', 'item' => $item, 'max' => 100];
    if ($also) $data['also'] = $also;
    hq_put('clubs', $club, $data, 'push', $user);
    return $item;
}

function hq_short_name(string $n): string {
    $n = preg_replace('/\s(e\.\s?V\.|GmbH(\s*&\s*Co\.\s*KG)?|KG|AG)(?=\s|$)/u', '', $n);
    $n = preg_replace('/^(Golf-?\s?(und\s+Land-?\s?)?Club|Golfclub|GC|G&LC|GLC|Golfpark|Golfanlage)\s+/iu', '', trim((string)$n));
    return trim(preg_replace('/\s+/', ' ', (string)$n), " -·") ?: 'Club';
}
