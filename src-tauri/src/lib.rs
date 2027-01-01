/* Shadowmoon Tools · Rust 后端
 *
 * 六件小工具里有五件是纯前端算的（JSON/哈希/编码/换算/时间戳），
 * 后端只负责一件前端做不到的事：**从屏幕像素取色**。
 * 另外接一条协作总线，让其它应用知道 Tools 在线。
 */

use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::PathBuf,
};
use tauri::Window;

/* ================= 窗口控制 ================= */

#[tauri::command]
fn win_minimize(window: Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn win_toggle_maximize(window: Window) -> Result<bool, String> {
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
fn win_close(window: Window) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}
/// 主动开始拖动。
///
/// 为什么不让前端靠 `data-tauri-drag-region`：Tauri v2 只认「点中的那个元素本身」，
/// 顶栏 brand 里盖着 <i> 和 <small>，点上去 target 是子元素，属性就不生效了。
#[tauri::command]
fn win_start_drag(window: Window) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}


/* ================= 共享偏好 ================= */

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(default)]
struct Prefs {
    theme: String,
    locale: String,
}

impl Default for Prefs {
    fn default() -> Self {
        Self { theme: "dark".into(), locale: "zh".into() }
    }
}

fn prefs_path() -> PathBuf {
    let base = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".into());
    PathBuf::from(base).join("Shadowmoon").join("prefs.json")
}

#[tauri::command]
fn prefs_get() -> Option<Prefs> {
    let text = fs::read_to_string(prefs_path()).ok()?;
    serde_json::from_str::<Prefs>(text.trim_start_matches('\u{feff}')).ok()
}

#[tauri::command]
fn prefs_set(prefs: Prefs) -> Result<(), String> {
    let normalized = Prefs {
        theme: match prefs.theme.as_str() {
            "light" | "system" => prefs.theme.clone(),
            _ => "dark".into(),
        },
        locale: if prefs.locale == "en" { "en".into() } else { "zh".into() },
    };
    let path = prefs_path();
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(&normalized).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| e.to_string())
}

/* ================= 屏幕取色 ================= */

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
struct PixelColor {
    r: u8,
    g: u8,
    b: u8,
    /// 光标所在的屏幕坐标（物理像素）
    x: i32,
    y: i32,
}

/// Windows 的 COLORREF 是 0x00BBGGRR —— 低位是红，不是蓝。
/// 这个顺序反直觉，单独抽出来测。
fn colorref_to_rgb(color: u32) -> (u8, u8, u8) {
    let r = (color & 0xFF) as u8;
    let g = ((color >> 8) & 0xFF) as u8;
    let b = ((color >> 16) & 0xFF) as u8;
    (r, g, b)
}

/// 读光标位置那一个像素的颜色。
#[tauri::command]
fn pick_color() -> Result<PixelColor, String> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::{GetDC, GetPixel, ReleaseDC, CLR_INVALID};
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    let mut p = POINT::default();
    unsafe { GetCursorPos(&mut p) }.map_err(|e| format!("取不到光标位置：{e}"))?;

    // 整个屏幕的 DC（hwnd 传 None）
    let hdc = unsafe { GetDC(None) };
    if hdc.is_invalid() {
        return Err("取不到屏幕 DC".into());
    }
    let raw = unsafe { GetPixel(hdc, p.x, p.y) };
    unsafe { ReleaseDC(None, hdc) };

    if raw.0 == CLR_INVALID {
        return Err("这个位置取不到像素".into());
    }

    let (r, g, b) = colorref_to_rgb(raw.0);
    Ok(PixelColor { r, g, b, x: p.x, y: p.y })
}

/* ================= 总线 ================= */

#[tauri::command]
fn bus_ping() -> serde_json::Value {
    serde_json::json!({ "pong": true })
}

/* ================= 入口 ================= */

/* ---------------- 年度整活契约 ---------------- */
// 状态存在 %LOCALAPPDATA%\Shadowmoon\covenant.json，15 个应用共用一份。
// crate 零依赖，这里用一个 view 结构补上 serde 序列化。

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CovenantView {
    launches: u32,
    answered: bool,
    accepted: bool,
    never_ask: bool,
    should_ask: bool,
    first_seen: String,
}

impl From<shadowmoon_covenant::Covenant> for CovenantView {
    fn from(c: shadowmoon_covenant::Covenant) -> Self {
        Self {
            launches: c.launches,
            answered: c.answered,
            accepted: c.accepted,
            never_ask: c.never_ask,
            should_ask: c.should_ask(),
            first_seen: c.first_seen,
        }
    }
}

#[tauri::command]
fn covenant_launch() -> CovenantView {
    shadowmoon_covenant::bump_launch().into()
}

#[tauri::command]
fn covenant_answer(accepted: bool, never: bool) -> CovenantView {
    shadowmoon_covenant::answer(accepted, never).into()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|_app| {
            // 协作总线：注册 + 心跳 + 应答 ping；总线不在时静默降级
            let client = shadowmoon_bus::Client::new("tools", "Tools", &["tools"]);
            std::thread::spawn(move || {
                let _ = client.hello();
                let _ = client.publish("tools.ready", serde_json::json!({ "v": 1 }));
                let mut since = 0u64;
                loop {
                    let (events, next) = client.poll_with(since, 10_000);
                    since = next.max(since);
                    for ev in events {
                        if ev.topic == "cmd.tools" {
                            if let (Some(cmd), Some(reply_to), Some(request)) = (
                                ev.data.get("cmd").and_then(|v| v.as_str()),
                                ev.data.get("replyTo").and_then(|v| v.as_str()),
                                ev.data.get("requestId").and_then(|v| v.as_u64()),
                            ) {
                                if cmd == "ping" {
                                    let _ = client.reply(reply_to, request, true,
                                        serde_json::json!({ "pong": true }));
                                }
                            }
                        }
                    }
                    if !client.hello() {
                        break;
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            win_minimize,
            win_toggle_maximize,
            win_close,
            win_start_drag,
            prefs_get,
            prefs_set,
            pick_color,
            bus_ping,
            covenant_launch,
            covenant_answer
        
        ])
        .run(tauri::generate_context!())
        .expect("error while running Shadowmoon Tools");
}

/* ================= 单元测试 ================= */

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colorref_is_bgr_not_rgb() {
        // 0x00BBGGRR：纯红是 0x000000FF，纯蓝才是 0x00FF0000
        assert_eq!(colorref_to_rgb(0x000000FF), (255, 0, 0));
        assert_eq!(colorref_to_rgb(0x0000FF00), (0, 255, 0));
        assert_eq!(colorref_to_rgb(0x00FF0000), (0, 0, 255));
        assert_eq!(colorref_to_rgb(0x00FFFFFF), (255, 255, 255));
        assert_eq!(colorref_to_rgb(0x00000000), (0, 0, 0));
        // 常见色：0x00A55FD4 → R=0xD4 G=0x5F B=0xA5
        assert_eq!(colorref_to_rgb(0x00A55FD4), (0xD4, 0x5F, 0xA5));
    }

    #[test]
    fn pick_color_is_stable_or_errors_cleanly() {
        // 无头/远程会话下可能取不到 DC，此时必须返回 Err 而不是 panic
        match pick_color() {
            Ok(px) => {
                assert!(px.x.abs() < 100_000 && px.y.abs() < 100_000);
            }
            Err(e) => {
                assert!(!e.is_empty(), "失败也要带回原因");
            }
        }
    }
}
