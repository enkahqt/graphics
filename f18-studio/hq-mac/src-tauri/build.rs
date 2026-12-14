fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["set_badge", "set_tray", "notify", "open_external", "open_window", "open_google", "app_info"]),
    ))
    .expect("tauri build");
}
