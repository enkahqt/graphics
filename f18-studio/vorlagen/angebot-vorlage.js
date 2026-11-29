// Angebotsvorlage F18 Studio als .docx (für Import in Google Docs)
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, BorderStyle, LevelFormat, PageBreak, Footer, TabStopType, HeadingLevel,
} = require('docx');

const G = '152621', AU = 'B8975A', SOFT = '4A564F', LINE = 'DDD8CB', HL = 'F6F3EA';
const BODY = 'Inter Tight', HEAD = 'Fraunces';
const W = 9638; // Textbreite A4 bei 2 cm Rand (11906 - 2*1134)

const t = (text, o = {}) => new TextRun({ text, font: BODY, size: 19, color: G, ...o });
const ph = (text, o = {}) => new TextRun({ text, font: BODY, size: 19, color: G, highlight: 'yellow', ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [runs], spacing: { after: 80, line: 276 }, ...o });
const eyebrow = (text) => p(t(text.toUpperCase(), { size: 15, bold: true, color: AU, characterSpacing: 40 }), { spacing: { before: 240, after: 60 } });
const h1 = (text) => new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text, font: HEAD, size: 44, bold: true, color: G })], spacing: { before: 0, after: 80 } });
const h2 = (text, before = 320) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, font: HEAD, size: 26, bold: true, color: G })], spacing: { before, after: 100 }, keepNext: true });
const h3 = (text, extra) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, font: HEAD, size: 21, bold: true, color: G }), ...(extra ? [t(' ' + extra, { color: SOFT })] : [])], spacing: { before: 140, after: 40 }, keepNext: true });
const li = (runs) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: Array.isArray(runs) ? runs : [t(runs)], spacing: { after: 30, line: 264 } });
const muted = (text, size = 17) => p(t(text, { color: SOFT, size }));

const noBorders = { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } };
const rowBorders = { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE } };
const cell = (children, width, o = {}) => new TableCell({ children, width: { size: width, type: WidthType.DXA }, borders: o.borders || noBorders, shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined, margins: { top: 80, bottom: 80, left: 100, right: 100 }, verticalAlign: o.va });

