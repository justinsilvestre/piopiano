mod midi;

/// Opens the app's window and runs until it is closed.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    midi::register(tauri::Builder::default())
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}
