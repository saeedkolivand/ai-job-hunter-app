use super::*;

#[test]
fn a_second_run_for_the_same_company_is_refused_until_the_first_ends() {
    let first = enter(9_001).unwrap();
    let err = enter(9_001).err().expect("already running");
    assert!(matches!(err, AppError::Validation(m) if m.contains("already running")));
    // Another company is independent.
    let other = enter(9_002).unwrap();
    drop(first);
    assert!(enter(9_001).is_ok(), "freed on drop");
    drop(other);
}

#[test]
fn a_panicking_run_still_frees_the_company() {
    let r = std::panic::catch_unwind(|| {
        let _f = enter(9_003).unwrap();
        panic!("boom");
    });
    assert!(r.is_err());
    assert!(enter(9_003).is_ok());
}
