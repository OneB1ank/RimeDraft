#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]
mod state;
use rimedraft::{
    engine::{builds, recommend},
    pack::Pack,
};
use slint::{ComponentHandle, Model};
use state::State;
use std::{
    cell::RefCell,
    env, fs,
    path::{Path, PathBuf},
    rc::Rc,
    time::{Duration, Instant},
};

slint::include_modules!();

fn audit(pack: &Pack, dir: &Path) -> Result<(), String> {
    let mut decode = Vec::new();
    let mut scores = Vec::new();
    let mut gears = Vec::new();
    let mut totals = std::collections::BTreeMap::<String, u32>::new();
    for hero in pack.book.heroes.keys() {
        let start = Instant::now();
        let data = pack.rows(*hero)?;
        decode.push(start.elapsed().as_micros());
        for (k, v) in &data {
            *totals.entry(k.clone()).or_default() += v.len() as u32
        }
        let combo = data
            .get("three")
            .and_then(|rows| rows.first())
            .or_else(|| data.get("two").and_then(|rows| rows.first()));
        let cards = combo.map_or(&[][..], |r| &r.0[..2]);
        for _ in 0..4 {
            let now = Instant::now();
            std::hint::black_box(recommend(&pack.book, &data, cards, &[], 100, 0));
            scores.push(now.elapsed().as_micros());
            let now = Instant::now();
            std::hint::black_box(builds(&pack.book, &data, cards, &[], 0, 100, Some(1600)));
            gears.push(now.elapsed().as_micros());
        }
    }
    if totals != pack.book.counts {
        return Err("审核未通过，目录计数与内容不一致".into());
    }
    let times = |mut a: Vec<u128>| {
        a.sort();
        serde_json::json!({"samples":a.len(),"p50_us":a[a.len()/2],"p95_us":a[a.len()*95/100],"max_us":a.last()})
    };
    let stats = serde_json::json!({"heroes":pack.book.heroes.len(),"patch":pack.book.patch,
        "totals":totals,"unpack":times(decode),"recommend":times(scores),"builds":times(gears)});
    fs::write(dir.join("audit.json"), stats.to_string()).map_err(|e| e.to_string())
}

fn exercise(view: &AppWindow) {
    view.invoke_action("tab".into(), 0);
    view.invoke_action("open".into(), 0);
    view.invoke_search(view.get_hero());
    assert!(view.get_matches().row_count() > 0);
    view.invoke_action("match".into(), 0);
    view.invoke_action("option".into(), 0);
    view.invoke_action("tab".into(), 1);
    view.invoke_action("option".into(), 0);
    view.invoke_search("3200".into());
    view.invoke_action("match".into(), 0);
    assert_eq!(view.get_option().as_str(), "3200 金");
    view.invoke_action("tab".into(), 2);
    view.invoke_action("open".into(), 3);
    view.invoke_action("match".into(), 0);
    view.invoke_action("tab".into(), 3);
    assert_eq!(view.get_rows().row_count(), 4);
    view.invoke_action("page".into(), 1);
    assert_eq!(view.get_page(), 1);
    view.invoke_action("tab".into(), 0);
    for _ in 0..3 {
        view.invoke_action("option".into(), 0);
    }
    assert_eq!(view.get_option().as_str(), "≥ 100 场");
}
fn snapshot(view: &AppWindow, dir: &Path, name: &str) {
    let buf = view
        .window()
        .take_snapshot()
        .expect("Slint window snapshot");
    let file = dir.join(format!("{name}-{}x{}.rgba", buf.width(), buf.height()));
    fs::write(file, buf.as_bytes()).expect("write snapshot");
}
fn run() -> Result<(), Box<dyn std::error::Error>> {
    let root = env::current_exe()?.parent().unwrap().to_path_buf();
    let mut input = None;
    let mut example = false;
    let mut sample = false;
    let mut check = None;
    let mut capture = None;
    let mut args = env::args_os().skip(1);
    while let Some(opt) = args.next() {
        match opt.to_str() {
            Some("--example") => example = true,
            Some("--sample") => sample = true,
            Some("--audit") => check = Some(PathBuf::from(args.next().ok_or("--audit DIR")?)),
            Some("--verify-ui") => {
                capture = Some(PathBuf::from(args.next().ok_or("--verify-ui DIR")?))
            }
            _ if input.is_none() => input = Some(PathBuf::from(opt)),
            _ => return Err("只能打开一个数据包".into()),
        }
    }
    let path = input.unwrap_or_else(|| {
        let full = root.join("mayhem.rime");
        if full.is_file() {
            full
        } else {
            root.join("demo.rime")
        }
    });
    let pack = Pack::load(&path)?;
    if let Some(dir) = check {
        audit(&pack, &dir)?;
        return Ok(());
    }
    let mut state = State::new(pack)?;
    if example || capture.is_some() || state.pack.book.patch == "DEMO" {
        state.example()
    }
    let ui = AppWindow::new()?;
    state.refresh(&ui);
    let shared = Rc::new(RefCell::new(state));
    let weak = ui.as_weak();
    let app = shared.clone();
    ui.on_action(move |cmd, arg| {
        if let Some(w) = weak.upgrade() {
            app.borrow_mut().action(&w, cmd.as_str(), arg)
        }
    });
    let weak = ui.as_weak();
    ui.on_search(move |s| {
        if let Some(w) = weak.upgrade() {
            shared.borrow_mut().search(&w, s.as_str(), 0)
        }
    });
    if sample {
        let weak = ui.as_weak();
        slint::Timer::single_shot(Duration::from_millis(300), move || {
            let _ = weak.unwrap();
            println!("RIME-READY");
            slint::Timer::single_shot(Duration::from_secs(22), || {
                slint::quit_event_loop().unwrap()
            });
        });
    }
    if let Some(dir) = capture {
        let weak = ui.as_weak();
        slint::Timer::single_shot(Duration::from_millis(650), move || {
            let view = weak.unwrap();
            snapshot(&view, &dir, "overview");
            exercise(&view);
            view.invoke_action("compact".into(), 1);
            let weak = view.as_weak();
            slint::Timer::single_shot(Duration::from_millis(600), move || {
                let view = weak.unwrap();
                snapshot(&view, &dir, "compact");
                view.invoke_action("compact".into(), 0);
                let weak = view.as_weak();
                slint::Timer::single_shot(Duration::from_millis(600), move || {
                    let view = weak.unwrap();
                    view.invoke_action("tab".into(), 1);
                    snapshot(&view, &dir, "items");
                    view.invoke_action("open".into(), 0);
                    snapshot(&view, &dir, "picker");
                    slint::quit_event_loop().unwrap();
                });
            });
        });
    }
    ui.run()?;
    Ok(())
}
fn main() {
    if let Err(err) = run() {
        eprintln!("{err}");
        if env::args_os().len() <= 2
            && let Ok(view) = AppWindow::new()
        {
            view.set_hero("霜策".into());
            view.set_hero_info("未加载本地数据".into());
            view.set_subtitle("RimeDraft".into());
            view.set_edition("数据不可用".into());
            view.set_chosen(Default::default());
            view.set_extras(Default::default());
            view.set_heading("无法打开数据包".into());
            view.set_context(err.to_string().into());
            view.set_primary("请检查程序所在目录".into());
            view.set_value("".into());
            view.set_summary("请放入有效的 mayhem.rime 或恢复 demo.rime。".into());
            view.set_badge("数据加载失败".into());
            view.set_note("".into());
            view.set_more("".into());
            let _ = view.run();
        }
        std::process::exit(1)
    }
}
