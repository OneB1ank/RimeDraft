use crate::{
    conservative_rate,
    pack::{Book, Group, Observation, group},
};
use std::collections::BTreeMap;

#[derive(Default, Clone)]
pub struct Line {
    pub id: u32,
    pub name: String,
    pub hint: String,
    pub tag: String,
    pub rate: String,
    pub count: String,
    pub small: bool,
    pub why: String,
    pub note: String,
    pub score: f64,
    pub evidence: usize,
}

pub fn pct(p: f64) -> String {
    format!("{:.2}%", p * 100.)
}
pub fn count(n: u32) -> String {
    let s = n.to_string();
    let mut out = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i).is_multiple_of(3) {
            out.push(',')
        }
        out.push(c)
    }
    out
}
fn describe(r: &Observation) -> String {
    format!("{} · {} 场", pct(r.4), count(r.2))
}
fn source(book: &Book, r: &Observation) -> String {
    let wins = r.3.map_or(String::new(), |w| format!(" · {} 胜", count(w)));
    let warn = if r.2 < 500 { " · 小样本" } else { "" };
    format!("{} · {} 场{wins}{warn}", book.sources[&r.5], count(r.2))
}
fn lower(r: &Observation) -> f64 {
    conservative_rate(r.4, r.2)
}
fn best<'a>(slot: &mut Option<&'a Observation>, r: &'a Observation) {
    if slot.is_none_or(|v| r.2 > v.2) {
        *slot = Some(r)
    }
}

#[derive(Default)]
struct Evidence<'a> {
    solo: Option<&'a Observation>,
    pair: [Option<&'a Observation>; 2],
    trio: Option<&'a Observation>,
}
/// Rank conservatively. Partial pairs stay separate and never become a fictitious trio.
pub fn recommend(
    b: &Book,
    g: &Group,
    picked: &[u32],
    offers: &[u32],
    min: u32,
    mode: usize,
) -> Vec<Line> {
    let mut map = BTreeMap::<u32, Evidence>::new();
    let include = |id: &u32| !picked.contains(id) && (offers.is_empty() || offers.contains(id));
    for id in offers.iter().filter(|x| include(x)) {
        map.entry(*id).or_default();
    }
    if mode == 0 || mode == 3 {
        for r in group(g, "one")
            .iter()
            .filter(|r| r.2 >= min && include(&r.0[0]))
        {
            best(&mut map.entry(r.0[0]).or_default().solo, r)
        }
    }
    if mode == 0 || mode == 2 {
        for r in group(g, "two").iter().filter(|r| r.2 >= min) {
            for (i, card) in picked.iter().take(2).enumerate() {
                if r.0.contains(card)
                    && let Some(id) = r.0.iter().find(|id| include(id))
                {
                    best(&mut map.entry(*id).or_default().pair[i], r);
                }
            }
        }
    }
    if (mode == 0 || mode == 1) && picked.len() == 2 {
        for r in group(g, "three")
            .iter()
            .filter(|r| r.2 >= min && picked.iter().all(|id| r.0.contains(id)))
        {
            if let Some(id) = r.0.iter().find(|id| include(id)) {
                best(&mut map.entry(*id).or_default().trio, r);
            }
        }
    }
    let mut out = Vec::new();
    for (id, ev) in map {
        let Some(card) = b.cards.get(&id) else {
            continue;
        };
        let mut line = Line {
            id,
            name: card.name.clone(),
            ..Default::default()
        };
        let links: Vec<_> = ev.pair.into_iter().flatten().collect();
        let separate: Vec<_> = ev
            .pair
            .iter()
            .enumerate()
            .filter_map(|(i, p)| p.map(|v| format!("{} {}", b.cards[&picked[i]].name, describe(v))))
            .collect();
        let pair_key = links.iter().map(|p| lower(p)).reduce(f64::min);
        let solo = ev.solo.map(lower);
        let anchor = pair_key.or(solo).unwrap_or(0.5);
        line.score = if let Some(r) = ev.trio {
            let weight = r.2 as f64 / (r.2 as f64 + 500.);
            lower(r) * weight + anchor * (1. - weight)
        } else if let Some(key) = pair_key {
            if links.len() < picked.len() {
                0.65 * key + 0.35 * solo.unwrap_or(0.5)
            } else {
                key
            }
        } else {
            solo.unwrap_or(-1.)
        };
        let first = ev
            .trio
            .or_else(|| links.iter().copied().max_by_key(|r| r.2))
            .or(ev.solo);
        if let Some(row) = first {
            line.evidence = if ev.trio.is_some() {
                3
            } else if !links.is_empty() {
                2
            } else {
                1
            };
            line.tag = match line.evidence {
                3 => "三卡实测",
                2 if links.len() > 1 => "分开看双卡",
                2 => "双卡实测",
                _ => "单卡",
            }
            .into();
            line.small = row.2 < 500;
            line.rate = pct(row.4);
            line.count = count(row.2);
            line.note = source(b, row);
            line.hint = if line.evidence == 2 {
                separate.join("   /   ")
            } else {
                line.note.clone()
            };
            line.why = match line.evidence {
                3 => format!(
                    "{} ＋ {}",
                    picked
                        .iter()
                        .map(|i| b.cards[i].name.as_str())
                        .collect::<Vec<_>>()
                        .join(" ＋ "),
                    card.name
                ),
                2 => separate.join("   /   "),
                _ => card.desc.clone(),
            };
            if line.evidence == 2 && links.len() == 2 {
                line.rate = "分列".into();
                line.count = "—".into();
                line.small = links.iter().any(|p| p.2 < 500);
                line.note = format!(
                    "{}   /   {} · 不推算三卡胜率",
                    b.sources[&links[0].5], b.sources[&links[1].5]
                );
            } else if line.evidence == 2 && picked.len() == 2 {
                line.note.push_str(" · 仅覆盖一张已选强化");
            } else if line.evidence == 1 && !picked.is_empty() {
                line.hint = "仅显示单卡表现".into();
            }
        } else {
            line.tag = "未收录".into();
            line.hint = "当前筛选没有记录，无法判断强弱".into();
            line.why = card.desc.clone();
            line.note = line.hint.clone();
            line.count = "—".into();
            line.rate = "—".into();
        }
        out.push(line)
    }
    out.sort_by(|a, b| b.score.total_cmp(&a.score).then(a.id.cmp(&b.id)));
    out
}

