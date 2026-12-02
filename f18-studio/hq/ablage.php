<?php
// F18 HQ – automatische Ablage in Google Drive (geteiltes Laufwerk „F18 Studio“)
//   02 Akquise/Clubs/<JJJJ-MM Clubname>/00 Akquise   Interessenten
//   03 Kunden/<JJJJ-MM Clubname>/…                   ab Angebot oder Auftrag, Unterordner aus „03 Kunden/_Vorlage Kunde“
//   99 Archiv/<JJJJ-MM Clubname>                      verloren oder archiviert
//   00 Verwaltung/Angebote|Rechnungen/<Jahr>          zentrale Kopie jedes festgeschriebenen Belegs
declare(strict_types=1);
if (!defined('HQ')) { http_response_code(403); exit; }

const HQ_AB_AKQUISE = '02 Akquise';
const HQ_AB_KUNDEN = '03 Kunden';
const HQ_AB_ARCHIV = '99 Archiv';
const HQ_AB_VERWALTUNG = '00 Verwaltung';
const HQ_AB_VORLAGE = '_Vorlage Kunde';
const HQ_AB_SUB_AKQUISE = '00 Akquise';
const HQ_AB_SUB_ANGEBOT = '01 Angebot & Vertrag';

function hq_ab_ready(): bool {
    try { $s = hq_g_status(); return $s['connected'] && (string)$s['root'] !== ''; } catch (Throwable $e) { return false; }
}
function hq_ab_on(): bool { return hq_secret_get('g_belege_kopie') !== '0' && hq_ab_ready(); }

/** Ordnername wie der Club heißt: nur „Golfclub“ am Anfang wird zu „GC“, Rechtsform fällt weg */
function hq_ab_clubname(string $n): string {
    $n = preg_replace('/[\s,]+(e\.\s?V\.|GmbH(\s*&\s*Co\.\s*KG)?|mbH|KG|AG|UG( \(haftungsbeschränkt\))?)(?=\s|$)/u', '', trim($n));
    $n = preg_replace('/^(Golf-?\s?Club|Golfclub)\s+/iu', 'GC ', (string)$n);
    return trim(preg_replace('/[\/\\\\:*?"<>|]+/', '-', preg_replace('/\s+/', ' ', (string)$n)), " -.") ?: 'Club';
}

function hq_ab_parents(): array {
    static $p = null; if ($p) return $p;
    $root = (string)hq_secret_get('g_root');
    $p = ['akquise' => hq_drive_folder('Clubs', hq_drive_folder(HQ_AB_AKQUISE, $root)['id'])['id'],
          'kunden' => hq_drive_folder(HQ_AB_KUNDEN, $root)['id'], 'archiv' => hq_drive_folder(HQ_AB_ARCHIV, $root)['id']];
    return $p;
}
function hq_ab_ziel(array $c, bool $kunde = false): string {
    if (!empty($c['archiviert']) || ($c['phase'] ?? '') === 'verloren') return 'archiv';
    return ($kunde || in_array($c['phase'] ?? '', ['angebot', 'auftrag'], true) || !empty($c['kunde'])) ? 'kunden' : 'akquise';
}

