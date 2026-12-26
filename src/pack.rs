use flate2::read::GzDecoder;
use serde::Deserialize;
use std::{collections::BTreeMap, fs::File, io::Read, path::Path};

type Id = u32;
pub type Group = BTreeMap<String, Vec<Observation>>;
#[derive(Debug, Deserialize, Clone)]
pub struct Observation(
    pub Vec<Id>,
    pub Vec<Id>,
    pub u32,
    pub Option<u32>,
    pub f64,
    pub String,
);

#[derive(Deserialize)]
pub struct Hero {
    pub name: String,
    pub title: String,
    pub search: String,
    pub games: u32,
    pub rate: f64,
    pub roles: Vec<String>,
    pub damage: String,
    pub cc: bool,
    pub heal: bool,
    pub shield: bool,
    pub dive: bool,
    pub magic: f64,
    pub start: usize,
    pub size: usize,
}
#[derive(Deserialize)]
pub struct Card {
    pub name: String,
    pub desc: String,
    pub rarity: String,
    pub search: String,
}
#[derive(Deserialize)]
pub struct Item {
    pub name: String,
    pub price: u32,
    pub parts: Vec<Id>,
}
#[derive(Deserialize)]
pub struct Book {
    pub version: u8,
    pub patch: String,
    pub date: String,
    pub heroes: BTreeMap<Id, Hero>,
    pub cards: BTreeMap<Id, Card>,
    pub items: BTreeMap<Id, Item>,
    pub sources: BTreeMap<String, String>,
    pub counts: BTreeMap<String, u32>,
}
pub struct Pack {
    pub book: Book,
    blob: Vec<u8>,
    base: usize,
}

impl Pack {
    pub fn load(path: &Path) -> Result<Self, String> {
        let mut blob = Vec::new();
        File::open(path)
            .and_then(|f| f.take((32 << 20) + 1).read_to_end(&mut blob))
            .map_err(|e| e.to_string())?;
        Self::decode(blob)
    }
    pub fn decode(blob: Vec<u8>) -> Result<Self, String> {
        if blob.len() < 12 || blob.len() > 32 << 20 || &blob[..8] != b"RDRAFT01" {
            return Err("数据包文件头无效".into());
        }
        let base = 12 + u32::from_le_bytes(blob[8..12].try_into().unwrap()) as usize;
        if base > blob.len() || base > 12 + (2 << 20) {
            return Err("数据包目录过长".into());
        }
        let book: Book = serde_json::from_slice(&blob[12..base]).map_err(|e| e.to_string())?;
        if book.version != 1
            || book.heroes.is_empty()
            || book.heroes.len() > 1024
            || book.heroes.contains_key(&0)
            || book.cards.contains_key(&0)
            || book.items.contains_key(&0)
            || book.cards.len() > 4000
            || book.items.len() > 8000
            || book.patch.len() > 24
        {
            return Err("数据目录或版本无效".into());
        }
        for h in book.heroes.values() {
            if h.size == 0
                || h.size > 2 << 20
                || h.start
                    .checked_add(h.size)
                    .is_none_or(|n| n > blob.len() - base)
                || !(0.0..=1.0).contains(&h.rate)
                || !(0.0..=1.0).contains(&h.magic)
            {
                return Err("英雄分块无效".into());
            }
        }
        Ok(Self { book, blob, base })
    }
    pub fn rows(&self, id: Id) -> Result<Group, String> {
        let h = self.book.heroes.get(&id).ok_or("未收录英雄")?;
        let pos = self.base + h.start;
        let compressed = &self.blob[pos..pos + h.size];
        let mut bytes = Vec::new();
        GzDecoder::new(compressed)
            .take((4 << 20) + 1)
            .read_to_end(&mut bytes)
            .map_err(|e| e.to_string())?;
        if bytes.len() > 4 << 20 {
            return Err("英雄分块解压超限".into());
        }
        let groups: Group = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
        for (kind, rows) in &groups {
            for Observation(cards, items, n, w, r, src) in rows {
                let valid_shape = match kind.as_str() {
                    "one" => (1, 0),
                    "two" => (2, 0),
                    "three" => (3, 0),
                    "item" => (0, 1),
                    "a1" | "ta1" => (1, 1),
                    "single2" => (1, 2),
                    "a2" | "ta2" => (2, 2),
                    "a3" | "ta3" => (2, 3),
                    "gear" | "tgear" | "core" | "op" | "start"
                        if !items.is_empty() && items.len() <= 8 =>
                    {
                        (0, items.len())
                    }
                    _ => return Err(format!("未知组合类型 {kind}")),
                };
                if valid_shape != (cards.len(), items.len())
                    || *n < 100
                    || !(0.0..=1.0).contains(r)
                    || w.is_some_and(|wins| {
                        wins > *n || (wins as f64 / *n as f64 - r).abs() > 0.0001
                    })
                    || !self.book.sources.contains_key(src)
                    || cards
                        .iter()
                        .enumerate()
                        .any(|(i, c)| cards[..i].contains(c) || !self.book.cards.contains_key(c))
                    || items.iter().any(|c| !self.book.items.contains_key(c))
                    || (kind == "three" && (*n < 151 || w.is_none()))
                {
                    return Err(format!("统计记录无效 {kind} / {id}"));
                }
            }
        }
        Ok(groups)
    }
}

pub fn group<'a>(g: &'a Group, key: &str) -> &'a [Observation] {
    g.get(key).map_or(&[], Vec::as_slice)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_truncated() {
        assert!(Pack::decode(vec![]).is_err());
        assert!(Pack::decode(b"RDRAFT01\x64\0\0\0{}".to_vec()).is_err());
    }
    #[test]
    fn generated_fixture() {
        let Ok(path) = std::env::var("TEST_PACK") else {
            return;
        };
        let p = Pack::load(Path::new(&path)).unwrap();
        for id in p.book.heroes.keys() {
            p.rows(*id).unwrap();
        }
        let mut bad = p;
        let hero = &bad.book.heroes[&1];
        bad.blob[bad.base + hero.start] ^= 1;
        assert!(bad.rows(1).is_err());
    }
}
