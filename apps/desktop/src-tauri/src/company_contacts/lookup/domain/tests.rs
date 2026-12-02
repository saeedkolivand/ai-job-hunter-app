use super::*;

#[test]
fn same_registrable_domain_is_related() {
    assert!(related_domain("zv.fraunhofer.de", "fraunhofer.de"));
    assert!(related_domain("acme.com", "shop.acme.com"));
    assert!(related_domain("a.acme.de", "B.ACME.DE."));
}

#[test]
fn multi_label_public_suffixes_are_not_company_domains() {
    assert!(!related_domain("co.uk", "shop.acme.co.uk"), "bare suffix");
    assert!(!related_domain("other.co.uk", "shop.acme.co.uk"));
    assert!(related_domain("mail.acme.co.uk", "shop.acme.co.uk"));
    assert!(!related_domain("b.com.au", "a.com.au"));
    assert!(related_domain("www.a.com.au", "a.com.au"));
}

#[test]
fn private_suffixes_isolate_tenants() {
    assert!(!related_domain("victim.github.io", "attacker.github.io"));
    assert!(related_domain("victim.github.io", "www.victim.github.io"));
}

#[test]
fn lookalikes_and_non_domains_are_unrelated() {
    assert!(!related_domain("evilacme.com", "acme.com"));
    assert!(!related_domain("acme.com.evil.io", "acme.com"));
    assert!(!related_domain("com", "acme.com"));
    assert!(!related_domain("127.0.0.1", "127.0.0.1"));
}

#[test]
fn registrable_collapses_subdomains_and_falls_back() {
    assert_eq!(registrable("jobs.acme.de"), "acme.de");
    assert_eq!(registrable("shop.acme.co.uk"), "acme.co.uk");
    assert_eq!(registrable("foo.github.io"), "foo.github.io");
    assert_eq!(registrable("localhost"), "localhost");
}