// ---- Kopf: Logo links, Absender rechts
const logo = new ImageRun({ type: 'png', data: fs.readFileSync(__dirname + '/f18-logo-dunkel.png'), transformation: { width: 96, height: 93 } });
const head = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: [4819, 4819],
  rows: [new TableRow({ children: [
    cell([new Paragraph({ children: [logo] })], 4819, { borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 12, color: G } } }),
    cell([
      p(t('F18 Studio · Dina & Nico Koch GbR', { size: 16, color: SOFT }), { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
      p(t('Ansprechpartner: Nico Koch', { size: 16, color: SOFT }), { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
      p(t('Hüttenberg 2 · 37581 Bad Gandersheim', { size: 16, color: SOFT }), { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
      p(t('hallo@f18studio.de · +49 173 6603356', { size: 16, color: SOFT }), { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
    ], 4819, { borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 12, color: G } }, va: 'bottom' }),
  ] })],
});

// ---- Empfänger + Angebotsdaten
const addr = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: [5638, 4000],
  rows: [new TableRow({ children: [
    cell([
      p(ph('[Firma / Betreibergesellschaft]'), { spacing: { after: 0 } }),
      p(ph('[Name des Clubs]'), { spacing: { after: 0 } }),
      p(ph('[z. Hd. Ansprechperson]'), { spacing: { after: 0 } }),
      p(ph('[Straße Nr.]'), { spacing: { after: 0 } }),
      p(ph('[PLZ Ort]'), { spacing: { after: 0 } }),
    ], 5638),
    cell([
      p([t('Angebot Nr. '), ph('[2026-00X]', { bold: true })], { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
      p([t('Datum: '), ph('[TT.MM.JJJJ]')], { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
      p([t('Gültig bis: '), ph('[TT.MM.JJJJ, ca. 14 Tage]')], { alignment: AlignmentType.RIGHT, spacing: { after: 0 } }),
    ], 4000),
  ] })],
});

// ---- Paketauswahl
const pkgCols = [600, 6038, 3000];
const pkgRow = (title, extra, desc, price, fill) => new TableRow({ children: [
  cell([p(t('☐', { size: 24 }))], pkgCols[0], { borders: rowBorders, fill }),
  cell([p([new TextRun({ text: title, font: HEAD, bold: true, size: 21, color: G }), ...(extra ? [t('   ' + extra.toUpperCase(), { size: 14, bold: true, color: AU, characterSpacing: 30 })] : [])], { spacing: { after: 20 } }), p(t(desc, { color: SOFT, size: 17 }), { spacing: { after: 0 } })], pkgCols[1], { borders: rowBorders, fill }),
  cell([p(price, { alignment: AlignmentType.RIGHT })], pkgCols[2], { borders: rowBorders, fill }),
] });
const pkgs = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: pkgCols,
  rows: [
    new TableRow({ children: [
      cell([p('')], pkgCols[0], { borders: rowBorders }),
      cell([p(t('PAKET', { size: 15, bold: true, color: SOFT, characterSpacing: 30 }))], pkgCols[1], { borders: rowBorders }),
      cell([p(t('PREIS NETTO', { size: 15, bold: true, color: SOFT, characterSpacing: 30 }), { alignment: AlignmentType.RIGHT })], pkgCols[2], { borders: rowBorders }),
    ] }),
    pkgRow('A · Website', null, 'Neuer Auftritt mit allen Seiten wie im Entwurf (Leistungen 1–3)', [ph('[6.900,00 €]'), t(' einmalig')]),
    pkgRow('B · Website + Fotos', 'Empfehlung', 'Paket A plus Saison-Shooting, ein ganzer Tag (Leistungen 1–4)', [ph('[7.900,00 €]'), t(' einmalig')], HL),
    pkgRow('Option · Pflege', null, 'Hosting, Sicherheit und Änderungen (Leistung 5), zu A oder B buchbar', [ph('[149,00 €]'), t(' / Monat')]),
  ],
});

// ---- Unterschriften
const sig = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: [4569, 500, 4569],
  rows: [new TableRow({ children: [
    cell([p(''), p(''), p(t('Ort, Datum, Unterschrift und Stempel Auftraggeber', { size: 16, color: SOFT }), { border: { top: { style: BorderStyle.SINGLE, size: 6, color: G, space: 4 } } })], 4569),
    cell([p('')], 500),
    cell([p(''), p(''), p(t('Ort, Datum, Unterschrift F18 Studio · Nico Koch', { size: 16, color: SOFT }), { border: { top: { style: BorderStyle.SINGLE, size: 6, color: G, space: 4 } } })], 4569),
  ] })],
});

const footer = new Footer({ children: [p(t('F18 Studio ist eine Marke der Dina & Nico Koch GbR · Gesellschafter: Dina Koch, Nico Koch · Hüttenberg 2, 37581 Bad Gandersheim · hallo@f18studio.de · +49 173 6603356 · Steuernummer 35/232/31509 · USt-IdNr. DE344358225', { size: 13, color: SOFT }), { alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } } })] });

