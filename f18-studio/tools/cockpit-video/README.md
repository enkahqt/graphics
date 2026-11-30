# Cockpit-Erklärvideo

1. Offline-Demo bauen (cockpit/tools/offline-demo).
2. `node capd.js "<Demo-Ordner>"` (Desktop) und `node cap.js "<Demo-Ordner>"` (Handy) nehmen die Bildschirme auf.
3. Schriften und `f18-logo-hell.svg` in den Ordner legen, `node rv.js` rendert die Frames.
4. `ffmpeg -framerate 30 -i frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 18 cockpit-erklaert.mp4`

Ablauf und Texte stehen in `video.html` (`frame(i)`, 40 s).
