# Bahnen-Überflug (Visualisierung)

3D-Überflug über eine Golfbahn aus offenen Daten, als Vorschau für Drohnen-Angebote.

- Luftbild: LGLN DOP20 (WMS, CC BY 4.0, Quellenvermerk „© LGLN <Jahr>“ Pflicht)
- Gelände: AWS Terrain Tiles (terrarium)
- Bahnverlauf: OpenStreetMap (`golf=hole`, `ref=1`), Koordinaten in `index.html` (`P`)
- Kamera: `frame(i)` in `index.html`, 30 fps, `N` Frames

Ablauf: `maplibre-gl.js/.css` (4.7.1) und Schriften/Logo in den Ordner legen, dann
`node render.js` (Frames in `frames/`) und
`ffmpeg -framerate 30 -i frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 18 out.mp4`.

Immer als Visualisierung kennzeichnen, nicht als Drohnenaufnahme.
