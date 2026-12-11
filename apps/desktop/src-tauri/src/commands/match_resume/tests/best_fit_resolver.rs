//! Best fit: the winner rule (pure) and the end-to-end resolve over a real store.

use super::*;
use best_fit::{best_fit, choose, select, ResumeScore};

fn entry(id: &str, score: f64) -> ResumeScore {
    ResumeScore {
        resume_id: id.into(),
        resume_title: id.to_uppercase(),
        score,
    }
}

fn doc(id: &str, created_at: u64, is_default: bool) -> DocumentRecord {
    DocumentRecord {
        created_at,
        is_default,
        is_base: true,
        ..resume_doc(id, RESUME_TEXT)
    }
}

#[test]
fn the_highest_score_wins_when_nothing_is_picked() {
    let base = [doc("a", 1, true), doc("b", 2, false)];
    let fit = choose(&base, vec![entry("a", 40.0), entry("b", 71.0)], None).unwrap();
    assert_eq!(
        (fit.resume_id.as_str(), fit.score, fit.picked),
        ("b", 71.0, false)
    );
    assert_eq!(fit.resume_title, "B");
    assert_eq!(fit.per_resume.len(), 2);
}

#[test]
fn a_tie_goes_to_the_default_resume_then_the_oldest() {
    // Default wins even though it is the newest.
    let base = [
        doc("old", 1, false),
        doc("new", 9, true),
        doc("mid", 5, false),
    ];
    let tied = || vec![entry("old", 50.0), entry("new", 50.0), entry("mid", 50.0)];
    assert_eq!(choose(&base, tied(), None).unwrap().resume_id, "new");
    // No default among the tied → the oldest.
    let base = [
        doc("old", 1, false),
        doc("new", 9, false),
        doc("mid", 5, false),
    ];
    assert_eq!(choose(&base, tied(), None).unwrap().resume_id, "old");
    // A tie only matters at the top: a higher score beats the default.
    let base = [doc("a", 1, true), doc("b", 2, false)];
    let scores = vec![entry("a", 50.0), entry("b", 51.0)];
    assert_eq!(choose(&base, scores, None).unwrap().resume_id, "b");
}

#[test]
fn a_valid_pick_beats_a_higher_score() {
    let base = [doc("a", 1, true), doc("b", 2, false)];
    let fit = choose(&base, vec![entry("a", 90.0), entry("b", 10.0)], Some("b")).unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("b", true));
}

#[test]
fn a_pick_outside_the_scored_set_is_ignored() {
    let base = [doc("a", 1, true)];
    let fit = choose(&base, vec![entry("a", 30.0)], Some("gone")).unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("a", false));
    assert!(choose(&[], vec![], None).is_none());
}

#[test]
fn selection_uses_only_the_final_snapshot_not_what_was_scored_before_it_changed() {
    // A and B were scored; meanwhile A was unmarked and B's pick cleared.
    let scores = vec![entry("a", 90.0), entry("b", 10.0)];
    let fit = select(&[doc("b", 2, false)], &scores, None).unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("b", false));
    assert_eq!(
        fit.per_resume.len(),
        1,
        "the unmarked résumé is not reported"
    );
    // A pick naming a résumé that was never scored cannot win.
    let fit = select(&[doc("b", 2, false)], &scores, Some("c")).unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("b", false));
    // Nothing scored is in the snapshot → no result.
    assert!(select(&[doc("z", 1, true)], &scores, None).is_none());
}

const JOB_URL: &str = "https://example.com/jobs/1";

/// A store with a strong-match résumé ("fit", older) and a weak one ("weak"), both marked.
fn seeded() -> (tempfile::TempDir, DocumentStore) {
    let (dir, store) = scoring_store();
    for (id, created_at, text) in [
        ("fit", 1, RESUME_TEXT),
        (
            "weak",
            2,
            "Pastry chef. Sourdough, laminated dough, patisserie.",
        ),
    ] {
        store
            .insert(&DocumentRecord {
                created_at,
                title: format!("Role {id}"),
                ..resume_doc(id, text)
            })
            .unwrap();
        store.set_base(id, true).unwrap();
    }
    (dir, store)
}

#[tokio::test]
async fn it_scores_every_base_resume_through_the_kernel_and_picks_the_best() {
    let (_dir, store) = seeded();
    let io = FakeScoreIo::new(&store, &[]);
    let fit = best_fit(&io, &store, "job-1", Some(ENGLISH_JD.into()), 0, None)
        .await
        .unwrap();
    assert_eq!(fit.per_resume.len(), 2);
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("fit", false));
    assert_eq!(fit.resume_title, "Role fit");
    let weak = fit
        .per_resume
        .iter()
        .find(|s| s.resume_id == "weak")
        .unwrap();
    assert!(fit.score > weak.score, "{} vs {}", fit.score, weak.score);
}

