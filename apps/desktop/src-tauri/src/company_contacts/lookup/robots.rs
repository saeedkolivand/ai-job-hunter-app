//! robots.txt (RFC 9309) for our own crawl: the `*` group only, `*` wildcards
//! and the `$` end anchor, longest match wins, `Allow` wins ties.
//!
//! A file we cannot read completely is never read as permission: past the
//! limits below, [`robots_allows`] answers "no" for everything.

/// More rules, or a `*`-group pattern longer than `MAX_PATTERN`, than these and
/// the file is treated as disallow-all (a hostile 1 MB file must stay cheap).
const MAX_RULES: usize = 2_000;
const MAX_PATTERN: usize = 512;

/// What a robots.txt fetch result means (RFC 9309 §2.3.1.x): 2xx = its rules,
/// 4xx = no rules (allow all), 5xx / unreachable / unreadable = assume disallow
/// (`None`). `body` is `None` when a 2xx body could not be read.
pub(crate) fn robots_policy_from_status(status: u16, body: Option<&str>) -> Option<String> {
    match status {
        200..=299 => body.map(str::to_string),
        400..=499 => Some(String::new()),
        _ => None,
    }
}

/// One comparable form of a path or pattern: non-ASCII bytes percent-encoded,
/// escapes upper-cased, and escapes of unreserved characters decoded, so
/// `/über`, `/%C3%BCber` and `/%c3%bcber` agree while `%2F` stays an escape.
fn normalize(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = String::with_capacity(s.len());
    let mut i = 0;
    while i < b.len() {
        let hex = b.get(i + 1..i + 3).and_then(|h| {
            let h = std::str::from_utf8(h).ok()?;
            u8::from_str_radix(h, 16)
                .ok()
                .filter(|_| h.bytes().all(|c| c.is_ascii_hexdigit()))
        });
        match (b[i], hex) {
            (b'%', Some(v)) => {
                if v.is_ascii_alphanumeric() || matches!(v, b'-' | b'.' | b'_' | b'~') {
                    out.push(v as char);
                } else {
                    out.push_str(&format!("%{v:02X}"));
                }
                i += 3;
            }
            (c, _) if c >= 0x80 => {
                out.push_str(&format!("%{c:02X}"));
                i += 1;
            }
            (c, _) => {
                out.push(c as char);
                i += 1;
            }
        }
    }
    out
}

/// Whether `pattern` (with `*` and optional trailing `$`) matches `path` from its start.
fn pattern_matches(pattern: &str, path: &str) -> bool {
    let (pattern, anchored) = pattern
        .strip_suffix('$')
        .map_or((pattern, false), |p| (p, true));
    let mut parts = pattern.split('*');
    let Some(mut rest) = path.strip_prefix(parts.next().unwrap_or_default()) else {
        return false;
    };
    let segs: Vec<&str> = parts.collect();
    let Some((last, middle)) = segs.split_last() else {
        return !anchored || rest.is_empty();
    };
    for seg in middle {
        match rest.find(seg) {
            Some(i) => rest = &rest[i + seg.len()..],
            None => return false,
        }
    }
    if anchored {
        rest.ends_with(last)
    } else {
        rest.contains(last)
    }
}

/// Whether `path` (with query) may be fetched under `robots`.
pub(crate) fn robots_allows(robots: &str, path: &str) -> bool {
    let path = normalize(path);
    let (mut in_star, mut prev_ua, mut rules) = (false, false, 0usize);
    let mut best: Option<(usize, bool)> = None;
    for line in robots.lines() {
        let line = line.split('#').next().unwrap_or_default().trim();
        let Some((key, val)) = line.split_once(':') else {
            continue;
        };
        let (key, val) = (key.trim().to_ascii_lowercase(), val.trim());
        match key.as_str() {
            "user-agent" => {
                if !prev_ua {
                    in_star = false;
                }
                in_star |= val == "*";
                prev_ua = true;
            }
            "allow" | "disallow" => {
                prev_ua = false;
                rules += 1;
                if rules > MAX_RULES || (in_star && val.len() > MAX_PATTERN) {
                    return false;
                }
                let allow = key == "allow";
                if !in_star || val.is_empty() {
                    continue;
                }
                let val = normalize(val);
                let val = val.as_str();
                let wins = best
                    .is_none_or(|(len, a)| val.len() > len || (val.len() == len && allow && !a));
                if wins && pattern_matches(val, &path) {
                    best = Some((val.len(), allow));
                }
            }
            _ => {}
        }
    }
    best.is_none_or(|(_, allow)| allow)
}

#[cfg(test)]
mod tests;
