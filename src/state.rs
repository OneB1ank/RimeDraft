use crate::{AppWindow, Match, StatRow};
use rimedraft::{
    engine::{Line, builds, count, pct, recommend, tactics},
    pack::{Group, Pack},
};
use slint::{ComponentHandle, LogicalSize, ModelRc, SharedString, VecModel};
use std::rc::Rc;

fn model<T: Clone + 'static>(v: Vec<T>) -> ModelRc<T> {
    Rc::new(VecModel::from(v)).into()
}
fn str_list<'a>(v: impl IntoIterator<Item = &'a str>) -> ModelRc<SharedString> {
    model(v.into_iter().map(SharedString::from).collect())
}

pub struct State {
    pub pack: Pack,
    pub hero: u32,
    pub data: Group,
    pub picks: [u32; 2],
    pub offers: [u32; 3],
    inventory: [u32; 3],
    allies: [u32; 2],
    enemies: [u32; 3],
    gold: Option<u32>,
    pub tab: usize,
    filter: usize,
    min: u32,
    page: usize,
    selected: usize,
    slot: usize,
    query: String,
    choices: Vec<u32>,
    offset: usize,
    lines: Vec<Line>,
    size: LogicalSize,
    info: String,
}
fn ids(slots: &[u32]) -> Vec<u32> {
    slots.iter().copied().filter(|i| *i != 0).collect()
}
fn labels(slots: &[u32], name: impl Fn(&u32) -> String) -> ModelRc<SharedString> {
    model(
        slots
            .iter()
            .map(|id| {
                if *id == 0 {
                    SharedString::default()
                } else {
                    name(id).into()
                }
            })
            .collect(),
    )
}
impl State {
    pub fn new(pack: Pack) -> Result<Self, String> {
        let hero = if pack.book.heroes.contains_key(&22) {
            22
        } else {
            *pack.book.heroes.keys().next().unwrap()
        };
        let data = pack.rows(hero)?;
        Ok(Self {
            hero,
            data,
            pack,
            picks: [0; 2],
            offers: [0; 3],
            inventory: [0; 3],
            allies: [0; 2],
            enemies: [0; 3],
            gold: None,
            tab: 0,
            filter: 0,
            min: 100,
            page: 0,
            selected: 0,
            slot: 0,
            query: String::new(),
            choices: vec![],
            offset: 0,
            lines: vec![],
            size: LogicalSize::new(1100., 742.),
            info: String::new(),
        })
    }
    pub fn example(&mut self) {
        if self.hero == 22
            && [1373, 1068]
                .iter()
                .all(|id| self.pack.book.cards.contains_key(id))
        {
            self.picks = [1373, 1068]
        }
        if self.pack.book.patch == "DEMO" {
            self.picks = [1, 2]
        }
    }
    pub fn refresh(&mut self, w: &AppWindow) {
        let b = &self.pack.book;
        let hero = &b.heroes[&self.hero];
        w.set_hero(hero.name.as_str().into());
        w.set_subtitle(
            format!(
                "{}   ·   {}",
                hero.title,
                hero.search.split_whitespace().next().unwrap_or("")
            )
            .into(),
        );
        let demo = b.patch == "DEMO";
        w.set_hero_info(if demo {
            "虚构示例  /  不用于实战".into()
        } else {
            format!("国服  {}    /    {} 场", pct(hero.rate), count(hero.games)).into()
        });
        w.set_edition(if demo {
            "DEMO  ·  模拟数据".into()
        } else {
            format!("{}   /   {} 位英雄   ·   离线", b.patch, b.heroes.len()).into()
        });
        let picks = ids(&self.picks);
        let offers = ids(&self.offers);
        let allies = ids(&self.allies);
        let enemies = ids(&self.enemies);
        let inventory = ids(&self.inventory);
        w.set_tab(self.tab as i32);
        w.set_left_title(
            if self.tab == 2 {
                "己方队友"
            } else {
                "已选强化"
            }
            .into(),
        );
        w.set_extra_title(["本轮候选", "已购装备", "敌方英雄", "本轮候选"][self.tab].into());
        w.set_extra_tip(
            [
                "留空时浏览全部强化",
                "支持重复散件，按配方抵扣",
                "可填入最需要防范的三名对手",
                "切回强化页即可查看",
            ][self.tab]
                .into(),
        );
        let hn = |i: &u32| b.heroes[i].name.clone();
        let cn = |i: &u32| b.cards[i].name.clone();
        w.set_chosen(if self.tab == 2 {
            labels(&self.allies, hn)
        } else {
            labels(&self.picks, cn)
        });
        w.set_extras(match self.tab {
            1 => labels(&self.inventory, |i| b.items[i].name.clone()),
            2 => labels(&self.enemies, hn),
            _ => labels(&self.offers, cn),
        });
        let mut heading = ["下一张强化", "装备路线", "阵容对策", "数据来源"][self.tab];
        let mut context = match self.tab {
            0 => match picks.len() {
                0 => "先看英雄单卡，添加已选强化后可查联动".to_owned(),
                1 => "当前英雄的双卡记录，缺失时参考单卡".to_owned(),
                _ => "三卡与两组双卡分开标注，按样本量校正排序".to_owned(),
            },
            1 => {
                if self.filter >= 2 {
                    "英雄整体记录，忽略已选强化".into()
                } else {
                    format!(
                        "匹配 {} 张已选强化，优先显示可合成和已有成装的组合",
                        picks.len()
                    )
                }
            }
            2 => format!(
                "当前输入己方 {} 人、敌方 {} 人，仅分析已填写英雄",
                allies.len() + 1,
                enemies.len()
            ),
            _ => format!(
                "数据版本 {}   /   国服快照 {}   /   {} 种强化",
                b.patch,
                b.date,
                b.cards.len()
            ),
        };
        if self.tab == 0 && !offers.is_empty() {
            heading = "本轮选哪张";
            context = "仅对比已填候选，点击各行查看独立证据".into();
        }
        if demo {
            context = "演示模式 · 所有名称与统计均为虚构，请导入本地数据".into()
        }
        if !self.info.is_empty() {
            context = self.info.clone()
        }
        w.set_heading(heading.into());
        w.set_context(context.into());
        let options: &[&str] = match self.tab {
            0 => &["综合", "三卡", "双卡分列", "单卡"],
            1 => &["强化关联", "前 10%", "核心路线", "出门装", "单件"],
            2 => &["针对建议"],
            _ => &["样本覆盖"],
        };
        w.set_filters(str_list(options.iter().copied()));
        w.set_filter(self.filter as i32);
        w.set_option(
            match self.tab {
                0 => format!("≥ {} 场", self.min),
                1 => self.gold.map_or("填写金币".into(), |n| format!("{n} 金")),
                2 => "重置阵容".into(),
                _ => "查看说明".into(),
            }
            .into(),
        );
        w.set_foot(
            if demo {
                "DEMO  ·  虚构资料仅用于交互体验"
            } else {
                [
                    "金色场次低于 500。观察胜率不等于选取收益。",
                    "箭头表示来源顺序，加号表示共同出现。价格只作参考。",
                    "机制建议参考英雄画像，胜率仅对应本英雄的单件装备。",
                    "不同来源可能重叠，未将场次相加。",
                ][self.tab]
            }
            .into(),
        );
        self.lines = match self.tab {
            0 => recommend(b, &self.data, &picks, &offers, self.min, self.filter),
            1 => builds(
                b,
                &self.data,
                &picks,
                &inventory,
                self.filter,
                100,
                self.gold,
            ),
            2 => tactics(b, &self.data, self.hero, &allies, &enemies),
            _ => [
                (
                    "three",
                    "三张强化",
                    "ARAMGG 全球",
                    "前四个选择位中共同出现，每英雄最多五组",
                ),
                (
                    "two",
                    "两张强化",
                    "ARAMKit / ResG",
                    "去重后取单一来源，样本不跨源相加",
                ),
                ("one", "单张强化", "AramHex 国服", "剔除禁用和低样本项"),
                ("a1", "单卡 ＋ 单件", "ResG", "同英雄、同强化和指定装备"),
                ("single2", "单卡 ＋ 两件", "ResG", "无序装备组合"),
                ("a2", "双卡 ＋ 两件", "ResG", "无序装备组合"),
                ("a3", "双卡 ＋ 三件", "ResG", "反向记录去重"),
                ("gear", "装备组合", "ResG", "仅按英雄统计"),
                ("ta1", "高分单卡 ＋ 单件", "ResG", "前 10% 分段"),
                (
                    "ta2",
                    "高分双卡 ＋ 两件",
                    "ResG",
                    "前 10% 分段，保留出装顺序",
                ),
                (
                    "ta3",
                    "高分双卡 ＋ 三件",
                    "ResG",
                    "前 10% 分段，保留出装顺序",
                ),
                ("tgear", "高分装备路线", "ResG", "前 10% 分段"),
                ("item", "单件装备", "AramHex 国服", "单件出现时的英雄胜率"),
                ("core", "核心装备", "AramHex 国服", "核心成装组合"),
                ("op", "全球三件套", "OP.GG", "按来源顺序保留"),
                ("start", "全球出门装", "OP.GG", "保留重复物品"),
            ]
            .iter()
            .map(|(k, n, s, d)| {
                let num = b.counts.get(*k).copied().unwrap_or(0);
                let src = if demo { "模拟数据" } else { *s };
                Line {
                    name: (*n).into(),
                    hint: src.into(),
                    count: count(num),
                    tag: "记录".into(),
                    why: (*d).into(),
                    note: src.into(),
                    ..Default::default()
                }
            })
            .collect(),
        };
        self.page = 0;
        self.selected = 0;
        self.render(w);
    }

