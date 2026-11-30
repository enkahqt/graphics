"""Baut die Akquise-Zielliste aus Clubdaten (OSM) und Website-Check-Ergebnissen.
python3 zielliste.py clubs.json ergebnisse.json out.xlsx out.csv"""
import json, sys, csv, datetime, re
sys.path.insert(0, 'website-check'); from render import beobachtungen
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
clubs = json.load(open(sys.argv[1])); res = json.load(open(sys.argv[2]))
YEAR = datetime.date.today().year
def score(r):
    if not r or r.get('error') or (r.get('files') or 0) <= 2: return None
    s = 0
    mb = r.get('mb') or 0; s += 2 if mb > 4 else 1 if mb > 2 else 0
    s += 1 if (r.get('files') or 0) > 90 else 0
    st = r.get('smallTargets') or 0; s += 2 if st > 30 else 1 if st > 10 else 0
    s += 0 if r.get('tel') else 1
    s += 2 if r.get('overflow') or r.get('viewport') is False else 0
    s += 1 if r.get('googleFonts') else 0
    s += 1 if r.get('cms') == 'WordPress' else 0
    s += 1 if r.get('year') and r['year'] < YEAR - 1 else 0
    s += 2 if r.get('https') is False else 0
    return min(10, s)
NAME = re.compile(r'[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?\s+(?:von\s+)?[A-ZÄÖÜ][a-zäöüß]+')
def clean(r):
    v = r.get('vertreten') or ''
    m = NAME.search(v)
    r['vertreten'] = v if m and not re.match(r'(Tel|Vorstand|des |der |Golf)', v) else ''
    if r.get('rechtsform') == 'AG': r['rechtsform'] = ''
    return r
for k in res: clean(res[k])
rows = []
for c in clubs:
    r = res.get(c['id']); sc = score(r)
    status = ''
    if 'rothenberger' in c['name'].lower(): status = 'Angebot läuft (Club + Saison)'
    if 'hardenberg' in c['name'].lower(): status = 'Bestandskontakt'
    if not c['website']: prio = 'C'; note = 'Keine Website in OSM: Website selbst suchen'
    elif sc is None: prio = 'C'; note = 'Check fehlgeschlagen: ' + ((r or {}).get('error') or ('Seite leer oder gesperrt' if r else 'nicht geprüft'))[:60]
    else:
        prio = 'A' if sc >= 5 and c['km'] <= 100 else 'B' if sc >= 3 or c['km'] <= 100 else 'C'
        b = beobachtungen(r); note = b[0] if b else ''
        host = re.sub(r'^https?://', '', r.get('finalUrl') or '').split('/')[0].lower()
        if re.search(r'domainname|sedo|parking|bodis|dan\.com|afternic|hugedomains', host):
            note = 'Website leitet auf eine fremde Seite um (Domain abgelaufen?). Sofort prüfen.'
            for k in ('vertreten', 'email', 'phone', 'rechtsform'): r[k] = ''
    if status: prio = '–'
    rows.append(dict(c=c, r=r or {}, sc=sc, prio=prio, note=note, status=status))
# Wellen: A nach Entfernung, dann B
order = {'A': 0, 'B': 1, 'C': 2, '–': 3}
rows.sort(key=lambda x: (order[x['prio']], x['c']['km']))
n = 0
for x in rows:
    if x['prio'] in 'AB' and x['prio'] != '–':
        n += 1; x['welle'] = 'Dezember' if n <= 15 else 'Januar' if n <= 35 else 'Februar'
    else: x['welle'] = ''
H = ['Prio', 'Reihenfolge', 'Kanal', 'Club', 'Persönlicher Kontakt (wer?)', 'Ort', 'km', 'Website', 'Handlungsbedarf (0–10)', 'Wichtigste Beobachtung', 'System', 'MB', 'Dateien', 'Kleine Tippflächen',
     'Tel. antippbar', 'Google Fonts', 'Rechtsform (Impressum)', 'Vertreten durch (Impressum, prüfen)', 'E-Mail (prüfen)', 'Telefon (prüfen)',
     'Status', 'Kontakt am', 'Anruf 1', 'Anruf 2', 'Anruf 3', 'Ergebnis', 'Nächster Schritt', 'Wiedervorlage', 'Notizen']
