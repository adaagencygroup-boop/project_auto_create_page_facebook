// #![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

#[tauri::command]
fn start_local_engine() -> Result<String, String> {
    // Spawns local_engine.exe sidecar or python script
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd")
            .args(&["/C", "start /b python local-engine/local_engine.py"])
            .spawn();
    }
    Ok("Engine spawn command initiated".into())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![start_local_engine])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
