//! Privacy of the outgoing query, Overpass failure modes, the nearest-first
//! cut, and the OSM contact tags — on the captured response and a local stub.

use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use super::*;

fn q_node(id: i64, name: &str, tags: Value, lat: f64) -> Value {
    let mut t = tags;
    t["name"] = json!(name);
    t["office"] = json!("it");
    json!({ "type": "node", "id": id, "lat": lat, "lon": 13.4, "tags": t })
}

#[test]
fn query_rounds_the_center_and_widens_the_radius() {
    let q = build_query(52.123_456_7, 13.987_654_3, 10_000, "software");
    assert!(q.contains("(around:10150,52.123,13.988)"), "{q}");
    assert!(!q.contains("52.1234") && !q.contains("13.9876"), "{q}");
}

#[test]
fn rounded_center_never_loses_a_company_inside_the_true_radius() {
    // Worst-case rounding shift of the center, in metres, stays under the slack.
    let (lat, lon) = (52.1234999, 13.9876999);
    let (rlat, rlon) = (52.123, 13.988);
    assert!(haversine_km((lat, lon), (rlat, rlon)) * 1000.0 < f64::from(QUERY_SLACK_M));
}

#[test]
fn parse_keeps_the_nearest_200_and_drops_outside_the_true_radius() {
    // 250 companies at increasing latitude (ids ascend with distance reversed).
    let elements: Vec<Value> = (0..250)
        .map(|i| {
            q_node(
                1000 - i,
                &format!("Co {i}"),
                json!({}),
                52.0 + f64::from(i as i32) * 0.0001,
            )
        })
        .collect();
    let body = json!({ "elements": elements });
    let rows = parse(&body, (52.0, 13.4), "software", 50.0);
    assert_eq!(rows.len(), 200);
    assert_eq!(rows[0].name, "Co 0");
    assert_eq!(
        rows[199].name, "Co 199",
        "the nearest 200 survive, not the first 200 by id"
    );
    // 0.0001 deg ~ 11 m: a 1 km radius keeps ~90 of them.
    let near = parse(&body, (52.0, 13.4), "software", 1.0);
    assert!(near.len() < 100 && near.iter().all(|r| r.distance_km <= 1.0));
}

#[test]
fn parse_rejects_unknown_osm_types() {
    let mut bad = q_node(1, "Bad", json!({}), 52.5);
    bad["type"] = json!("../../evil");
    let mut rel = q_node(2, "Rel", json!({}), 52.5);
    rel["type"] = json!("relation");
    rel["center"] = json!({ "lat": 52.5, "lon": 13.4 });
    let rows = parse(
        &json!({ "elements": [bad, rel] }),
        BERLIN,
        "software",
        RADIUS_KM,
    );
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].osm_url, "https://www.openstreetmap.org/relation/2");
}

#[test]
fn parse_reads_osm_contact_tags_from_the_real_response() {
    let rows = parse(&fixture(), BERLIN, "software", RADIUS_KM);
    let by = |n: &str| rows.iter().find(|r| r.name == n).unwrap();
    // `email` + `contact:phone`.
    assert_eq!(
        by("Productsup").email.as_deref(),
        Some("cloudinfo@productsup.com")
    );
    assert_eq!(by("Productsup").phone.as_deref(), Some("+49 30 60985355"));
    // `contact:email` + `contact:phone`.
    assert_eq!(by("Apprime").email.as_deref(), Some("kontakt@apprime.de"));
    assert_eq!(by("Apprime").phone.as_deref(), Some("+49 30 48495233"));
    // `phone`, and no email at all.
    assert_eq!(by("Studio NAND").email, None);
    let v = serde_json::to_value(by("Studio NAND")).unwrap();
    assert!(v.get("email").is_none());
    let v = serde_json::to_value(by("Productsup")).unwrap();
    assert_eq!(v["email"], "cloudinfo@productsup.com");
}