    fn render(&self, w: &AppWindow) {
        w.set_page(self.page as i32);
        w.set_pages(self.lines.len().div_ceil(4).max(1) as i32);
        w.set_selected(self.selected as i32);
        let start = self.page * 4;
        let part = &self.lines[start..(start + 4).min(self.lines.len())];
        w.set_rows(model(
            part.iter()
                .map(|r| StatRow {
                    name: r.name.as_str().into(),
                    note: r.hint.as_str().into(),
                    tag: r.tag.as_str().into(),
                    count: r.count.as_str().into(),
                    value: r.rate.as_str().into(),
                    small: r.small,
                    ..Default::default()
                })
                .collect(),
        ));
        if let Some(r) = part.get(self.selected) {
            w.set_primary(r.name.as_str().into());
            w.set_summary(r.why.as_str().into());
            w.set_note(r.note.as_str().into());
            w.set_badge(
                format!(
                    "{}  /  {}",
                    if self.tab == 0 && r.evidence == 0 {
                        "缺少样本"
                    } else if self.tab == 0 && start + self.selected == 0 {
                        "优先参考"
                    } else {
                        "当前查看"
                    },
                    r.tag
                )
                .into(),
            );
            w.set_value(
                if self.tab == 3 {
                    r.count.as_str()
                } else {
                    r.rate.as_str()
                }
                .into(),
            );
            let verb = match self.tab {
                0 if self.picks.contains(&0) => "设为已选",
                0 if self.offers.contains(&r.id) => "移除候选",
                0 if self.offers.contains(&0) => "加入候选",
                1 if r.id != 0 && self.inventory.contains(&0) => "标为已购",
                _ => "",
            };
            w.set_more(verb.into());
        } else {
            let hint = match self.tab {
                0 if self.filter == 1 && ids(&self.picks).len() < 2 => "先在左边选两张不同的强化。",
                0 if self.filter == 2 && ids(&self.picks).is_empty() => {
                    "先选一张强化，即可查看双卡。"
                }
                0 => "可查看双卡分列，或降低最低场次。",
                1 => "尝试核心路线、单件或其他强化。",
                2 => "选择敌方英雄，查看克制装备和具体原因。",
                _ => "当前条件没有记录。",
            };
            w.set_primary("暂无符合条件的记录".into());
            w.set_summary(hint.into());
            w.set_badge("等待补充信息".into());
            w.set_empty(hint.into());
            w.set_more("".into());
            w.set_value("".into());
            w.set_note("未收录不代表组合弱。".into());
        }
    }