/** Ordner des Clubs holen; legt ihn bei Bedarf an (oder verknüpft einen vorhandenen gleichen Namens) und legt ihn an die richtige Stelle */
function hq_ab_club(string $cid, bool $kunde = false): ?string {
    if (!hq_ab_ready()) return null;
    $c = hq_doc('clubs', $cid); if (!$c) return null;
    $fid = hq_drive_id((string)($c['driveFolder'] ?? ''));
    if ($fid === '') {
        $name = hq_ab_clubname((string)($c['name'] ?? $cid)); $P = hq_ab_parents();
        foreach ($P as $parent) {
            $q = "name contains '" . str_replace(["\\", "'"], ["\\\\", "\\'"], $name) . "' and '" . $parent . "' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder'";
            foreach ((hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files?' . HQ_DRIVE_Q . '&q=' . rawurlencode($q) . '&pageSize=20&fields=files(id,name)')['files'] ?? []) as $f) {
                if (preg_match('/^\d{4}-\d{2} ' . preg_quote($name, '/') . '$/u', (string)$f['name'])) { $fid = (string)$f['id']; break 2; }
            }
        }
        if ($fid === '') $fid = (string)hq_gapi('POST', 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', ['name' => date('Y-m') . ' ' . $name, 'mimeType' => 'application/vnd.google-apps.folder', 'parents' => [$P[hq_ab_ziel($c, $kunde)]]])['id'];
        hq_put('clubs', $cid, ['driveFolder' => $fid], 'update', 'hq', true);
        $c['driveFolder'] = $fid;
    }
    hq_ab_sync($cid, $c, $kunde);
    return $fid;
}

/** Ordner an die Stelle legen, die zum Status passt, und die Unterordner sicherstellen */
function hq_ab_sync(string $cid, ?array $c = null, bool $kunde = false): void {
    if (!hq_ab_ready()) return;
    $c = $c ?? hq_doc('clubs', $cid); if (!$c) return;
    $fid = hq_drive_id((string)($c['driveFolder'] ?? '')); if ($fid === '') return;
    $P = hq_ab_parents(); $ziel = hq_ab_ziel($c, $kunde);
    $meta = hq_gapi('GET', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($fid) . '?supportsAllDrives=true&fields=id,parents');
    $cur = (array)($meta['parents'] ?? []);
    // Nur Ordner verschieben, die in einem der drei verwalteten Bereiche liegen (von Hand woanders verknüpfte bleiben, wo sie sind)
    if (array_intersect($cur, $P) && !in_array($P[$ziel], $cur, true)) {
        hq_gapi('PATCH', 'https://www.googleapis.com/drive/v3/files/' . rawurlencode($fid) . '?supportsAllDrives=true&addParents=' . rawurlencode($P[$ziel]) . '&removeParents=' . rawurlencode(implode(',', $cur)) . '&fields=id', []);
    }
    if ($ziel === 'archiv') return;
    hq_drive_folder(HQ_AB_SUB_AKQUISE, $fid);
    if ($ziel === 'kunden') {
        $vorlage = hq_drive_find(HQ_AB_VORLAGE, $P['kunden'], true);
        $subs = $vorlage ? array_filter(hq_drive_list((string)$vorlage['id']), fn($f) => ($f['mimeType'] ?? '') === 'application/vnd.google-apps.folder') : [];
        $names = $subs ? array_column($subs, 'name') : [HQ_AB_SUB_ANGEBOT, '02 Inhalte vom Kunden', '03 Design & Entwürfe', '04 Fotos', '05 Abnahme & Übergabe'];
        $have = array_column(hq_drive_list($fid), 'name');
        foreach ($names as $n) if (!in_array($n, $have, true)) hq_drive_folder((string)$n, $fid);
    }
}

/** Datei in einen Unterordner des Clubs legen (Fehler werden nur protokolliert) */
function hq_ab_put(string $cid, string $sub, string $name, string $mime, string $content, bool $kunde = false): ?array {
    try {
        if (!hq_ab_on()) return null;
        $fid = hq_ab_club($cid, $kunde); if (!$fid) return null;
        return hq_drive_upload($name, $mime, $content, hq_drive_folder($sub, $fid)['id'], true);
    } catch (Throwable $e) { error_log('F18 HQ Ablage: ' . $e->getMessage()); return null; }
}
/** Zentrale Kopie unter 00 Verwaltung/<Angebote|Rechnungen>/<Jahr> */
function hq_ab_zentral(string $bereich, string $name, string $content): void {
    try {
        if (!hq_ab_on()) return;
        $v = hq_drive_folder(HQ_AB_VERWALTUNG, (string)hq_secret_get('g_root'));
        hq_drive_upload($name, 'application/pdf', $content, hq_drive_folder(date('Y'), hq_drive_folder($bereich, $v['id'])['id'])['id']);
    } catch (Throwable $e) { error_log('F18 HQ Ablage zentral: ' . $e->getMessage()); }
}
