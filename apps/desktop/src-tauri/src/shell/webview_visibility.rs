//! Tell the webview engine when the main window is hidden to the tray (issue #1661).
//!
//! `window.hide()` hides the OS window but WebView2 keeps its controller
//! "visible", so `document.hidden` stays false and Chromium keeps running rAF,
//! CSS animations and the GPU compositor for a window nobody can see. Marking
//! the controller invisible makes Chromium throttle all of it and fire
//! `visibilitychange`, which the renderer's drains rely on. Windows only:
//! macOS (WKWebView) and Linux (WebKitGTK) are expected to derive page
//! visibility from the native window's occlusion/map state (not verified on
//! those platforms).

use tauri::{Runtime, WebviewWindow};

/// Set the main webview visible or not. No-op off Windows.
#[cfg(windows)]
pub fn set_webview_visible<R: Runtime>(window: &WebviewWindow<R>, visible: bool) {
    let _ = window.with_webview(move |platform| {
        // SAFETY: runs on the UI thread (with_webview) against a live controller.
        if let Err(e) = unsafe { platform.controller().SetIsVisible(visible) } {
            log::warn!(
                "[webview-visibility] SetIsVisible({visible}) failed: {:?}",
                e.code()
            );
        }
    });
}

#[cfg(not(windows))]
pub fn set_webview_visible<R: Runtime>(_window: &WebviewWindow<R>, _visible: bool) {}