def vals(x):
    c, r = x['c'], x['r']
    yn = lambda v: '' if v is None else ('ja' if v else 'nein')
    return [x['prio'], x['welle'], ('Besuch' if c['km'] <= 100 else 'Brief + Plakat') if x['welle'] else '', c['name'], '', c.get('town') or '', c['km'], r.get('finalUrl') or c['website'], x['sc'] if x['sc'] is not None else '',
            x['note'], r.get('cms') or '', r.get('mb', ''), r.get('files', ''), r.get('smallTargets', ''), yn(r.get('tel')) if r else '', yn(r.get('googleFonts')) if r else '',
            r.get('rechtsform') or '', r.get('vertreten') or '', r.get('email') or c.get('email') or '', r.get('phone') or c.get('phone') or '',
            x['status'] or ('offen' if x['welle'] else ''), '', '', '', '', '', '', '', '']
wb = Workbook(); ws = wb.active; ws.title = 'Zielliste'
ws.append(H)
for x in rows: ws.append(vals(x))
G = PatternFill('solid', fgColor='152621'); ws.row_dimensions[1].height = 32
for cell in ws[1]: cell.font = Font(bold=True, color='F3F1EB'); cell.fill = G; cell.alignment = Alignment(wrap_text=True, vertical='center')
widths = [6, 12, 13, 38, 24, 18, 6, 34, 12, 60, 12, 7, 8, 10, 9, 9, 14, 34, 28, 18, 18, 11, 10, 10, 10, 28, 28, 13, 30]
for i, w in enumerate(widths): ws.column_dimensions[chr(65 + i) if i < 26 else 'A' + chr(65 + i - 26)].width = w
ws.freeze_panes = 'E2'; ws.auto_filter.ref = ws.dimensions
fills = {'A': 'E3EEDF', 'B': 'F6F1E2', 'C': 'F3F1EB'}
for row in ws.iter_rows(min_row=2):
    f = fills.get(row[0].value)
    if f: row[0].fill = PatternFill('solid', fgColor=f)
dv = DataValidation(type='list', formula1='"offen,Brief raus,angerufen,nicht erreicht,Termin,Angebot,Auftrag,kein Interesse,ruht"', allow_blank=True)
ws.add_data_validation(dv); dv.add(f'U2:U{ws.max_row}')
ws2 = wb.create_sheet('So funktioniert die Liste')
for line in ['Prio A: Handlungsbedarf ab 5 und höchstens 100 km entfernt. Zuerst anschreiben.',
             'Prio B: Handlungsbedarf ab 3 oder in der Nähe. Prio C: wenig Bedarf, weit weg oder keine Website gefunden.',
             'Handlungsbedarf: Punkte aus dem automatischen Website-Check (Datenmenge, Tippflächen, Telefon-Link, Handybreite, Google Fonts, WordPress, alter Copyright-Hinweis, https).',
             'Reihenfolge: die ersten 15 Clubs im Dezember, dann Januar und Februar. Kanal: bis 100 km persönlich besuchen, weiter weg Brief mit Plakat.',
             'Persönlicher Kontakt: hier eintragen, wen du im Club kennst. Diese Clubs zuerst.',
             'Kontaktdaten stammen automatisch aus dem Impressum und müssen vor dem Brief geprüft werden (Name, Funktion, Anschrift).',
             'Clubdaten aus OpenStreetMap (© OpenStreetMap-Mitwirkende). Die Liste kann Lücken haben: fehlende Clubs einfach unten ergänzen.',
             f'Stand: {datetime.date.today():%d.%m.%Y}']:
    ws2.append([line])
ws2.column_dimensions['A'].width = 140
wb.save(sys.argv[3])
with open(sys.argv[4], 'w', newline='') as f:
    w = csv.writer(f); w.writerow(H); [w.writerow(vals(x)) for x in rows]
print('Zeilen', len(rows), 'A', sum(x['prio'] == 'A' for x in rows), 'B', sum(x['prio'] == 'B' for x in rows), 'C', sum(x['prio'] == 'C' for x in rows))
