// F18 HQ für den Mac: zeigt hq.f18studio.de in einem eigenen Fenster und ergänzt, was eine Website nicht kann –
// Dock-Zahl, Mitteilungen, Stoppuhr in der Menüleiste, Kürzel ⌥⌘A für eine schnelle Aufgabe, Downloads in „Downloads“.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Mutex;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    webview::{DownloadEvent, NewWindowResponse},
    AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

const HQ: &str = "https://hq.f18studio.de/";
const HOST: &str = "hq.f18studio.de";
const QUICK_KEY: &str = "alt+super+KeyA";
// Google lehnt Anmeldungen in eingebetteten Fenstern ab; mit der Safari-Kennung klappt „Mit Google verbinden“.
const SAFARI_UA: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

struct StopItem(Mutex<Option<MenuItem<tauri::Wry>>>);

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("main")
}

fn show_main(app: &AppHandle) {
    if let Some(w) = main_window(app) {
        if let Ok(u) = w.url() {
            if !is_hq(&u) {
                let _ = w.navigate(HQ.parse().unwrap());
            }
        }
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Ruft im HQ window.HQX_desktop(aktion) auf (assets/desktop.js).
fn hq_call(app: &AppHandle, action: &str) {
    show_main(app);
    if let Some(w) = main_window(app) {
        let _ = w.eval(&format!("window.HQX_desktop&&window.HQX_desktop({:?})", action));
    }
}

fn is_hq(u: &url::Url) -> bool {
    u.scheme() == "https" && u.host_str() == Some(HOST)
}

/// Bau-Nummer der App (aus GitHub Actions), damit das HQ erkennt, welche Version installiert ist
#[tauri::command]
fn app_info() -> serde_json::Value {
    serde_json::json!({ "build": option_env!("GITHUB_RUN_NUMBER").unwrap_or("lokal"), "version": env!("CARGO_PKG_VERSION") })
}

#[tauri::command]
fn set_badge(app: AppHandle, count: i64) {
    if let Some(w) = main_window(&app) {
        let _ = w.set_badge_count(if count > 0 { Some(count) } else { None });
    }
}

#[tauri::command]
fn set_tray(app: AppHandle, title: String, running: bool) {
    if let Some(t) = app.tray_by_id("hq") {
        let t2 = title.chars().take(24).collect::<String>();
        let _ = t.set_title(if t2.is_empty() { None } else { Some(t2) });
    }
    if let Some(item) = app.state::<StopItem>().0.lock().unwrap().as_ref() {
        let _ = item.set_enabled(running);
    }
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) {
    let t: String = title.chars().take(120).collect();
    let b: String = body.chars().take(400).collect();
    let _ = app.notification().builder().title(t).body(b).show();
}

#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    let ok = url.starts_with("https://") || url.starts_with("http://") || url.starts_with("mailto:") || url.starts_with("tel:");
    if !ok {
        return Err("Link nicht erlaubt".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// Öffnet eine HQ-Seite (z. B. ein Beleg-PDF) in einem weiteren Fenster – mit derselben Anmeldung.
#[tauri::command]
fn open_window(app: AppHandle, url: String, title: Option<String>) -> Result<(), String> {
    let u = url::Url::parse(&url).map_err(|e| e.to_string())?;
    if !is_hq(&u) {
        return Err("Nur HQ-Seiten".into());
    }
    let label = format!("ansicht-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0));
    WebviewWindowBuilder::new(&app, label, WebviewUrl::External(u))
        .title(title.unwrap_or_else(|| "F18 HQ".into()))
        .inner_size(1000.0, 800.0)
        .on_download(on_download)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn is_google(u: &url::Url) -> bool {
    u.scheme() == "https" && matches!(u.host_str(), Some("docs.google.com") | Some("drive.google.com"))
}

/// Öffnet eine Google-Datei (Docs, Tabellen, Präsentationen) in einem eigenen App-Fenster.
/// Dort ist Google die Hauptseite statt einer Einbettung – so greift die Google-Anmeldung (einmal im Fenster anmelden, bleibt gespeichert).
/// Dieselbe Datei holt ihr vorhandenes Fenster nach vorn. Schließen meldet dem HQ, die Ansicht neu zu laden.
#[tauri::command]
fn open_google(app: AppHandle, url: String, title: Option<String>, ua: Option<String>, script: Option<String>) -> Result<(), String> {
    let u = url::Url::parse(&url).map_err(|e| e.to_string())?;
    if !is_google(&u) {
        return Err("Nur Google-Dateien".into());
    }
    let key: String = u.path().chars().filter(|c| c.is_ascii_alphanumeric()).collect::<String>().chars().rev().take(40).collect::<String>().chars().rev().collect();
    let label = format!("google-{}", key);
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(());
    }
    let ext = app.clone();
    let nav = app.clone();
    let name: String = title.unwrap_or_else(|| "Google".into()).chars().take(120).collect();
    let diag = app.clone();
    let mut b = WebviewWindowBuilder::new(&app, label, WebviewUrl::External(u))
        .title(name.clone())
        .inner_size(1280.0, 900.0)
        .min_inner_size(700.0, 500.0);
    // Browser-Kennung umschaltbar vom HQ aus: "safari" (Standard), "webkit" (Kennung des Systems) oder eine eigene Kennung
    b = match ua.as_deref() {
        None | Some("") | Some("safari") => b.user_agent(SAFARI_UA),
        Some("webkit") => b,
        Some(x) if x.len() < 400 && x.starts_with("Mozilla/5.0") => b.user_agent(x),
        _ => b.user_agent(SAFARI_UA),
    };
    // Anpassungen und Messung, die das HQ mitgibt (nur von der HQ-Seite aufrufbar)
    if let Some(js) = script.filter(|j| !j.is_empty() && j.len() < 60_000) {
        b = b.initialization_script(&js);
    }
    b.on_document_title_changed(move |w, t| {
            // Messwerte kommen als Fenstertitel „F18DIAG:…“ und gehen ans HQ weiter
            if let Some(data) = t.strip_prefix("F18DIAG:") {
                if let Some(m) = main_window(&diag) {
                    let _ = m.eval(&format!("window.HQX_desktop&&window.HQX_desktop('diag',{})", serde_json::to_string(&data.chars().take(20_000).collect::<String>()).unwrap_or_default()));
                }
                let _ = w.set_title(&name);
            }
        })
        .on_download(on_download)
        .on_navigation(move |u| {
            if u.scheme() == "mailto" || u.scheme() == "tel" {
                let _ = nav.opener().open_url(u.as_str(), None::<&str>);
                return false;
            }
            // Messwerte aus dem Google-Fenster (unsichtbarer Rahmen auf f18diag.invalid) ans HQ weitergeben – die Adresse wird nie geladen
            if u.host_str() == Some("f18diag.invalid") {
                let d: String = u.query_pairs().find(|(k, _)| k == "d").map(|(_, v)| v.into_owned()).unwrap_or_default();
                if let Some(m) = main_window(&nav) {
                    let _ = m.eval(&format!("window.HQX_desktop&&window.HQX_desktop('diag',{})", serde_json::to_string(&d.chars().take(20_000).collect::<String>()).unwrap_or_default()));
                }
                return false;
            }
            true
        })
        // Links aus dem Dokument (target=_blank) im Standardbrowser öffnen
        .on_new_window(move |u, _f| {
            if u.scheme() == "https" || u.scheme() == "http" || u.scheme() == "mailto" {
                let _ = ext.opener().open_url(u.as_str(), None::<&str>);
            }
            NewWindowResponse::Deny
        })
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn on_download(webview: tauri::Webview, event: DownloadEvent) -> bool {
    match event {
        DownloadEvent::Requested { destination, .. } => {
            // Ohne Rückfrage in den Downloads-Ordner; gleichnamige Dateien bekommen eine Nummer.
            if let Ok(dir) = webview.app_handle().path().download_dir() {
                let name = destination.file_name().map(|n| n.to_string_lossy().to_string()).filter(|n| !n.is_empty()).unwrap_or_else(|| "download".into());
                let mut target = dir.join(&name);
                let (stem, ext) = match name.rsplit_once('.') {
                    Some((s, e)) => (s.to_string(), format!(".{}", e)),
                    None => (name.clone(), String::new()),
                };
                let mut i = 2;
                while target.exists() && i < 100 {
                    target = dir.join(format!("{} ({}){}", stem, i, ext));
                    i += 1;
                }
                *destination = target;
            }
            true
        }
        DownloadEvent::Finished { path, success, .. } => {
            let app = webview.app_handle();
            if success {
                if let Some(p) = path {
                    let name = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                    let _ = app.notification().builder().title("Download fertig").body(format!("{} liegt in „Downloads“.", name)).show();
                    let _ = app.opener().reveal_item_in_dir(p);
                }
            } else {
                let _ = app.notification().builder().title("Download fehlgeschlagen").body("Bitte noch einmal versuchen.").show();
            }
            true
        }
        _ => true,
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        hq_call(app, "quick");
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![set_badge, set_tray, notify, open_external, open_window, open_google, app_info])
        .manage(StopItem(Mutex::new(None)))
        .setup(|app| {
            let handle = app.handle().clone();
            let nav_handle = handle.clone();

            // Hauptfenster: das HQ, mit Ampel-Knöpfen über der Kopfleiste
            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(HQ.parse().unwrap()))
                .title("F18 HQ")
                .inner_size(1440.0, 920.0)
                .min_inner_size(900.0, 600.0)
                .user_agent(SAFARI_UA)
                .on_download(on_download)
                .on_navigation(move |u| {
                    // gilt auch für iframes (Drive-Vorschau): Webseiten zulassen, Mail- und Telefonlinks an den Mac geben.
                    // Fremde Links öffnet assets/desktop.js beim Klick im Standardbrowser.
                    if u.scheme() == "mailto" || u.scheme() == "tel" {
                        let _ = nav_handle.opener().open_url(u.as_str(), None::<&str>);
                        return false;
                    }
                    true
                });
            #[cfg(target_os = "macos")]
            let win = win.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true).traffic_light_position(tauri::LogicalPosition::new(16.0, 24.0));
            win.build()?;

            // Menüleiste: Logo, bei laufender Stoppuhr mit Zeit daneben
            let open = MenuItem::with_id(app, "open", "HQ öffnen", true, None::<&str>)?;
            let quick = MenuItem::with_id(app, "quick", "Neue Aufgabe …\t⌥⌘A", true, None::<&str>)?;
            let stop = MenuItem::with_id(app, "stop", "Stoppuhr stoppen …", false, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "F18 HQ beenden", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&open, &quick, &sep1, &stop, &sep2, &quit])?;
            *app.state::<StopItem>().0.lock().unwrap() = Some(stop.clone());
            TrayIconBuilder::with_id("hq")
                .icon_templated(Image::from_bytes(include_bytes!("../icons/tray.png"))?)
                .menu(&menu)
                .show_menu_on_left_click(true)
                .tooltip("F18 HQ")
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "open" => show_main(app),
                    "quick" => hq_call(app, "quick"),
                    "stop" => hq_call(app, "stop"),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            // ⌥⌘A überall: schnelle Aufgabe
            if let Err(e) = handle.global_shortcut().register(QUICK_KEY) {
                eprintln!("Kürzel nicht verfügbar: {e}");
            }
            Ok(())
        })
        .on_window_event(|w, e| {
            // Rotes X versteckt das Hauptfenster nur – Stoppuhr, Mitteilungen und Dock-Zahl laufen weiter. Beenden mit ⌘Q.
            if let WindowEvent::CloseRequested { api, .. } = e {
                if w.label() == "main" {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
            // Google-Fenster zu: im HQ die Ansicht der Datei neu laden
            if let WindowEvent::Destroyed = e {
                if w.label().starts_with("google-") {
                    if let Some(m) = main_window(w.app_handle()) {
                        let _ = m.eval("window.HQX_desktop&&window.HQX_desktop('google-closed')");
                    }
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("F18 HQ konnte nicht starten")
        .run(|app, e| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = e {
                show_main(app);
            }
            let _ = (&app, &e);
        });
}
