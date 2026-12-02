#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::{Arc, Mutex};

// Nhúng trực tiếp toàn bộ binary của local_engine vào file exe
const ENGINE_BYTES: &[u8] = include_bytes!("../binaries/local_engine-x86_64-pc-windows-msvc.exe");

fn get_app_dir() -> PathBuf {
    match std::env::var("LOCALAPPDATA") {
        Ok(val) => PathBuf::from(val).join("FBPageAutomator"),
        Err(_) => std::env::temp_dir().join("FBPageAutomator"),
    }
}

fn main() {
    let engine_process: Arc<Mutex<Option<Child>>> = Arc::new(Mutex::new(None));
    let proc_for_setup = engine_process.clone();
    let proc_for_exit = engine_process.clone();

    tauri::Builder::default()
        .setup(move |_app| {
            let app_dir = get_app_dir();
            let _ = fs::create_dir_all(&app_dir);
            let engine_path = app_dir.join("local_engine.exe");

            // Dọn dẹp các tiến trình local_engine cũ bị sót để giải phóng port 28129 và lockfile
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                let _ = Command::new("taskkill")
                    .args(&["/F", "/IM", "local_engine.exe"])
                    .creation_flags(0x08000000) // CREATE_NO_WINDOW
                    .status();
                std::thread::sleep(std::time::Duration::from_millis(300));
            }

            // Tự động giải nén ngầm vào AppData nếu chưa có hoặc cập nhật phiên bản mới
            let should_write = match fs::metadata(&engine_path) {
                Ok(meta) => meta.len() != ENGINE_BYTES.len() as u64,
                Err(_) => true,
            };

            if should_write {
                let _ = fs::write(&engine_path, ENGINE_BYTES);
            }

            // Khởi chạy ngầm hoàn toàn local_engine (ẩn console)
            let mut cmd = Command::new(&engine_path);
            cmd.current_dir(&app_dir);
            cmd.env("FB_PAGE_AUTOMATOR_DATA_DIR", &app_dir);
            // Địa chỉ VPS License Server, nhúng lúc build (build_desktop.bat đọc từ src-ui/.env)
            if let Some(vps_url) = option_env!("FB_VPS_API_URL") {
                cmd.env("VPS_LICENSE_URL", vps_url);
            }

            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
            }

            match cmd.spawn() {
                Ok(child) => {
                    *proc_for_setup.lock().unwrap() = Some(child);
                }
                Err(e) => {
                    eprintln!("Khong the khoi chay local_engine: {}", e);
                }
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Loi khi build context Tauri")
        .run(move |_app_handle, event| {
            // Khi app tắt (bấm X, Alt+F4...), tự động kill sạch sẽ cả cây tiến trình local_engine
            if let tauri::RunEvent::Exit = event {
                if let Ok(mut lock) = proc_for_exit.lock() {
                    if let Some(mut child) = lock.take() {
                        #[cfg(target_os = "windows")]
                        {
                            use std::os::windows::process::CommandExt;
                            let pid = child.id();
                            let _ = Command::new("taskkill")
                                .args(&["/F", "/T", "/PID", &pid.to_string()])
                                .creation_flags(0x08000000)
                                .status();
                        }
                        let _ = child.kill();
                    }
                }
            }
        });
}
