"""Erzeugt das Anschreiben als Word-Datei (öffnet sauber in Google Docs).
python3 anschreiben.py            -> Vorlage mit Platzhaltern
python3 anschreiben.py daten.json out.docx  -> ausgefülltes Anschreiben für einen Club
daten.json: {club, empfaenger:[Zeilen], datum, anrede, beobachtungen:[…], anlage}"""
import json, sys
from docx import Document
from docx.shared import Mm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from pathlib import Path

G = RGBColor(0x15, 0x26, 0x21); SOFT = RGBColor(0x4A, 0x56, 0x4F); AU = RGBColor(0xB8, 0x97, 0x5A)
LOGO = Path(__file__).resolve().parent.parent / 'vorlagen' / 'f18-logo-dunkel.png'

def brief(D=None):
  D = D or {}
  club = D.get('club') or '[Clubname]'
  d = Document()
  s = d.sections[0]
  s.page_width, s.page_height = Mm(210), Mm(297)
  s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = Mm(25), Mm(20), Mm(14), Mm(20)
  st = d.styles['Normal']; st.font.name = 'Inter Tight'; st.font.size = Pt(10); st.font.color.rgb = G
  st.paragraph_format.space_after = Pt(5); st.paragraph_format.line_spacing = 1.18

  def p(text='', bold=False, size=None, color=None, align=None, after=None, italic=False):
      par = d.add_paragraph()
      if text:
          r = par.add_run(text); r.bold = bold; r.italic = italic
          if size: r.font.size = Pt(size)
          if color: r.font.color.rgb = color
      if align: par.alignment = align
      if after is not None: par.paragraph_format.space_after = Pt(after)
      return par

  # Kopf
  hp = d.add_paragraph(); hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
  hp.add_run().add_picture(str(LOGO), width=Mm(22))
  p('F18 Studio · Nico Koch · Hüttenberg 2 · 37581 Bad Gandersheim · hallo@f18studio.de · +49 173 6603356',
    size=7.5, color=SOFT, align=WD_ALIGN_PARAGRAPH.RIGHT, after=10)

  # Anschrift (Platzhalter in eckigen Klammern)
  p('F18 Studio · Hüttenberg 2 · 37581 Bad Gandersheim', size=7, color=SOFT, after=2)
  for line in D.get('empfaenger') or [club, '[Frau/Herrn Vorname Nachname]', '[Funktion, z. B. Geschäftsführung / Präsident]', '[Straße Nr.]', '[PLZ Ort]']:
      p(line, after=0)
  p('', after=6)
  p('Bad Gandersheim, ' + (D.get('datum') or '[Datum]'), align=WD_ALIGN_PARAGRAPH.RIGHT, after=8)

  p('Ihre Website zum Saisonstart 2027 – eine kurze Auswertung', bold=True, size=12, after=8)

  body = [
   D.get('anrede') or '[Sehr geehrte Frau / Sehr geehrter Herr Nachname],',
   'mein Name ist Nico Koch. Ich bin Golfer, Fotograf und Webdesigner aus Bad Gandersheim. Ich habe mir die Website des ' + club + ' so angeschaut, wie es ein Gast tut, der zum ersten Mal bei Ihnen spielen möchte: am Handy, unterwegs, mit wenig Zeit. Die Auswertung liegt diesem Brief bei.',
   ('Drei Dinge sind mir aufgefallen:' if len(D.get('beobachtungen') or [1, 2, 3]) >= 3 else 'Aufgefallen ist mir:'),
  ]
  for t in body: p(t)
  for t in D.get('beobachtungen') or ['[Beobachtung 1, z. B. „Auf dem Handy sieht ein Gast zuerst Logo und Wetter, Greenfee und Startzeit liegen tief.“]',
            '[Beobachtung 2, z. B. „Die Startseite lädt 9,5 MB, unterwegs dauert das spürbar.“]',
            '[Beobachtung 3, z. B. „Zwei verschiedene Telefonnummern für das Sekretariat.“]']:
      par = p(t, after=3); par.paragraph_format.left_indent = Mm(5); par.paragraph_format.first_line_indent = Mm(-4)
      par.runs[0].text = '–  ' + t
  p('', after=2)
  for t in [
   'Die gute Nachricht: Das lässt sich bis zum Saisonstart lösen. Ich baue Websites für Golfanlagen, fotografiere den Platz selbst, auf Wunsch auch mit der Drohne, und bleibe danach Ihr fester Ansprechpartner. Platzstatus, News und Turniere pflegt Ihr Sekretariat im F18 Cockpit in Sekunden, auch am Handy und ohne sich in WordPress einarbeiten zu müssen.',
   'Wie Ihre Bahn 1 aus der Luft aussieht, zeigt Ihnen der QR-Code unten (eine Visualisierung aus Luftbilddaten).' if D.get('mitQr', not D) else None,
   'Ich rufe Sie in der kommenden Woche kurz an. Gern zeige ich Ihnen in 30 Minuten vor Ort, wie das für den ' + club + ' aussehen kann. Wer im Januar entscheidet, ist zum Saisonstart online.',
   'Mit sportlichen Grüßen',
  ]:
      if t: p(t)
  p('', after=8)
  p('Nico Koch', bold=True, after=0)
  p('F18 Studio · Design, Fotografie und Websites für Golfanlagen', size=9, color=SOFT, after=14)
  p(D.get('anlage') or '[QR-Code Überflug Bahn 1 hier einfügen]   Anlage: Website-Check ' + club, size=9, color=AU, after=0)

  # Fußzeile
  f = s.footer.paragraphs[0]
  r = f.add_run('F18 Studio ist eine Marke der Dina & Nico Koch GbR · Gesellschafter: Dina Koch, Nico Koch · Hüttenberg 2, 37581 Bad Gandersheim · '
                'Steuernummer 35/232/31509 · USt-IdNr. DE344358225')
  r.font.size = Pt(7); r.font.color.rgb = SOFT
  return d

if __name__ == '__main__':
    if len(sys.argv) > 2:
        brief(json.load(open(sys.argv[1]))).save(sys.argv[2])
    else:
        brief().save(Path(__file__).resolve().parent / 'F18 Studio – Anschreiben Akquise.docx')
    print('ok')