fn remove_one(bag: &mut Vec<u32>, id: u32) -> bool {
    if let Some(pos) = bag.iter().position(|x| *x == id) {
        bag.remove(pos);
        true
    } else {
        false
    }
}
/// Consume a component at most once, even with repeated ingredients.
pub fn price(book: &Book, id: u32, bag: &mut Vec<u32>, depth: u8) -> Option<u32> {
    if remove_one(bag, id) {
        return Some(0);
    }
    let item = book.items.get(&id)?;
    if depth > 6 || item.price == 0 {
        return None;
    }
    let mut discount = 0u32;
    for part in &item.parts {
        let component = book.items.get(part)?;
        let due = price(book, *part, bag, depth + 1)?;
        discount = discount.saturating_add(component.price.saturating_sub(due));
    }
    item.price.checked_sub(discount)
}

pub fn builds(
    b: &Book,
    g: &Group,
    cards: &[u32],
    bag: &[u32],
    mode: usize,
    min: u32,
    gold: Option<u32>,
) -> Vec<Line> {
    let types: &[&str] = match mode {
        0 => match cards.len() {
            2 => &["a2", "a3"],
            1 => &["a1", "single2"],
            _ => &["gear"],
        },
        1 => match cards.len() {
            2 => &["ta2", "ta3"],
            1 => &["ta1"],
            _ => &["tgear"],
        },
        2 => &["core", "op"],
        3 => &["start"],
        _ => &["item"],
    };
    let mut out = Vec::new();
    for k in types {
        for r in group(g, k)
            .iter()
            .filter(|r| r.2 >= min && (mode >= 2 || cards.iter().all(|c| r.0.contains(c))))
        {
            let ordered = k.starts_with('t') || *k == "op";
            let joiner = if ordered { " → " } else { " ＋ " };
            let name =
                r.1.iter()
                    .map(|i| b.items[i].name.as_str())
                    .collect::<Vec<_>>()
                    .join(joiner);
            let mut owned = bag.to_vec();
            let mut targets = Vec::new();
            let mut held = 0;
            for id in &r.1 {
                if remove_one(&mut owned, *id) {
                    held += 1
                } else {
                    targets.push(*id)
                }
            }
            let mut costs = targets
                .iter()
                .filter_map(|id| price(b, *id, &mut owned.clone(), 0).map(|p| (*id, p)))
                .collect::<Vec<_>>();
            if !ordered {
                costs.sort_by_key(|x| x.1)
            }
            let mut id = 0;
            let mut affordable = false;
            let why = if targets.is_empty() {
                "这组装备已经齐全".to_owned()
            } else if let Some(&(next, due)) =
                costs.first().filter(|x| !ordered || x.0 == targets[0])
            {
                id = next;
                let cost = match gold {
                    Some(n) if n >= due => {
                        affordable = true;
                        format!("可合成 · 剩余 {} 金", n - due)
                    }
                    Some(n) => format!("还差 {} 金", due - n),
                    None => format!("合成还需 {} 金", due),
                };
                format!("{}  /  {cost}  ·  已有 {held} 件成装", b.items[&next].name)
            } else {
                "价格或合成配方缺失，暂不估价".into()
            };
            out.push(Line {
                id,
                name,
                tag: if ordered {
                    "来源顺序"
                } else {
                    "共同出现"
                }
                .into(),
                rate: pct(r.4),
                count: count(r.2),
                small: r.2 < 500,
                hint: why.clone(),
                why,
                note: source(b, r),
                score: if targets.is_empty() {
                    -1.
                } else {
                    held as f64 * 2.
                        + if affordable { 1. } else { 0. }
                        + r.2 as f64 / (r.2 as f64 + 1000.)
                },
                ..Default::default()
            })
        }
    }
    out.sort_by(|a, b| b.score.total_cmp(&a.score));
    out
}