const doc = new Document({
  creator: 'F18 Studio', title: 'Angebotsvorlage F18 Studio',
  styles: {
    default: { document: { run: { font: BODY, size: 19, color: G } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: HEAD, size: 44, bold: true, color: G }, paragraph: { spacing: { before: 0, after: 80 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: HEAD, size: 26, bold: true, color: G }, paragraph: { spacing: { before: 320, after: 100 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { font: HEAD, size: 21, bold: true, color: G }, paragraph: { spacing: { before: 140, after: 40 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1020, bottom: 1134, left: 1134, right: 1134, footer: 500 } } },
    footers: { default: footer },
    children: [
      head,
      p(''),
      addr,
      eyebrow('Angebot'),
      h1('Neuer Auftritt für die Saison [Jahr]'),
      p([ph('[Kurzbeschreibung, z. B.: Website-Relaunch, Saison-Shooting und Pflege. Livegang bis TT.MM.JJJJ.]', { color: SOFT })]),

      h2('Ihre Auswahl'),
      pkgs,
      p([t('Alle Preise netto zzgl. 19 % Umsatzsteuer. ', { size: 16, color: SOFT }), ph('[Beispiel Paket B: 7.900,00 € zzgl. 1.501,00 € USt. = 9.401,00 € brutto.]', { size: 16, color: SOFT })], { spacing: { before: 80 } }),

      h2('Zeitplan'),
      p([t('Start', { bold: true }), t(' '), ph('[Monat]'), t(' · Feinschliff', { bold: true }), t(' '), ph('[Monat]'), t(' · Livegang', { bold: true }), t(' bis '), ph('[Datum]'), t(' · Saison-Shooting', { bold: true }), t(' '), ph('[Monat]'), t(' (Paket B)')]),
      muted('Der Livegang zum genannten Termin setzt voraus, dass Inhalte und Freigaben vier Wochen vorher vorliegen.'),

      h2('Auftrag'),
      p(t('Hiermit beauftragen wir F18 Studio mit dem oben angekreuzten Paket. Es gelten die Leistungen und Bedingungen auf Seite 2.')),
      sig,

      new Paragraph({ children: [new PageBreak()] }),

      h2('Leistungen', 0),
      h3('1 · Konzept und Design'),
      li('Kick-off-Termin vor Ort oder per Video'),
      li('Seitenstruktur nach Zielgruppen: Spielen, Platz, Golf lernen, Mitgliedschaft, Club, Restaurant'),
      li('Gestaltung im Erscheinungsbild des Clubs, für Computer, Tablet und Handy'),
      li('Zwei Abstimmungsrunden inklusive'),
      h3('2 · Umsetzung'),
      li([ph('[Seitenliste anpassen:]'), t(' Startseite, Golfplatz (interaktive Tour über 18 Bahnen, Scorekarte, Platzregeln), Gäste & Greenfee, Golfen lernen, Mitgliedschaft, Club & Turniere, Restaurant, Impressum, Datenschutz')]),
      li('Einfache Eingabe für Platzstatus und News durch das Sekretariat'),
      li('Verlinkung der bestehenden Startzeitbuchung'),
      li('Übernahme und Überarbeitung der vorhandenen Texte und Bilder'),
      li('Ohne Cookies und Drittanbieter, Schriften selbst gehostet'),
      h3('3 · Livegang'),
      li('Einrichtung beim Hosting-Anbieter, Umzug der Domain'),
      li('Weiterleitungen der alten Adressen (Google-Platzierungen bleiben erhalten)'),
      li('Einweisung des Sekretariats (ca. 30 Minuten)'),
      h3('4 · Saison-Shooting', '(nur Paket B)'),
      li([t('Ein ganzer Tag auf der Anlage im '), ph('[Frühjahr JJJJ (April/Mai)]'), t(', wetterabhängig')]),
      li('Platz, Clubhaus, Restaurant, Menschen beim Spiel'),
      li('50–70 bearbeitete Bilder, Einbau der besten Motive in die Website'),
      li('Nutzung auch für Social Media, Newsletter und Drucksachen des Clubs'),
      h3('5 · Pflege', '(Option)'),
      li('Hosting, Sicherheits-Updates, Sicherungen'),
      li('Änderungen per Mail bis 1 Std./Monat, Bearbeitung am nächsten Werktag'),
      li('Jährlicher Saisonstart-Check (Preise, Termine, Bilder)'),

      h2('Bedingungen'),
      h3('Zahlung'),
      p(t('Pakete A und B: 50 % bei Auftrag, 50 % bei Livegang. Das Shooting in Paket B ist mit dem Livegang abgegolten. Rechnungen zahlbar innerhalb von 14 Tagen.')),
      h3('Pflege'),
      p(t('Beginnt mit dem Livegang. Laufzeit 12 Monate, danach monatlich kündbar. Abrechnung monatlich oder jährlich im Voraus.')),
      h3('Mitwirkung'),
      p(t('Der Auftraggeber stellt Inhalte (Preise, Termine, Texte), Zugänge zu Domain und Hosting sowie eine feste Ansprechperson bereit.')),
      h3('Nutzungsrechte'),
      p(t('Mit vollständiger Bezahlung erhält der Auftraggeber das zeitlich und räumlich unbeschränkte Recht, Website und Fotos für eigene Zwecke zu nutzen, auch in Social Media und Drucksachen. Eine Weitergabe oder ein Verkauf an Dritte ist nicht eingeschlossen. F18 Studio darf das Projekt als Referenz zeigen.')),
      h3('Zusätzliche Wünsche'),
      p(t('Leistungen über diesen Umfang hinaus nach Absprache zu 85 € netto je Stunde.')),
    ],
  }],
});

Packer.toBuffer(doc).then(buf => { fs.writeFileSync(__dirname + '/F18 Studio – Angebotsvorlage.docx', buf); console.log('ok'); });
