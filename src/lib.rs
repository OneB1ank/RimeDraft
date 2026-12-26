pub mod desktop;
pub mod engine;
pub mod pack;

// Evidence used for sorting. Never present a ranking key as an observed win rate.
pub fn conservative_rate(rate: f64, games: u32) -> f64 {
    if games == 0 || !(0.0..=1.0).contains(&rate) {
        return 0.0;
    }
    let n = f64::from(games);
    let z = 1.96;
    let variance = rate * (1.0 - rate) / n + z * z / (4.0 * n * n);
    (rate + z * z / (2.0 * n) - z * variance.sqrt()) / (1.0 + z * z / n)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn downweights_an_uncertain_lead() {
        assert!(conservative_rate(0.62, 151) < conservative_rate(0.60, 5000));
        assert!(conservative_rate(0.7, 800) > conservative_rate(0.7, 100));
        assert_eq!(conservative_rate(0.6, 0), 0.0);
    }
}
