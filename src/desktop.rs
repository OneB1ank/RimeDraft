//! Numeric hot paths shared with the original Plus desktop. The host owns all
//! buffers. No handles, pointers or player data survive a call.
use std::slice;

const MAX_ROWS: usize = 16_384;

#[unsafe(no_mangle)]
pub extern "C" fn rd_abi() -> u32 {
    2
}

/// Each row contains wins, games, provisional wins, provisional games,
/// optionally a calibrated probability (NaN if absent), then two output fields.
/// # Safety
/// `ptr` must address count * 7 aligned, writable, exclusively borrowed doubles.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rd_guides(ptr: *mut f64, count: u32, base: f64) -> i32 {
    if ptr.is_null() || count as usize > MAX_ROWS || !base.is_finite() {
        return -1;
    }
    let rows = unsafe { slice::from_raw_parts_mut(ptr, count as usize * 7) };
    for row in rows.chunks_exact_mut(7) {
        let smooth = |w: f64, n: f64, prior: f64| {
            if n <= 0. {
                prior
            } else {
                (w + prior * 300.) / (n + 300.)
            }
        };
        let prior = smooth(row[2], row[3], base);
        let rate = if row[4].is_nan() {
            smooth(row[0], row[1], prior)
        } else {
            row[4]
        };
        row[5] = rate;
        row[6] = rate - base;
    }
    0
}

#[derive(Clone, Copy, Debug)]
struct Hit {
    index: usize,
    calibrated: bool,
    reliability: f64,
    rate: f64,
    points: f64,
    order: f64,
}

impl Hit {
    fn from_row(index: usize, row: &[f64], triple: bool) -> Self {
        let (games, rate, prior, order) = (row[1], row[2], row[3], row[4]);
        let calibrated = prior.is_finite();
        let reliability = games / (games + if triple { 1500. } else { 700. });
        let delta = if calibrated { rate - prior } else { 0. };
        let points = (delta * 32.).clamp(-1.6, if triple { 1.6 } else { 2.4 }) * reliability;
        Self {
            index,
            calibrated,
            reliability,
            rate,
            points,
            order,
        }
    }

    // Preserve Plus's conservative tie break. A less reliable observation can
    // still appear in the expanded HUD, but is never counted a second time.
    fn beats(self, old: Self) -> bool {
        if self.calibrated != old.calibrated {
            return self.calibrated;
        }
        if self.reliability != old.reliability {
            return self.reliability > old.reliability;
        }
        if self.rate != old.rate {
            return self.rate < old.rate;
        }
        self.order < old.order
    }
}

/// Input rows contain card count, games, rate, strongest same-source single
/// (NaN if unavailable) and ordinal by card tuple. Output is two row indices,
/// adjustment, calibration flag and highlight flag. Missing observations use -1.
/// # Safety
/// `ptr` addresses count * 5 readable doubles and `out` addresses 5 distinct,
/// writable doubles. Both buffers are aligned and must be disjoint.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rd_joint(ptr: *const f64, count: u32, out: *mut f64) -> i32 {
    if ptr.is_null() || out.is_null() || count as usize > MAX_ROWS {
        return -1;
    }
    let rows = unsafe { slice::from_raw_parts(ptr, count as usize * 5) };
    let result = unsafe { slice::from_raw_parts_mut(out, 5) };
    result.copy_from_slice(&[-1., -1., 0., 0., 0.]);
    let mut best: [Option<Hit>; 2] = [None, None];
    for (index, row) in rows.chunks_exact(5).enumerate() {
        let triple = row[0] == 3.;
        if (!triple && row[0] != 2.)
            || !(1.0..=1e9).contains(&row[1])
            || !(0.0..=1.0).contains(&row[2])
        {
            return -2;
        }
        let current = Hit::from_row(index, row, triple);
        let slot = &mut best[usize::from(triple)];
        if slot.is_none_or(|old| current.beats(old)) {
            *slot = Some(current);
        }
    }
    let [pair, trio] = best;
    let prefer_trio = match (pair, trio) {
        (Some(p), Some(t)) => {
            if t.calibrated != p.calibrated {
                t.calibrated
            } else {
                t.reliability > p.reliability
            }
        }
        _ => pair.is_none(),
    };
    let (primary, secondary) = if prefer_trio {
        (trio, pair)
    } else {
        (pair, trio)
    };
    if let Some(top) = primary {
        let opposed = secondary.is_some_and(|h| rows[h.index * 5 + 1] >= 500. && h.points < 0.);
        let highlight = top.points >= 0.8 && rows[top.index * 5 + 1] >= 500. && !opposed;
        result.copy_from_slice(&[
            top.index as f64,
            secondary.map_or(-1., |h| h.index as f64),
            top.points,
            f64::from(top.calibrated),
            f64::from(highlight),
        ]);
    }
    0
}

