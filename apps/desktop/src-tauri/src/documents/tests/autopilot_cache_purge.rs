//! The one-time purge of the cache rows an autopilot's pasted-résumé snapshot used to leave
//! (`autopilot-resume:<sha>`), and only those.

use super::{support::*, *};

fn match_score_count(store: &DocumentStore, resume_id: &str) -> i64 {
    store
        .conn
        .lock()
        .query_row(
            "SELECT COUNT(*) FROM match_scores WHERE resume_id = ?1",
            params![resume_id],
            |r| r.get(0),
        )
        .unwrap()
}

fn seed_score_for(store: &DocumentStore, resume_id: &str, job_id: &str) {
    store
        .conn
        .lock()
        .execute(
            "INSERT INTO match_scores
             (resume_id, job_id, provider, model, semantic_enabled, formula_version,
              vector_version, job_text_hash, score_json, created_at)
             VALUES (?1, ?2, 'ollama', 'm', 1, 1, 1, 'h', '{}', 0)",
            params![resume_id, job_id],
        )
        .unwrap();
}

#[test]
#[serial]
fn purge_drops_only_the_snapshot_rows_and_is_idempotent() {
    let (_dir, store) = open_store();
    let v = ev(vec![0.1, 0.2]);
    for id in [
        "autopilot-resume:aaa",
        "autopilot-resume:bbb",
        "autopilot:job1",
        "doc-real",
    ] {
        store.upsert_posting_vector(id, "h", &v).unwrap();
    }
    seed_score_for(&store, "autopilot-resume:aaa", "autopilot:job1");
    seed_score_for(&store, "doc-real", "autopilot:job1");

    store.purge_autopilot_resume_cache().unwrap();

    assert!(store.get_posting_vector("autopilot-resume:aaa").is_none());
    assert!(store.get_posting_vector("autopilot-resume:bbb").is_none());
    assert!(
        store.get_posting_vector("autopilot:job1").is_some(),
        "a posting's own vector is not a résumé snapshot"
    );
    assert!(store.get_posting_vector("doc-real").is_some());
    assert_eq!(match_score_count(&store, "autopilot-resume:aaa"), 0);
    assert_eq!(
        match_score_count(&store, "doc-real"),
        1,
        "a real résumé's cached scores survive"
    );

    store.purge_autopilot_resume_cache().unwrap();
    assert!(store.get_posting_vector("autopilot:job1").is_some());
}