#[test]
fn contact_tags_take_the_first_list_value_and_reject_bad_emails() {
    let tags = |t: Value| {
        parse(
            &json!({ "elements": [q_node(1, "A", t, 52.5)] }),
            BERLIN,
            "software",
            RADIUS_KM,
        )
    };
    let r = &tags(json!({ "email": "a@x.de; b@x.de", "phone": "+49 1; +49 2" }))[0];
    assert_eq!(r.email.as_deref(), Some("a@x.de"));
    assert_eq!(r.phone.as_deref(), Some("+49 1"));
    for bad in [
        "a@x.de?bcc=evil@x.de",
        "a@x.de&x",
        "<a@x.de>",
        "a b@x.de",
        "nope",
        "a@x.de,b@x.de",
    ] {
        // `,` is not a list separator in OSM; it is rejected as a whole.
        assert_eq!(tags(json!({ "email": bad }))[0].email, None, "{bad}");
    }
    let long = "9".repeat(300);
    assert_eq!(
        tags(json!({ "phone": long }))[0]
            .phone
            .as_ref()
            .unwrap()
            .len(),
        fields::MAX_PHONE_CHARS
    );
}

#[test]
fn runtime_error_and_timeout_remarks_are_busy_even_with_elements() {
    for remark in [
        "runtime error: Query timed out in \"query\" at line 3 after 26 seconds.",
        "runtime error: Query ran out of memory",
        "Query timed out",
    ] {
        let body = json!({ "elements": [q_node(1, "A", json!({}), 52.5)], "remark": remark });
        assert!(
            matches!(check_remark(&body), Err(AppError::RateLimited(m)) if m.contains("busy")),
            "{remark}"
        );
    }
    assert!(check_remark(&json!({ "elements": [], "remark": "note: something else" })).is_ok());
    assert!(check_remark(&json!({ "elements": [] })).is_ok());
}

/// A one-shot local HTTP server answering with `status` + `body`; `None` body
/// accepts and never answers (a real client-side timeout).
pub(in crate::commands::nearby_companies) async fn stub(
    status: &str,
    body: Option<&str>,
) -> String {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}/api/interpreter", listener.local_addr().unwrap());
    let reply = body.map(|b| {
        format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{b}", b.len())
    });
    tokio::spawn(async move {
        let Ok((mut sock, _)) = listener.accept().await else {
            return;
        };
        let mut buf = [0u8; 4096];
        let _ = sock.read(&mut buf).await;
        match reply {
            Some(r) => {
                let _ = sock.write_all(r.as_bytes()).await;
            }
            None => tokio::time::sleep(Duration::from_secs(5)).await,
        }
    });
    url
}

#[tokio::test]
async fn fetch_returns_the_json_body() {
    let url = stub("200 OK", Some(r#"{"elements":[]}"#)).await;
    let v = fetch(&url, "q", Duration::from_secs(5)).await.unwrap();
    assert_eq!(v, json!({ "elements": [] }));
}

#[tokio::test]
async fn fetch_maps_a_200_runtime_error_remark_to_busy() {
    let body = r#"{"elements":[{"type":"node","id":1}],"remark":"runtime error: Query timed out"}"#;
    let url = stub("200 OK", Some(body)).await;
    let err = fetch(&url, "q", Duration::from_secs(5)).await.unwrap_err();
    assert!(matches!(err, AppError::RateLimited(_)), "{err:?}");
}

#[tokio::test]
async fn fetch_maps_non_json_gateway_html_to_an_error_not_a_panic() {
    let url = stub("200 OK", Some("<html>Overpass is overloaded</html>")).await;
    assert!(fetch(&url, "q", Duration::from_secs(5)).await.is_err());
}

#[tokio::test]
async fn fetch_maps_a_server_overload_status_and_a_client_timeout() {
    let url = stub("504 Gateway Timeout", Some("")).await;
    let err = fetch(&url, "q", Duration::from_secs(5)).await.unwrap_err();
    assert!(matches!(err, AppError::RateLimited(_)), "{err:?}");

    let url = stub("200 OK", None).await;
    let err = fetch(&url, "q", Duration::from_millis(100))
        .await
        .unwrap_err();
    assert!(matches!(err, AppError::Timeout(_)), "{err:?}");
}
