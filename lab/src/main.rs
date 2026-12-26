//! Windows-only React replay. No live client, downloader, OCR or file access from JS.
use std::{env, fs::OpenOptions, io::Write, thread, time::Duration};
use tao::{
    dpi::LogicalSize,
    event::Event,
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget},
    window::{Window, WindowBuilder},
};
use wry::{WebView, WebViewBuilder, WebViewBuilderExtWindows};

fn view(
    target: &EventLoopWindowTarget<String>,
    proxy: EventLoopProxy<String>,
    page: &str,
) -> (WebView, Window) {
    let hud = page.contains("#mini");
    let (w, h) = (1000, 700);
    let window = WindowBuilder::new()
        .with_inner_size(LogicalSize::new(w, h))
        .with_decorations(false)
        .with_transparent(hud)
        .with_always_on_top(hud)
        .build(target)
        .unwrap();
    let origin = env::var("LAB_ORIGIN").unwrap();
    let url = format!("{origin}{page}");
    let webview = WebViewBuilder::new()
        .with_transparent(hud)
        .with_additional_browser_args(
            r#"--js-flags="--max-old-space-size=384 --optimize-for-size --max-semi-space-size=4" --disable-features=SpareRendererForSitePerProcess,BackForwardCache,CalculateNativeWinOcclusion --renderer-process-limit=2"#,
        )
        .with_url(&url)
        .with_navigation_handler(move |url| url.starts_with(&origin))
        .with_ipc_handler(move |req| {
            proxy.send_event(req.into_body()).unwrap();
        })
        .build(&window)
        .unwrap();
    (webview, window)
}

fn main() {
    let events = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = events.create_proxy();
    let mut trace = OpenOptions::new()
        .append(true)
        .create_new(true)
        .open(env::var("LAB_TRACE").unwrap())
        .unwrap();
    let mut guide = Some(view(&events, proxy.clone(), "guide.html"));
    let mut hud = None;
    events.run(move |event, target, flow| {
        *flow = ControlFlow::Wait;
        if let Event::UserEvent(msg) = event {
            writeln!(trace, "{msg}").unwrap();
            match msg.as_str() {
                "open" => hud = Some(view(target, proxy.clone(), "hud.html#mini")),
                "hud" => drop(guide.take()),
                "background" => {
                    drop(hud.take());
                    let timer = proxy.clone();
                    thread::spawn(move || {
                        thread::sleep(Duration::from_secs(12));
                        timer.send_event("restore".into()).unwrap();
                    });
                }
                "restore" => guide = Some(view(target, proxy.clone(), "guide.html?restore")),
                "done" => *flow = ControlFlow::Exit,
                _ if msg.starts_with("error") => panic!("{msg}"),
                _ => {}
            }
        }
    });
}