#[tokio::test]
async fn a_sticky_pick_wins_and_a_stale_one_is_ignored() {
    let (_dir, store) = seeded();
    let io = FakeScoreIo::new(&store, &[]);
    store.set_pick(JOB_URL, "weak").unwrap();
    let fit = best_fit(
        &io,
        &store,
        "job-1",
        Some(ENGLISH_JD.into()),
        0,
        Some(JOB_URL),
    )
    .await
    .unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("weak", true));

    store.set_base("weak", false).unwrap(); // unmarking hides the pick
    let fit = best_fit(
        &io,
        &store,
        "job-1",
        Some(ENGLISH_JD.into()),
        0,
        Some(JOB_URL),
    )
    .await
    .unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("fit", false));
    assert_eq!(fit.per_resume.len(), 1);
}

#[tokio::test]
async fn an_unmarked_library_falls_back_to_the_default_resume() {
    let (_dir, store) = scoring_store();
    store.insert(&resume_doc("only", RESUME_TEXT)).unwrap();
    let io = FakeScoreIo::new(&store, &[]);
    let fit = best_fit(&io, &store, "job-1", Some(ENGLISH_JD.into()), 0, None)
        .await
        .unwrap();
    assert_eq!(fit.resume_id, "only");
}

#[tokio::test]
async fn a_missing_posting_or_an_empty_library_is_an_error() {
    let (_dir, store) = seeded();
    let io = FakeScoreIo::new(&store, &[]);
    let err = best_fit(&io, &store, "job-1", None, 0, None)
        .await
        .unwrap_err();
    assert!(err.to_string().contains("job not found"), "{err}");

    let (_dir, empty) = scoring_store();
    let io = FakeScoreIo::new(&empty, &[]);
    assert!(
        best_fit(&io, &empty, "job-1", Some(ENGLISH_JD.into()), 0, None)
            .await
            .is_err()
    );
}

/// Delegates to [`FakeScoreIo`], but each translate call first marks one more
/// résumé (`late-N`) and, for the first, picks it — the library changing
/// mid-flight.
struct Churning<'a> {
    inner: FakeScoreIo,
    store: &'a DocumentStore,
    endless: bool,
    calls: std::sync::atomic::AtomicUsize,
}

#[async_trait::async_trait]
impl Embedder for Churning<'_> {
    async fn embed_one(&self, text: &str) -> Option<EmbeddingVector> {
        self.inner.embed_one(text).await
    }
}

#[async_trait::async_trait]
impl ScoreIo for Churning<'_> {
    async fn translate(&self, job_id: &str, text: String, lang: &str) -> String {
        let n = self.calls.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        if n == 0 || self.endless {
            let id = format!("late-{n}");
            self.store.insert(&doc(&id, 10 + n as u64, false)).unwrap();
            self.store.set_base(&id, true).unwrap();
            if n == 0 {
                self.store.set_pick(JOB_URL, &id).unwrap();
            }
        }
        self.inner.translate(job_id, text, lang).await
    }
}

#[tokio::test]
async fn a_resume_marked_and_picked_mid_flight_is_scored_and_wins() {
    let (_dir, store) = seeded();
    let io = Churning {
        inner: FakeScoreIo::new(&store, &[]),
        store: &store,
        endless: false,
        calls: Default::default(),
    };
    let url = Some(JOB_URL);
    let fit = best_fit(&io, &store, "job-1", Some(ENGLISH_JD.into()), 0, url)
        .await
        .unwrap();
    assert_eq!((fit.resume_id.as_str(), fit.picked), ("late-0", true));
    assert_eq!(fit.per_resume.len(), 3, "every snapshot member is scored");
}

#[tokio::test]
async fn a_library_that_never_settles_is_an_error_not_a_wrong_winner() {
    let (_dir, store) = seeded();
    let io = Churning {
        inner: FakeScoreIo::new(&store, &[]),
        store: &store,
        endless: true,
        calls: Default::default(),
    };
    let err = best_fit(&io, &store, "job-1", Some(ENGLISH_JD.into()), 0, None)
        .await
        .unwrap_err();
    assert!(err.to_string().contains("kept changing"), "{err}");
}