    fn hero_picker(&self) -> bool {
        self.slot == 0 || self.tab == 2
    }
    fn item_picker(&self) -> bool {
        self.slot >= 3 && self.tab == 1
    }
    pub fn search(&mut self, w: &AppWindow, input: &str, offset: usize) {
        self.query = input.trim().to_lowercase();
        let b = &self.pack.book;
        let q = &self.query;
        let mut hits = Vec::new();
        let mut push = |i: u32, name: String, other: String, hint: String| {
            let lower = name.to_lowercase();
            if q.is_empty()
                || lower.contains(q)
                || other.to_lowercase().contains(q)
                || i.to_string() == *q
            {
                hits.push((
                    if lower == *q || i.to_string() == *q {
                        0
                    } else if lower.starts_with(q) {
                        1
                    } else {
                        2
                    },
                    i,
                    name,
                    hint,
                ));
            }
        };
        if self.slot == 6 {
            if q.is_empty() {
                hits.push((0, 0, "清除金币条件".into(), "仅参考合成价格".into()))
            } else if let Ok(n) = q.parse::<u32>()
                && n <= 99999
            {
                hits.push((0, n + 1, format!("使用 {n} 金"), "回车确认".into()));
            }
        } else if self.hero_picker() {
            for (i, h) in &b.heroes {
                if self.slot > 0
                    && (self.hero == *i || self.allies.contains(i) || self.enemies.contains(i))
                {
                    continue;
                }
                push(
                    *i,
                    h.name.clone(),
                    format!("{} {}", h.title, h.search),
                    format!("{}  ·  {}", h.title, h.damage),
                );
            }
        } else if self.item_picker() {
            for (i, a) in &b.items {
                if a.price > 0 {
                    push(*i, a.name.clone(), String::new(), format!("{} 金", a.price))
                }
            }
        } else {
            for (i, c) in &b.cards {
                if self.picks.contains(i) || (self.slot >= 3 && self.offers.contains(i)) {
                    continue;
                }
                let desc = match c.rarity.as_str() {
                    "gold" => "金色",
                    "silver" => "银色",
                    "prismatic" => "棱彩",
                    _ => "强化",
                };
                push(
                    *i,
                    c.name.clone(),
                    c.search.clone(),
                    format!("{desc}  ·  {}", c.desc),
                );
            }
        }
        hits.sort_by(|l, r| l.0.cmp(&r.0).then(l.2.cmp(&r.2)));
        self.offset = offset.min(hits.len().saturating_sub(1) / 8);
        w.set_match_count(
            format!(
                "共 {} 项   ·   {} / {}",
                hits.len(),
                self.offset + 1,
                hits.len().div_ceil(8).max(1)
            )
            .into(),
        );
        self.choices.clear();
        w.set_matches(model(
            hits.into_iter()
                .skip(self.offset * 8)
                .take(8)
                .map(|(_, i, a, d)| {
                    self.choices.push(i);
                    Match {
                        name: a.into(),
                        detail: d.into(),
                    }
                })
                .collect(),
        ))
    }
    fn set_slot(&mut self, slot: usize, id: u32) -> Result<(), String> {
        if slot == 0 {
            if id != self.hero {
                let data = self.pack.rows(id)?;
                self.hero = id;
                self.data = data;
                self.picks = [0; 2];
                self.offers = [0; 3];
                self.inventory = [0; 3];
                self.allies = [0; 2];
                self.enemies = [0; 3];
                self.filter = 0;
                self.gold = None;
            }
        } else if slot == 6 {
            self.gold = id.checked_sub(1)
        } else if slot < 3 {
            if self.tab == 2 {
                self.allies[slot - 1] = id
            } else {
                self.picks[slot - 1] = id;
                for offer in &mut self.offers {
                    if *offer == id {
                        *offer = 0
                    }
                }
                if self.tab == 0 {
                    self.filter = 0
                }
            }
        } else {
            match self.tab {
                1 => self.inventory[slot - 3] = id,
                2 => self.enemies[slot - 3] = id,
                _ => self.offers[slot - 3] = id,
            }
        }
        Ok(())
    }
    pub fn action(&mut self, w: &AppWindow, cmd: &str, arg: i32) {
        let i = arg.max(0) as usize;
        self.info.clear();
        match cmd {
            "tab" if i < 4 => {
                self.tab = i;
                self.filter = 0;
            }
            "filter" => self.filter = i,
            "clear" if self.tab == 2 => {
                self.allies = [0; 2];
                self.enemies = [0; 3]
            }
            "clear" => {
                self.picks = [0; 2];
                self.offers = [0; 3];
                self.filter = 0;
                if self.tab == 1 {
                    self.inventory = [0; 3];
                    self.gold = None
                }
            }
            "open" | "option" if cmd == "open" || self.tab == 1 => {
                self.slot = if cmd == "option" { 6 } else { i };
                w.set_picker(
                    if self.slot == 6 {
                        "当前金币  /  输入 0 至 99999"
                    } else if self.hero_picker() {
                        "选择英雄"
                    } else if self.item_picker() {
                        "选择成装或散件"
                    } else {
                        "选择强化"
                    }
                    .into(),
                );
                self.search(w, "", 0);
                return;
            }
            "option" => match self.tab {
                0 => {
                    self.min = match self.min {
                        100 => 300,
                        300 => 500,
                        500 => 1000,
                        _ => 100,
                    }
                }
                2 => {
                    self.allies = [0; 2];
                    self.enemies = [0; 3]
                }
                _ => self.info = "游戏内的选取顺序、装备购买时点均会影响观察胜率。".into(),
            },
            "close" => {
                w.set_picker("".into());
                return;
            }
            "browse" => {
                self.search(
                    w,
                    &self.query.clone(),
                    self.offset.saturating_add_signed(arg as isize),
                );
                return;
            }
            "match" => {
                let Some(&id) = self.choices.get(i) else {
                    return;
                };
                if let Err(message) = self.set_slot(self.slot, id) {
                    self.info = message
                }
                w.set_picker("".into());
            }
            "remove" if (1..=5).contains(&i) => {
                let _ = self.set_slot(i, 0);
            }
            "pick" if self.page * 4 + i < self.lines.len() => {
                self.selected = i;
                self.render(w);
                return;
            }
            "page" => {
                self.page = self
                    .page
                    .saturating_add_signed(arg as isize)
                    .min(self.lines.len().saturating_sub(1) / 4);
                self.selected = 0;
                self.render(w);
                return;
            }
            "more" => {
                let Some(line) = self.lines.get(self.page * 4 + self.selected) else {
                    return;
                };
                let id = line.id;
                let slot = if self.tab == 1 {
                    self.inventory.iter().position(|x| *x == 0).map(|p| p + 3)
                } else if let Some(p) = self.picks.iter().position(|x| *x == 0) {
                    Some(p + 1)
                } else {
                    self.offers
                        .iter()
                        .position(|x| *x == id)
                        .or_else(|| self.offers.iter().position(|x| *x == 0))
                        .map(|p| p + 3)
                };
                if let Some(p) = slot {
                    let _ = self.set_slot(
                        p,
                        if self.tab == 0 && p >= 3 && self.offers.contains(&id) {
                            0
                        } else {
                            id
                        },
                    );
                }
            }
            "compact" => {
                if i == 1 {
                    self.size = w.window().size().to_logical(w.window().scale_factor())
                }
                w.set_compact(i == 1);
                let next = if i == 1 {
                    LogicalSize::new(494., 330.)
                } else {
                    self.size
                };
                let weak = w.as_weak();
                slint::Timer::single_shot(std::time::Duration::from_millis(25), move || {
                    if let Some(view) = weak.upgrade() {
                        view.window().set_size(next)
                    }
                });
                return;
            }
            _ => return,
        }
        self.refresh(w)
    }
}
