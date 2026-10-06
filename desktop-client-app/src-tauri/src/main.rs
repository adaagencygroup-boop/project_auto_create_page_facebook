#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::api::process::{Command, CommandEvent};

fn main() {
    tauri::Builder::default()
        .setup(|_app| {
            // Tự động khởi chạy local_engine sidecar ở chế độ ngầm khi mở app
            match Command::new_sidecar("local_engine") {
                Ok(cmd) => match cmd.spawn() {
                    Ok((mut rx, _child)) => {
                        tauri::async_runtime::spawn(async move {
                            while let Some(event) = rx.recv().await {
                                match event {
                                    CommandEvent::Stdout(line) => println!("[Engine]: {}", line),
                                    CommandEvent::Stderr(line) => eprintln!("[Engine Err]: {}", line),
                                    _ => {}
                                }
                            }
                        });
                    }
                    Err(e) => {
                        eprintln!("Khong the spawn local_engine sidecar: {}", e);
                    }
                },
                Err(e) => {
                    eprintln!("Khong the cau hinh local_engine sidecar: {}", e);
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