#[cfg(test)]
mod tests {
    use super::*;
    fn select(rows: &[f64]) -> [f64; 5] {
        let mut out = [0.; 5];
        assert_eq!(
            unsafe { rd_joint(rows.as_ptr(), (rows.len() / 5) as u32, out.as_mut_ptr()) },
            0
        );
        out
    }
    #[test]
    fn bases_and_overrides() {
        let mut rows = [
            50.,
            100.,
            0.,
            0.,
            f64::NAN,
            0.,
            0.,
            4.,
            5.,
            50.,
            100.,
            0.62,
            0.,
            0.,
        ];
        assert_eq!(unsafe { rd_guides(rows.as_mut_ptr(), 2, 0.54) }, 0);
        assert_eq!(rows[5], (50. + 300. * 0.54) / 400.);
        assert_eq!(rows[12], 0.62);
        assert_eq!(rows[13], 0.62 - 0.54);
    }
    #[test]
    fn reliable_pair_beats_small_trio() {
        let out = select(&[
            3.,
            405.,
            314. / 405.,
            0.56,
            0.,
            2.,
            70481.,
            0.6451,
            0.57,
            1.,
        ]);
        assert_eq!(&out[..2], &[1., 0.]);
        assert_eq!(out[4], 1.);
        let out = select(&[3., 560., 0.4, 0.56, 0., 2., 70000., 0.65, 0.55, 1.]);
        assert_eq!(out[4], 0.);
    }
    #[test]
    fn missing_baseline_never_adds_points() {
        let out = select(&[2., 9000., 0.7, f64::NAN, 0., 3., 200., 0.6, 0.55, 1.]);
        assert_eq!(&out[..2], &[1., 0.]);
        assert_eq!(select(&[2., 9000., 0.7, f64::NAN, 0.])[2], 0.);
        assert_eq!(select(&[])[0], -1.);
        assert_eq!(unsafe { rd_guides(std::ptr::null_mut(), 1, 0.5) }, -1);
    }
}

/// Transpose (card, packed hero/row) to compact ordered spans by card.
/// Preserves source order, including ties. Storage is limited to one u32 per hit
/// plus one offset per card, without pinning a second copy of any guide.
/// # Safety
/// Input points to 2 * n u32, output to cards + 1 + n u32, disjoint and aligned.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rd_reverse(
    input: *const u32,
    n: u32,
    cards: u32,
    output: *mut u32,
) -> i32 {
    if input.is_null() || output.is_null() || n > 1_048_576 || cards > 65_535 {
        return -1;
    }
    let rows = unsafe { slice::from_raw_parts(input, 2 * n as usize) };
    let result = unsafe { slice::from_raw_parts_mut(output, cards as usize + 1 + n as usize) };
    let (offsets, table) = result.split_at_mut(cards as usize + 1);
    offsets.fill(0);
    for pair in rows.chunks_exact(2) {
        if pair[0] >= cards {
            return -2;
        }
        offsets[pair[0] as usize + 1] += 1;
    }
    for i in 1..offsets.len() {
        offsets[i] += offsets[i - 1];
    }
    let mut next = offsets.to_vec();
    for pair in rows.chunks_exact(2) {
        let index = &mut next[pair[0] as usize];
        table[*index as usize] = pair[1];
        *index += 1;
    }
    0
}

#[test]
fn reverse_handles_empty_columns_and_stable_order() {
    let mut out = [0; 8];
    let rows = [2, 50, 0, 60, 2, 70, 0, 80];
    assert_eq!(
        unsafe { rd_reverse(rows.as_ptr(), 4, 3, out.as_mut_ptr()) },
        0
    );
    assert_eq!(out, [0, 2, 2, 4, 60, 80, 50, 70]);
    assert_eq!(
        unsafe { rd_reverse(rows.as_ptr(), 4, 2, out.as_mut_ptr()) },
        -2
    );
}
