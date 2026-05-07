use tauri::{AppHandle, Manager};
use tauri::tray::{TrayIconBuilder, MouseButton, TrayIconEvent};
use tauri_plugin_positioner::{WindowExt, Position};
use std::time::Duration;
use arboard::Clipboard;
use tauri::Emitter;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let _tray = TrayIconBuilder::new()
                .on_tray_icon_event(|tray, event| {
                    tauri_plugin_positioner::on_tray_event(tray.app_handle(), &event);
                    match event {
                        TrayIconEvent::Click { button: MouseButton::Left, .. } | 
                        TrayIconEvent::Click { button: MouseButton::Right, .. } => {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.move_window(Position::TrayCenter);
                                if window.is_visible().unwrap_or(false) {
                                    let _ = window.hide();
                                } else {
                                    let _ = window.show();
                                    let _ = window.set_focus();
                                }
                            }
                        }
                        _ => {}
                    }
                })
                .icon(app.default_window_icon().unwrap().clone())
                .build(app)?;

            let app_handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut ctx = match Clipboard::new() {
                    Ok(ctx) => ctx,
                    Err(_) => return,
                };
                let mut last_clipboard = String::new();

                loop {
                    if let Ok(text) = ctx.get_text() {
                        if text != last_clipboard && !text.trim().is_empty() {
                            last_clipboard = text.clone();
                            let _ = app_handle.emit("clipboard-update", text);
                        }
                    }
                    std::thread::sleep(Duration::from_millis(500));
                }
            });

            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
