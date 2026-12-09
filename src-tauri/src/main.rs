// Keeps Windows from opening a console window beside the app in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    piopiano_lib::run();
}
