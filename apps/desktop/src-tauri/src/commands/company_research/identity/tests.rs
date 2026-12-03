use super::*;

fn site(u: &str) -> Url {
    Url::parse(u).unwrap()
}

#[test]
fn accepts_the_company_by_name_or_domain_label() {
    let id = Identity::new("Acme GmbH", &site("https://www.acme-rockets.example/"));
    for ok in [
        "acme",
        "Acme",
        "acme-corp",
        "acmeinc",
        "acme-labs",
        "acmecrm",
        "acme-rockets",
        "ACME_ROCKETS",
    ] {
        assert!(id.accepts(ok), "{ok}");
    }
}

#[test]
fn rejects_foreign_accounts_and_too_short_prefixes() {
    let id = Identity::new("Acme GmbH", &site("https://acme.example/"));
    for bad in [
        "partner-co",
        "microsoft",
        "ac",
        "notacme",
        "acmeventures",
        "acmepartners",
        "",
        "a",
    ] {
        assert!(!id.accepts(bad), "{bad}");
    }
    // A two-letter name may only match exactly, never as a prefix.
    let short = Identity::new("AB", &site("https://ab.example/"));
    assert!(short.accepts("ab") && !short.accepts("abbott"));
}

#[test]
fn a_site_on_a_shared_host_falls_back_to_the_name() {
    let id = Identity::new("Acme", &site("https://jobs.lever.co/acme"));
    assert!(id.accepts("acme"));
    assert!(
        !id.accepts("lever"),
        "lever.co's own label is not this company"
    );
}
