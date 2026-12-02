use super::validate;

#[test]
fn accepts_http_and_https() {
    assert_eq!(
        validate(" https://example.com/ ", "Acme").unwrap(),
        "https://example.com/"
    );
    assert!(validate("http://example.com", "").is_ok());
}

#[test]
fn rejects_bad_scheme_and_garbage() {
    for bad in [
        "",
        "example.com",
        "ftp://example.com",
        "file:///etc/passwd",
        "javascript:alert(1)",
        "https://",
    ] {
        assert!(validate(bad, "Acme").is_err(), "{bad}");
    }
}

#[test]
fn rejects_oversized_inputs() {
    let long_url = format!("https://example.com/{}", "a".repeat(2048));
    assert!(validate(&long_url, "Acme").is_err());
    assert!(validate("https://example.com", &"n".repeat(201)).is_err());
}