pub fn tactics(b: &Book, g: &Group, me: u32, allies: &[u32], enemies: &[u32]) -> Vec<Line> {
    let hero = &b.heroes[&me];
    let ad = hero.magic < 0.5;
    let mut plans = Vec::new();
    let mut suggest = |name: &str, targets: Vec<String>, reason: &str, condition: &str| {
        if targets.is_empty() {
            return;
        }
        let names = targets.join("、");
        let Some(id) = b
            .items
            .iter()
            .find(|(_, i)| i.name == name)
            .map(|(id, _)| *id)
        else {
            return;
        };
        let row = group(g, "item").iter().find(|r| r.1[0] == id);
        plans.push(Line {
            id,
            name: name.to_owned(),
            tag: "机制建议".into(),
            hint: format!("针对 {names} · {reason}"),
            why: format!("{names} · {condition}"),
            note: row.map_or_else(
                || "缺少本英雄单件记录".into(),
                |r| format!("{} · 英雄单件，非对位统计", source(b, r)),
            ),
            count: row.map_or_else(|| "—".into(), |r| count(r.2)),
            rate: row.map_or_else(|| "—".into(), |r| pct(r.4)),
            ..Default::default()
        });
    };
    let targets = |matches: fn(&crate::pack::Hero) -> bool| {
        enemies
            .iter()
            .map(|id| &b.heroes[id])
            .filter(|h| matches(h))
            .map(|h| h.name.clone())
            .collect()
    };
    suggest(
        if ad {
            "凡性的提醒"
        } else {
            "莫雷洛秘典"
        },
        targets(|h| h.heal),
        "持续回复高",
        "缺少重伤覆盖时，考虑压低治疗",
    );
    suggest(
        "水银之靴",
        targets(|h| h.cc),
        "有硬控",
        "先核对控制类型，韧性不缩短击飞和压制",
    );
    if ad {
        suggest(
            "巨蛇之牙",
            targets(|h| h.shield),
            "护盾较多",
            "物理输出能持续触发时考虑破盾",
        )
    }
    suggest(
        if ad { "守护天使" } else { "中娅沙漏" },
        targets(|h| h.dive),
        "有突进威胁",
        "留保命手段应对切入，先确认商店可用性",
    );
    if enemies.len() >= 2 {
        let mean = enemies.iter().map(|id| b.heroes[id].magic).sum::<f64>() / enemies.len() as f64;
        if mean >= 0.60 {
            suggest(
                if ad {
                    "玛莫提乌斯之噬"
                } else {
                    "女妖面纱"
                },
                targets(|h| h.magic >= 0.5),
                "偏魔法伤害",
                "角色画像偏魔法伤害，观察实际出装再补魔抗",
            )
        }
        if mean <= 0.4 {
            suggest(
                "铁板靴",
                targets(|h| h.magic < 0.5),
                "偏物理伤害",
                "若主要压力来自普攻，考虑护甲和普攻减伤",
            )
        }
    }
    if !allies.is_empty() {
        let cc = allies
            .iter()
            .chain([&me])
            .filter(|id| b.heroes[id].cc)
            .count();
        plans.push(Line {
            name: format!("己方硬控位  {cc} / {}", allies.len() + 1),
            hint: "仅统计已填的己方英雄".into(),
            why: if cc == 0 {
                "当前缺少硬控，优先留减速和位移自保"
            } else {
                "留意队友的控制落点，避免技能重叠"
            }
            .into(),
            tag: "队伍画像".into(),
            note: "基于英雄标签，不推算阵容胜率".into(),
            ..Default::default()
        });
    }
    plans
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pack::Pack;
    use std::path::Path;
    #[test]
    fn partial_stats_stay_partial() {
        let Ok(path) = std::env::var("TEST_PACK") else {
            return;
        };
        let pack = Pack::load(Path::new(&path)).unwrap();
        let g = pack.rows(1).unwrap();
        let b = &pack.book;
        let picks = recommend(b, &g, &[1, 2], &[3, 4], 100, 0);
        assert_eq!(picks.len(), 2);
        assert_eq!(picks[0].id, 3);
        assert_eq!(picks[0].rate, "65.00%");
        assert_eq!(picks[1].rate, "分列");
        assert_eq!(recommend(b, &g, &[2, 1], &[], 500, 1)[0].id, 3);
        assert!(recommend(b, &g, &[2, 1], &[], 1000, 1).is_empty());
        assert!(recommend(b, &g, &[1, 2], &[1], 100, 0).is_empty());
        let lines = builds(b, &g, &[1, 2], &[1], 0, 100, Some(3000));
        assert_eq!(lines[0].id, 2);
        assert!(lines[0].why.contains("可合成"));
        let mut b = pack.book;
        b.items.get_mut(&3).unwrap().parts = vec![1, 1];
        b.items.get_mut(&3).unwrap().price = 5900;
        assert_eq!(price(&b, 3, &mut vec![1], 0), Some(3400));
    }
}
