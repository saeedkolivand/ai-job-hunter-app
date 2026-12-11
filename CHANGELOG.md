# Changelog

## [0.172.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.171.0...v0.172.0) (2026-12-11)

### ✨ Features

* **autopilot:** role chips and role filter on found jobs and best matches ([#1690](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1690)) ([38dd8f9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/38dd8f961d0344bfa62ba07fdb690823584b74cd)), closes [#1687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1687)
* **autopilot:** score runs against every base résumé and retire pasted résumé text ([#1691](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1691)) ([9a54ce3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9a54ce3b8eb89cbc4cbe637a416d80900babb500)), closes [#1687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1687) [#1690](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1690)
* **jobs:** score opened jobs against every base résumé and pick one per job ([#1689](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1689)) ([e14c60f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e14c60ff57beccbc0a0578a814a94b42fab21076)), closes [#1687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1687)
* **resume:** base résumés, best-fit scoring and per-job résumé picks ([#1688](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1688)) ([b274d6d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b274d6d86e221eb5730444befc1105dea37bb65a)), closes [#1687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1687)

### ♻️ Refactors

* **documents:** remove the unused delete_posting_vector and delete_match_scores_for_resume ([#1693](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1693)) ([f2e8f75](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f2e8f757164f5d26607518dd4b090e6218b1dd22)), closes [#1692](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1692)

## [0.171.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.170.1...v0.171.0) (2026-12-10)

### ✨ Features

* fold jobs that require a language the user doesn't speak ([#1686](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1686)) ([fa3246e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fa3246e3ef4d4c9db55703fd91fe7a451bca177d)), closes [#1682](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1682)

### 🐛 Bug Fixes

* google sign-in for job boards, and a full-size résumé viewer ([#1685](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1685)) ([1977fc3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1977fc33b7bec3e774a4835421cb79692d223522)), closes [#1684](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1684) [#1683](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1683)

## [0.170.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.170.0...v0.170.1) (2026-12-09)

### 🐛 Bug Fixes

* **ui:** keep the tailoring preview visible when the missing-metrics card shows ([#1679](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1679)) ([61c6bae](https://github.com/saeedkolivand/ai-job-hunter-app/commit/61c6bae81edbf8b89e5b9d909286cf62d192a9b7)), closes [#1678](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1678)

## [0.170.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.169.0...v0.170.0) (2026-12-09)

### ✨ Features

* **jobs:** search several job titles and locations in one run ([#1655](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1655)) ([1d0e5ad](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1d0e5ad5ad921208c6307a66c1ba6d203dad36ec)), closes [#1649](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1649) [#1649](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1649)
* **resume:** achievement facts store and missing metrics detection ([#1663](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1663)) ([bda9dd0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bda9dd0755fbc8b69115215fa3a7ac803aea4e75))
* **resume:** missing metrics card and achievement facts in both generation paths ([#1664](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1664)) ([79e6c56](https://github.com/saeedkolivand/ai-job-hunter-app/commit/79e6c56ec21fa3e130659871922f84315a0ee544))
* **resume:** reviewer feedback — summary scope, page target, outcome bullets, short projects ([#1660](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1660)) ([498e599](https://github.com/saeedkolivand/ai-job-hunter-app/commit/498e59909a7a8e3eaada31b00cdfb32e19d989cf)), closes [#1658](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1658) [#1656](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1656) [#1657](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1657) [#1658](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1658)

### 🐛 Bug Fixes

* **matching:** score hard skills over boilerplate with a tiered keyword kernel ([#1654](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1654)) ([e144cae](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e144cae3afaeccf9d4a4eaf7bd7d221de679921e)), closes [#1650](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1650)
* user feedback round — output language, document font, skill-line spacing, macos theme, frontend logs ([#1653](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1653)) ([17c18fd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/17c18fd3c24226b7015382d625f36b34b7469024)), closes [#1651](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1651) [#1652](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1652) [#1652](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1652) [#1624](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1624) [#1646](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1646) [#1648](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1648) [#1647](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1647) [#1648](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1648) [#1632](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1632) [#1647](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1647) [#1648](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1648) [#1652](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1652) [#1646](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1646)

### ⚡ Performance

* **ui:** step the ambient background and pause the webview when hidden to tray ([#1662](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1662)) ([0e8ab57](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0e8ab5738a4c49e499c3b7388805a5477607d1f4)), closes [#1661](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1661)

## [0.169.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.168.0...v0.169.0) (2026-12-04)

### ✨ Features

* open the company page from nearby-company results and map popups ([#1645](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1645)) ([19f0404](https://github.com/saeedkolivand/ai-job-hunter-app/commit/19f0404c9b933f9d23a186d46a13c63055849aeb)), closes [#1644](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1644)

## [0.168.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.167.0...v0.168.0) (2026-12-04)

### ✨ Features

* redesign the companies map with a split view, synced list and modern controls ([#1643](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1643)) ([0ed6256](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0ed6256b323d1e10aca04bf2b6f0a2f2d04338ce)), closes [#1641](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1641)

## [0.167.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.166.2...v0.167.0) (2026-12-04)

### ✨ Features

* company page for every company, with website suggestions ([#1627](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1627)) ([1689b1e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1689b1e0c9ea0398860923180128d50c5b837026))
* company page with research for saved companies ([#1626](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1626)) ([1ebb05e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1ebb05e1bb499cc889664903f6faa74e82086caf)), closes [#1624](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1624)
* company research backend for saved companies ([#1625](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1625)) ([3dce049](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3dce049f64a3b5e91998d89a21e483b3656ae228)), closes [#1624](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1624)
* draft cold emails to company contacts ([#1628](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1628)) ([9cd5c00](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9cd5c006fd2e8c43b8a27d3fbbdbf8c992666eca)), closes [#1624](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1624)
* translate the company brief, toast when research fails to start ([#1632](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1632)) ([a38ca2b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a38ca2b4de17d3c19eb2f41fcf9c79e62424c09b)), closes [#1631](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1631)

### 🐛 Bug Fixes

* company research and cold-intro findings from the real-app run ([#1630](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1630)) ([9fd0051](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9fd00510802d4f4945a82c7524a2f032e0123cc5)), closes [#1629](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1629)
* nearby companies e2e findings, add a companies playwright spec ([#1623](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1623)) ([5a545bf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5a545bfc6eb4b1779ad4d06c793ad5cc998bfbe6)), closes [#1622](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1622)
* render the nearby-companies map and allow its tiles in the dev csp ([#1621](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1621)) ([278f3dc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/278f3dc2720c14c462dad3f595f74aded741ebce)), closes [#1620](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1620)

## [0.166.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.166.1...v0.166.2) (2026-12-03)

### 🐛 Bug Fixes

* keep nearby-companies results across navigation, declutter the job board ([#1619](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1619)) ([4ef8b1b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4ef8b1bf65a437c365915b618abe1b536110597f)), closes [#1617](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1617) [#1618](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1618)

## [0.166.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.166.0...v0.166.1) (2026-12-03)

### 🐛 Bug Fixes

* fall back to photon when overpass fails and log nearby searches ([#1614](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1614)) ([491af3e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/491af3e1634210af256155b1fbad78f8c7ba7014))

### 🎨 UI/UX

* show staged progress while a nearby-companies search runs ([#1616](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1616)) ([fc67d93](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fc67d93912207a0bf110ed00ba90a7f513a82434)), closes [#1615](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1615)

## [0.166.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.165.1...v0.166.0) (2026-12-02)

### ✨ Features

* look up company contacts from websites, registers, wikidata and local ai ([#1604](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1604)) ([36f52b9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/36f52b91a1affafe68de7ba49ada060afbc959b2)), closes [#1601](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1601)
* nearby companies search, companies page and saved contacts ([#1603](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1603)) ([3b691ee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3b691eeb775b08808a43b7880a0e522979f0ede8)), closes [#1601](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1601) [#1602](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1602)

### 🐛 Bug Fixes

* localize contact lookup warnings, cap ai output and badge saved sources ([#1606](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1606)) ([f36e2f3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f36e2f39f5458f94f19c52b0fc0d7b7462b4e522)), closes [#1605](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1605)

## [0.165.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.165.0...v0.165.1) (2026-11-29)

### 🎨 UI/UX

* application page opens on an overview with one next step ([#1597](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1597)) ([78034b8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/78034b8996a9bdea2ca7cbd3a39e173be456e19d))
* calmer insights page with one takeaway and details behind disclosures ([#1596](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1596)) ([ae207a8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ae207a870ccbf757846eb5ad283114875e5e4ca6))
* tailored results open on the preview with details behind toggles ([#1598](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1598)) ([05c93f0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/05c93f0c16d9f6dd32560fcbe94e09607ca55422))

### ♻️ Refactors

* move the shared assistant modals out of features/documents ([#1600](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1600)) ([04a5e53](https://github.com/saeedkolivand/ai-job-hunter-app/commit/04a5e531d20a16a0674e25e58d57ea386a923bcd)), closes [#1597](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1597) [#1599](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1599)

## [0.165.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.164.1...v0.165.0) (2026-11-29)

### ✨ Features

* applications board, skill gaps, outreach drafts and linkedin profile suggestions ([#1593](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1593)) ([617415e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/617415e100476ac1817f953a8d56b6c754c35375)), closes [#1588](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1588) [#1588](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1588) [#1587](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1587) [#1584](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1584) [#1587](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1587) [#1589](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1589) [#1584](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1584) [#1588](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1588) [#1587](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1587) [#1587](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1587) [#1589](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1589)

### 🐛 Bug Fixes

* **desktop:** get main green again (r2 allowlist, rustfmt, react import lint) ([#1594](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1594)) ([d7f7ade](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d7f7adec7409bb3a65f45c73562df08c6eb5d248)), closes [#1579](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1579)
* **prompts:** neutralize forged fence tags with attributes, zero-width or full-width forms ([#1595](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1595)) ([cdbd7d2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cdbd7d226482ecee3b59fe41ea04bfd9076b5d8e)), closes [#1592](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1592) [#1592](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1592)

## [0.164.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.164.0...v0.164.1) (2026-11-27)

### 🐛 Bug Fixes

* **desktop:** reload the webview after its page process crashes ([#1579](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1579)) ([d04185e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d04185e1b42f953208901d0543dd0e7127040c7f)), closes [#1578](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1578)

## [0.164.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.163.0...v0.164.0) (2026-11-24)

### ✨ Features

* review batches, job availability, portable preferences sync and grounded fit notes ([#1557](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1557)) ([4b06722](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4b0672270fc398ebec9b4c01384f2c558df94045)), closes [#1446](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1446) [#1433](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1433) [#1449](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1449) [#1444](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1444) [#1447](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1447)

### 🐛 Bug Fixes

* generation grounding (invented skills, cross-role bullets) and mcp export to file ([#1556](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1556)) ([da19805](https://github.com/saeedkolivand/ai-job-hunter-app/commit/da198059a8b400648e9c50700d606d6cb9f2d9f2)), closes [#1550](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1550) [#1551](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1551) [#1553](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1553)
* open-issue sweep (crash redaction, export locale, benefits, projects, tailor template, status errors) ([#1555](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1555)) ([658ee95](https://github.com/saeedkolivand/ai-job-hunter-app/commit/658ee9546b96bc2fa652355ffd882d3476d692c2)), closes [#1531](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1531) [#1522](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1522) [#1523](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1523) [#1522](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1522) [#1523](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1523) [#1541](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1541) [#1530](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1530) [#1552](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1552) [#1554](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1554) [#1549](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1549) [#1530](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1530) [#1549](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1549) [#1554](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1554) [#1549](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1549)
* résumé import header parsing (hyphenated spaced headings, city on contact line) ([#1562](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1562)) ([c594b86](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c594b86badf1cc69cfe8db4d5a596769e92cb7cc))
* split an entry date glued to the company in pdf imports ([#1565](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1565)) ([b496887](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b496887c8c5f4e09a82827a71fe17499b3c2ac6c))
* structured fit notes, factory-reset failure reporting and queued scrape status ([#1560](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1560)) ([c2e62bf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c2e62bf7e9c0a245d2709203522d47aaf3cf9a0b)), closes [#1446](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1446) [#1558](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1558) [#1559](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1559) [#1446](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1446) [#1558](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1558) [#1559](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1559) [#1559](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1559)

## [0.163.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.162.0...v0.163.0) (2026-11-18)

### ✨ Features

* **export:** record the template each generation was exported with ([#1540](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1540)) ([7c18184](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7c181840d3b51622bc23a86cd877e328e2c5d338))
* **export:** strict ats view of every exported resume ([#1538](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1538)) ([f5a4d0c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f5a4d0cd0ac0f779acf88b1f91fb6d0647da98c3))
* **insights:** outcome insights page and volume nudge ([#1539](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1539)) ([0099f3d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0099f3d36aa59ade4156f98753f47c1bff3c8d5e))
* **jobs:** ghost-job signals from a posting history ([#1537](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1537)) ([43fa7db](https://github.com/saeedkolivand/ai-job-hunter-app/commit/43fa7db17790886192661d47bd4c1084c4e38c44))

### 🎨 UI/UX

* **empty-state:** raise the description to aa contrast ([#1535](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1535)) ([ea7a66e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ea7a66e34e54d58ed2426ad6688b6a75c1c92e85))

## [0.162.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.161.1...v0.162.0) (2026-11-17)

### ✨ Features

* **validate:** flag cover letters that restate the same point twice ([#1534](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1534)) ([b2ab27c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b2ab27ca370078b6f7bcf4317a2fc70afd804cad))

## [0.161.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.161.0...v0.161.1) (2026-11-16)

### 🐛 Bug Fixes

* **startup:** stop at a store that fails to open and report why instead of panicking later ([#1532](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1532)) ([e3fe6d9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e3fe6d97a296d400ec32dde4984a4eceab688952)), closes [#1525](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1525)

### 📚 Documentation

* **readme:** keep the essentials at the root and move the long sections into docs pages ([#1527](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1527)) ([ac35a4c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ac35a4c66a75e10b99109dd9c556546333602003)), closes [#1526](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1526)
* **readme:** make the root readme short and user-first ([#1529](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1529)) ([bc489a9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bc489a94bf6f8d2b27ddec1d566b5c740a4e6526)), closes [#1528](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1528)

## [0.161.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.160.0...v0.161.0) (2026-11-12)

### ✨ Features

* **research:** fall back on billing or auth search failures and add a searxng-compatible backend ([#1518](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1518)) ([0f22d57](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0f22d57b5940735ce641d9bf39e8389db306e27f)), closes [#1515](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1515)

### 🐛 Bug Fixes

* **applications:** generating documents saves the job instead of marking it applied ([#1524](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1524)) ([7ddf4bd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7ddf4bd578dbb173242a54da13f6181c682ffffc)), closes [#1447](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1447)
* **net:** refuse link-local and metadata addresses in every form and allow same-host redirects ([#1521](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1521)) ([c15a47d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c15a47dddd5f27624993ab6edf389b11dc6d75ec)), closes [#1516](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1516) [#1516](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1516)
* session defects part 1 of 3: scraping, autopilot, agent catalogue, pipeline validation ([#1491](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1491)-[#1501](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1501)) ([#1503](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1503)) ([1bd7f75](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1bd7f75701ca799ecf01133762313a1f08e30e6a)), closes [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493)
* session defects part 2 of 3: provider failures, fabrication guard, letter language ([#1491](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1491)-[#1501](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1501)) ([#1504](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1504)) ([5386eb8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5386eb8a760c5e96e7a51940652485dfa846a494)), closes [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498)
* session defects part 3 of 3: review panel, practice words, docs ([#1491](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1491)-[#1501](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1501)) ([#1502](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1502)) ([1d58a80](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1d58a8077210bf680db68a43bb9db76531b485c9)), closes [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1492) [#1493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1493) [#1494](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1494) [#1495](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1495) [#1496](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1496) [#1497](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1497) [#1498](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1498) [#1499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1499) [#1500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1500)

## [0.160.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.159.1...v0.160.0) (2026-11-10)

### ✨ Features

* **prompts:** tailor cv bullets and cover letters to the evidence the resume shows ([#1490](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1490)) ([0dc2de6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0dc2de6e2bec174f4499c41c303eeb3a323f837b))

### 🐛 Bug Fixes

* batch the open fixable issues and fold in the stalled sync prs ([#1486](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1486)) ([9e9b132](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9e9b132c45d4e6d062397c5e5efb3dfb35fb775a)), closes [#1438](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1438) [#1443](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1443) [#1481](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1481) [#1450](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1450) [#1442](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1442) [#1440](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1440) [#1448](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1448)
* **discovery:** hold a refreshed posting for review when its url leads to a different advert ([#1489](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1489)) ([77d29d3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/77d29d35ab5f57e91a9e01dfb525b61f7b19f94f)), closes [#1445](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1445)

## [0.159.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.159.0...v0.159.1) (2026-10-27)

### 🐛 Bug Fixes

* **deps:** unbreak the linux build and clear the october security advisories ([#1466](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1466)) ([4c686f8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4c686f8e65448b50e4bac68c3e5a6a1b7ef71bb9)), closes [#1465](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1465) [#1463](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1463)
* skip the crash supervisor inside the snap, and tidy github actions ([#1469](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1469)) ([32b066b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/32b066b807bd72affc73516f5ac3eb7819e62992)), closes [#1467](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1467)

## [0.159.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.158.0...v0.159.0) (2026-10-24)

### ✨ Features

* **aggregator:** send a keyword body for an optional LinkedIn jobs actor ([#1462](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1462)) (@johnisanerd) ([d03407f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d03407ffe4fea90137d56b5a08ec96aacb77486d))

### 🐛 Bug Fixes

* **tracking:** avoid misleading application status badges ([#1441](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1441)) (@NimaNabi) ([d38c31d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d38c31d25f309558f7a635eac482f23730340426))

## [0.158.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.157.1...v0.158.0) (2026-10-17)

### ✨ Features

* **settings:** self-hosted sync card under privacy (PR 3) ([#1431](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1431)) (@NimaNabi) ([709612b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/709612b00c56a6f9d19840905b14e45adce48b71))
* **sync:** http transport, background runs and sync commands (PR 2b) ([#1430](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1430)) (@NimaNabi) ([c719c0d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c719c0d53e4bc2ef6ea211492951a1fa06cf2b46))
* **sync:** local sync engine and per-record sync for every store (PR 2a) ([#1427](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1427)) (@NimaNabi) ([0b30168](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0b3016893509554e5dd254db2e774da2ac2b826c))

### 🐛 Bug Fixes

* **backup:** keep application status history across backup and restore ([#1419](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1419)) (@NimaNabi) ([1e0d11f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1e0d11f47023d9dd2075b5ecb797938e7cecc493)), closes [#1402](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1402) [#1402](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1402) [#1407](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1407) [#1388](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1388)

### 📚 Documentation

* **sync:** add the self-hosted sync adr and v1 protocol, amend the egress boundary adr ([#1418](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1418)) (@NimaNabi) ([c668bf4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c668bf4d4a390f651a6b82e17276f0fd27073fa8)), closes [#1402](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1402) [#1414](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1414)

## [0.157.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.157.0...v0.157.1) (2026-10-09)

### 🐛 Bug Fixes

* **ai:** retry a degraded job analysis or strategy once and never cache it ([#1384](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1384)) ([79c6ae9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/79c6ae90ec40fc2b865e591d58b4856894855827)), closes [#1372](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1372) [#1382](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1382)
* cap local structured calls, abandon stages on cancel, name provider errors ([#1406](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1406)) ([683d920](https://github.com/saeedkolivand/ai-job-hunter-app/commit/683d92020dc9c500de0ae97ec89d122c7f8ecbc8)), closes [#1391](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1391) [#1393](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1393)
* **desktop:** import, contact seeding, export filename and monitoring fixes from the e2e round ([#1388](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1388)) ([756fe4c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/756fe4c37dfaae73bb8c8d20e31703230f13d807)), closes [#1358](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1358) [#1359](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1359) [#1360](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1360) [#1365](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1365) [#1368](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1368) [#1369](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1369)
* **desktop:** jobs list, letter preview, résumé checklist and model picker fixes from the e2e round ([#1386](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1386)) ([ef622c3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ef622c3b94b2b828fa234721b4e0051431cd2cc3)), closes [#1357](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1357) [#1362](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1362) [#1363](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1363) [#1364](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1364) [#1368](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1368)
* **desktop:** jobs search clear, split-view focus, narrow headers, dashboard counts and small ux gaps ([#1401](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1401)) ([590013a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/590013a6fc234739c8f5418b41c3b0c40c0b4f68)), closes [#1394](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1394) [#1394](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1394) [#1394](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1394) [#1395](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1395) [#1395](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1395) [#1397](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1397) [#1394](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1394) [#1395](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1395) [#1397](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1397)
* **desktop:** referral, monitoring, settings search and copy polish from the e2e round ([#1387](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1387)) ([8f5518f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8f5518fa1de526697d6bedba81738ee310dd9be4)), closes [#1361](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1361) [#1366](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1366) [#1367](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1367) [#1365](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1365)
* **extension:** refuse article and company pages on import and refresh the panel on status changes ([#1415](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1415)) ([9d66ed8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9d66ed8ba3a582d53ba8bfb804f33eaadfcc60f3)), closes [#1408](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1408) [#1410](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1410)
* **extension:** refuse non-job pages on import, surface stalled answer drafts, and sync the side panel with saved status ([#1404](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1404)) ([563d446](https://github.com/saeedkolivand/ai-job-hunter-app/commit/563d44611212ad2e38e2d52746bfe865ef575241)), closes [#1399](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1399)
* **extension:** show the auto-save notice only on its own tab and count skipped autofill fields ([#1385](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1385)) ([c4813aa](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c4813aafdd863e041f8d5f307aa1b89dd101a69a)), closes [#1369](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1369)
* keep ai generate run state alive across navigation ([#1405](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1405)) ([ad863b1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ad863b17141e3b62ca33e90322b8145922e67e90)), closes [#1396](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1396)
* name the company and keep only the ad body on greenhouse page imports ([#1414](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1414)) ([7a73d05](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7a73d053807a9c64482c6878a7a3a4718be8b33c)), closes [#1409](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1409)
* **pipeline:** fall back to keyword must-haves and warn when the job analysis stays empty ([#1403](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1403)) ([22d7e24](https://github.com/saeedkolivand/ai-job-hunter-app/commit/22d7e241b2ecf03de16439a94e815a1978e64b7d)), closes [#1392](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1392)
* **pipeline:** send the user's reasoning effort on the staged résumé run ([#1383](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1383)) ([6453654](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6453654c4076316eb74db799be0ef64b5b81017e)), closes [#1370](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1370) [#1381](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1381)
* prefer the full posting body over thin json-ld and tidy export names ([#1407](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1407)) ([dcb931e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dcb931effca447ed33b06dc99f3f1097be3aa069)), closes [#1400](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1400) [#1398](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1398)
* **scraping:** drop the greenhouse header on extension imports and decode escaped json-ld text ([#1417](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1417)) ([8891631](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8891631274c5f8ac712e4740aaa845f2c1498be2)), closes [#1409](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1409) [#1416](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1416)
* show why a tailor run failed, add ai generate cancel, and fix narrow layouts ([#1413](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1413)) ([79b69d3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/79b69d38714dcad0e081aa53b0559a022c9c7626)), closes [#1411](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1411) [#1412](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1412)

### ⚡ Performance

* **ai:** humanize with line patches and run the résumé and letter arms together ([#1375](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1375)) ([819fa1e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/819fa1efd3dc04ff4190a38cf9e48b3df00130e0))
* **ai:** key the analyze cache on the job alone and trim unused stage output fields ([#1373](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1373)) ([0f54d01](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0f54d0145277eecf00a971641f4af04afab10132))
* **ai:** run cover-letter company research alongside strategy and draft ([#1371](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1371)) ([387a75c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/387a75ca5bcfd522771bfcd1f3bfbbd4e2fff119))
* **ai:** run the mechanical pipeline stages at the lowest reasoning tier ([#1370](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1370)) ([12af5fc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/12af5fc2b75cef6d875f9e9ab308f345c4028034)), closes [#1351](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1351)
* **ai:** stream every completion and time out on silence, not wall clock ([#1372](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1372)) ([99e825b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/99e825b92ee627b3afbda181e2ef79e7fc3176fc))
* **ai:** write the cover letter beside the résumé draft when the provider can serve both ([#1389](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1389)) ([5f24180](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5f241803726e64880d30da8ae93df083b797e0aa)), closes [#letter](https://github.com/saeedkolivand/ai-job-hunter-app/issues/letter) [#1355](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1355)

## [0.157.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.156.0...v0.157.0) (2026-10-06)

### ✨ Features

* **ai:** prompt audit — native anthropic structured output, de-dated prompts and agent config ([#1283](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1283)) ([76986bf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/76986bf37a46734f7214dcb4f0c33b56ee83be0b))

### 🐛 Bug Fixes

* **ai:** redact provider errors before they reach the model list and key test in settings ([#1347](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1347)) ([062c6c1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/062c6c19ce63724d32b3510feec7a4f0827b9096)), closes [#1341](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1341) [#1341](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1341)
* **ai:** redact upstream provider error text where it is built, and on the regenerate and embed edges ([#1349](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1349)) ([2bd3c21](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2bd3c21182a96712d673beb5d74600a595eab7ea)), closes [#1346](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1346) [#1346](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1346)
* **ai:** strip provider keys verbatim at the completer and embed seams, and redact header-style key echoes ([#1350](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1350)) ([0139d5c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0139d5c7461622cc3a2dece66bec4a443fc6047d)), closes [#1348](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1348) [#1348](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1348)
* **cli-agents:** detect npm-installed CLIs and list opencode models on windows ([#1294](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1294)) ([4aa192f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4aa192ff537d4a996f6d2a665c94eb68d06210b0)), closes [#1292](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1292) [#1293](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1293) [#1288](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1288) [#1291](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1291) [#1292](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1292)
* **desktop:** log the error class, not the raw error, when header seeding or metadata extraction fails ([#1344](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1344)) ([333c2ad](https://github.com/saeedkolivand/ai-job-hunter-app/commit/333c2ad02b0ff65506ef38b4bff6b2e83839ff1d)), closes [#1342](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1342)
* **extension:** gate bridge verbs on authentication, pin the handshake transport, accept popup requests only from extension pages ([#1345](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1345)) ([9cd2fb5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9cd2fb5bc304ed258498033e61b78517a95b26a5)), closes [#1331](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1331) [#1331](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1331)
* unbreak the build and ship an appimage any user can start ([#1324](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1324)) ([1102f91](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1102f91dcd2024e7741feb8a13c5c3015bf1a476)), closes [#1301](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1301) [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280) [tauri-apps/tauri#16155](https://github.com/tauri-apps/tauri/issues/16155)

### 🎨 UI/UX

* **landing:** show every store's count on its download button ([#1290](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1290)) ([9904b31](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9904b31ae280902961dd82041db38309b2aa5e0b))

### ♻️ Refactors

* **agent-call:** split agent_call and agent_read into modules under 300 lines ([#1286](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1286)) ([56972bb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/56972bb1ad7075be90107123a61ce49bb7687963)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280) [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280) [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **agent-cli:** split agent_cli into modules under 300 lines ([#1285](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1285)) ([177c12e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/177c12e4c039ea42820c204384c483611355dce3)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **ai-provider:** split the cli agent layer into modules under 300 code lines ([#1306](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1306)) ([a4463fb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a4463fbda07627b6188bd707ab50e85288e973e2)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **ai-provider:** split the provider adapters into modules under 300 code lines ([#1297](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1297)) ([42b1bb9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/42b1bb9013c0d284304e2bda4e6af2c54c58986f)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **ai-provider:** split the shared provider layer into modules under 300 code lines ([#1304](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1304)) ([cd7eb5d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cd7eb5d206cbd2669eec632d6f23aee5529ee83e)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **applications:** split applications/ and ai_generations/ under 300 code lines ([#1314](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1314)) ([de5ce7c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/de5ce7cdebbb4857f63a2bb2bfc050d649492b64)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **autopilot:** split the autopilot family under 300 code lines ([#1315](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1315)) ([89af8b5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/89af8b5c6e1e682c16b67ed89598430b5deef136))
* **commands:** split match_resume, ai, applications, scrape and lib.rs under 300 code lines ([#1316](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1316)) ([2eb3b06](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2eb3b06ff5fad3983913ac427e7b69f7e12c9fc1)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **commands:** split the remaining command modules under 300 code lines ([#1319](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1319)) ([a8c6ebc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a8c6ebc9dad2a84808b045b9857406c57e84f197)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **desktop:** bring generation, settings and ai-generate under 300 code lines ([#1335](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1335)) ([09c3eae](https://github.com/saeedkolivand/ai-job-hunter-app/commit/09c3eae4da0a17b1b78f1af399596ff8453b9c64)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **desktop:** bring shared renderer code and small features under 300 code lines ([#1333](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1333)) ([f22e124](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f22e124f46ab6fdd5963f656e5a0b8fccbfa9bcf)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **desktop:** bring the applications and autopilot features under 300 code lines ([#1334](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1334)) ([83aeede](https://github.com/saeedkolivand/ai-job-hunter-app/commit/83aeeded4c7fb1b4e9e54ebde32f8a27a6ecb3ed)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **desktop:** bring the documents feature under 300 code lines per file ([#1336](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1336)) ([23f8367](https://github.com/saeedkolivand/ai-job-hunter-app/commit/23f8367d799ca2ddac3c54de36f3f0dcd0816d15)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **desktop:** bring the jobs feature under 300 code lines per file ([#1332](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1332)) ([06de5fa](https://github.com/saeedkolivand/ai-job-hunter-app/commit/06de5faaeaf8d40ac88e77889f3a9d9d40ee67e8)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **documents:** split documents/ into modules under 300 code lines ([#1313](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1313)) ([7a7386f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7a7386f85443f7d14aeaa993e9094a7a8b5f3bd9))
* **email-watch:** split email_watch/ and extraction/ under 300 code lines ([#1312](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1312)) ([7da8219](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7da82191fbbe21ba7785b143784fd27e2dcb939c))
* **export:** split docx, parser, templates, pdf and model_docx under 300 code lines ([#1310](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1310)) ([ccfc91f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ccfc91f423e3495e899c17315fa72544ae40932f)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **export:** split the typst engine into modules under 300 code lines ([#1309](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1309)) ([4a5c030](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4a5c0307a58eb29999dcfd0a49c2991623fa1e10)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **extension-bridge:** split and shrink the answer/assist family ([#1287](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1287)) ([ec6ea39](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ec6ea39cf94549a5e796ba36e327c0e94a86a718)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **extension-bridge:** split the bridge core into modules under 300 lines ([#1288](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1288)) ([ad0edc4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ad0edc4f55450e50b181124a89e332d9b5a87745)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280) [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **extension:** bring the remaining extension files under 300 code lines ([#1330](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1330)) ([f931e4c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f931e4c107711c8eaee1e3f12c4418b136df12af)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **extension:** split the background worker into per-gesture modules under 300 lines ([#1328](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1328)) ([ca6d073](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ca6d073c20829088d196995aa224590d93fe0561)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **extension:** split the bridge client into per-concern modules under 300 lines ([#1329](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1329)) ([85482e8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/85482e8cef810cac0b8b611deb9b40e5faa2d11d)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **landing:** split the architecture map, agent fleet and tech radar tables under 300 code lines ([#1337](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1337)) ([4c4279d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4c4279deab11ef2c363dd0036f9dfe6b10d7761d)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **model:** split the document model, locale and text modules under 300 code lines ([#1318](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1318)) ([721944e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/721944effac5daa164d943d41edb287799902103)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **pipeline:** split the pipeline core into modules under 300 code lines ([#1307](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1307)) ([455ba14](https://github.com/saeedkolivand/ai-job-hunter-app/commit/455ba14de0ff7b409adc333ee57c6d6c50ca89fe)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **pipeline:** split the resume pipeline into modules under 300 code lines ([#1308](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1308)) ([cf816f5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cf816f592825385569200bc6ff6b4dbbf2fc5467)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **platform:** split platform and shell infra, emptying the r8 baselines ([#1320](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1320)) ([d9557b0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d9557b017bfb8f3296863f2ffbf36e53249df3b5)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **prompts:** bring locale tables, links and the over-cap prompt suites under 300 code lines ([#1340](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1340)) ([2ff86de](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2ff86def6ba062923330309cbdb73564db187b7b)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **scraping:** split the job-board scrapers into modules under 300 code lines ([#1296](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1296)) ([3ddc41f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3ddc41fb9190bbc47245fa30fafe1a78576d91ae)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **scraping:** split the scraping core into modules under 300 code lines ([#1295](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1295)) ([555beb3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/555beb359433e6d323aae4c1d0eff18f9131802f)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **shared:** bring the shared contracts and codegen scripts under 300 code lines ([#1339](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1339)) ([15ad9dd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/15ad9dd0cc20231401419c39d647e0001f9bd97b)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **stores:** split the user data stores under 300 code lines ([#1317](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1317)) ([b857913](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b85791312fce94ec15fd78f2ee4351761862cc09)), closes [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280)
* **ui:** bring the design system's over-cap files under 300 code lines ([#1338](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1338)) ([058745e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/058745e8aabccb3306f0ed6ef7e639844f6b18c9)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323) [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* **validate:** split validate/ into modules under 300 code lines ([#1311](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1311)) ([54dee32](https://github.com/saeedkolivand/ai-job-hunter-app/commit/54dee32722b5d93968d590040ae5d83afe4621c0))

### 📚 Documentation

* repoint docs and code comments at the files the ts split moved ([#1343](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1343)) ([2a57841](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2a57841e7ae2cc4186eb09c7b98188e8cd327c99)), closes [#1323](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1323)
* sync file and module pointers after the [#1280](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1280) split ([#1322](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1322)) ([b93121f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b93121fe2b41b8291ae877ea4d2a97db0cb2a548)), closes [1284-#1320](https://github.com/saeedkolivand/1284-/issues/1320)

## [0.156.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.155.1...v0.156.0) (2026-09-24)

### ✨ Features

* **ai:** opencode, cursor and qwen code as cli-agent providers ([#1275](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1275)) ([dc3556b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dc3556bb941f5957848004f14a4fe4f033a974e3)), closes [#1272](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1272) [#1272](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1272) [#1272](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1272)
* **updater:** back up user data before installing an update ([#1279](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1279)) ([14be1f0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/14be1f08d555d6d47d3ca53103fee98ce7b83e92)), closes [#1276](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1276) [#1278](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1278) [#1278](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1278)

### 🐛 Bug Fixes

* **data:** write json stores atomically and never overwrite a corrupt autopilots file ([#1276](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1276)) ([ae11891](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ae118911f35631beec7e21409a21b6a90846479d)), closes [#775](https://github.com/saeedkolivand/ai-job-hunter-app/issues/775) [#1274](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1274) [#1274](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1274) [#1274](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1274) [#1274](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1274) [#1274](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1274)

### ⚡ Performance

* **ai:** isolate cli-agent calls from user config, schema-constrain claude code ([#1273](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1273)) ([f4a5f35](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f4a5f35ae087832b0a6d18be6774f649aad2f048)), closes [#1271](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1271)
* **autopilot:** keep only the 500 newest found jobs per autopilot ([#1282](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1282)) ([da93b1f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/da93b1f5efaf1cd771e09582fc3028dd06c66b3a)), closes [#1277](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1277) [#1277](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1277)
* **autopilot:** store found jobs in sqlite instead of rewriting them into autopilots.json ([#1281](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1281)) ([65dfb7a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65dfb7a3c75b9be76fc5724cb948fdc7f67e266e)), closes [#1277](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1277) [#1277](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1277)
* **pipeline:** make match_evidence deterministic, with no provider call ([#1270](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1270)) ([c42211c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c42211c7c4d50c2f5970e4ea8a58fbec6353cc39)), closes [#1269](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1269)

## [0.155.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.155.0...v0.155.1) (2026-09-23)

### 🐛 Bug Fixes

* **extension:** run the pairing handshake when a token is saved on an open socket ([#1268](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1268)) ([fe942ff](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fe942ffab4f4ef53eaef0ebf684bb2c38098d431)), closes [#1267](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1267)

## [0.155.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.154.0...v0.155.0) (2026-09-23)

### ✨ Features

* **settings:** give the browser extension its own nav section ([#1253](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1253)) ([fce2463](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fce24632a740741f5a9d90722d082b1a6f17652c))

### 🐛 Bug Fixes

* **bridge:** match a tracked job by posting identity when applied.check misses ([#1242](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1242)) ([c872207](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c8722079dbf926289b24e48dc733b3a9b093ec82)), closes [#1214](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1214)
* **deeplink:** accept the trailing slash windows adds to job deep links ([#1241](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1241)) ([ba0f8b5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ba0f8b5795e3b2a1baf9c42a771cccba7667aa0d)), closes [#1237](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1237)
* **extension:** abandon a cancelled grounding step instead of paying for it ([#1257](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1257)) ([d59cd03](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d59cd036d0a601ca68889b9a1b4ef63b35842d09))
* **extension:** act on the requesting window's tab, not the last-focused one ([#1244](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1244)) ([c4c268a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c4c268a78e68efc6f7c23314349f67626ab53d72)), closes [#1215](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1215)
* **extension:** attach to the résumé field when a cover letter sits beside it ([#1254](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1254)) ([fed7297](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fed7297549a24047d0afbf6ed9e7b5d88e83ac61))
* **extension:** clear a stale fit badge, read trailing-currency salaries, drop junk chips ([#1247](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1247)) ([9aa17ab](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9aa17ab1b86bba99865965b5d6240740d26416b5))
* **extension:** escalate bridge backoff after a failed handshake ([#1245](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1245)) ([cc05ec0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cc05ec0d414bc581f7985edcfdc0ea001aea3b84))
* **extension:** keep accepted answers writable, honour instructions, stop cancelled spend ([#1251](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1251)) ([9bd91fe](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9bd91fefa972b854cd187e0db19b1b1fd16055ec))
* **extension:** make the panel's trust and confirmation states honest ([#1248](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1248)) ([27a6793](https://github.com/saeedkolivand/ai-job-hunter-app/commit/27a679358ee722b1dd80d17c7e7874cb2d9126c7))
* **extension:** never treat an unnamed page as consent to fill ([#1255](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1255)) ([5e27be3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5e27be3c4880a923147e9736d5e32836740fb049))
* **extension:** recognise the embedded board, not just any third-party frame ([#1256](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1256)) ([5bd90be](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5bd90be1510f1c236850728fb495747c41afac43))
* **extension:** stop import claiming success it did not earn ([#1252](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1252)) ([4d3244b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4d3244b3c1770e8855b50651893548a4da914aa5))
* **extension:** stop offering x/twitter fields as questions, correct two misleading messages ([#1243](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1243)) ([0516a4d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0516a4dc81fa4231229ec10bdad37406081cf429)), closes [#1218](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1218) [#1219](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1219) [#1226](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1226)
* **extension:** stop stale stamps, fences and settings reaching the user ([#1250](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1250)) ([51830a7](https://github.com/saeedkolivand/ai-job-hunter-app/commit/51830a78f4bb48997d166236d7428342edd38c96))
* **extension:** tell a dead api key apart from a retriable draft failure ([#1246](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1246)) ([c92785b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c92785b43daae7293043e38db952ff50efb36e20))
* **settings:** stop reporting a sleeping extension as not connected ([#1264](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1264)) ([5068d1e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5068d1eefaec09ff7bda641fff74e9f0c8fd0601))

### 📚 Documentation

* **extension:** record the prep tab and answer capture on submit ([f09d55a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f09d55a1e9121887899a62ab6dc7d09764a67f4d)), closes [#1209](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1209)

## [0.154.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.153.2...v0.154.0) (2026-09-16)

### ✨ Features

* **extension:** Check-fit on the page — fit badge, results stamps, salary facts ([#1205](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1205)) ([dbb36fe](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dbb36fe20af0d7fac23e4dd0725c6f5360a497d0))
* **extension:** documents into ATS — résumé attach, cover-letter paste, deep links, copy fallback ([#1204](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1204)) ([c594051](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c5940511bbdef8704b64c30739f53311cfdc09fe))
* **extension:** Prep tab and saving the answers you typed at submit ([#1209](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1209)) ([6d95b6b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6d95b6bbcb1a5c66b10f6807b08113d19a5045c8))
* **extension:** read-only agent tier + live settings switches (ADR-050) ([#1203](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1203)) ([dd5b0d9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dd5b0d9081c41905a70ab558d1668afc8f7219a5))

### 🐛 Bug Fixes

* **release:** create the xdg data dir before msstore runs; surface the snap store listing ([#1198](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1198)) ([fee1e5e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fee1e5e2a806feb6552154399383e386c303f4bd)), closes [microsoft/msstore-cli#181](https://github.com/microsoft/msstore-cli/issues/181)

### 🎨 UI/UX

* **extension:** notebook redesign shell — launcher popup, tabbed panel, settings page ([#1201](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1201)) ([c9c9384](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c9c93848a2489844323ed6e7427072072854645a))

## [0.153.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.153.1...v0.153.2) (2026-09-10)

### 🐛 Bug Fixes

* **ci:** pre-install missing gnome-42-2204-sdk build-snap for snap pack ([ab3bc7e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ab3bc7e515eacafe0d28b80cffa6748c848323f6))
* **ci:** pre-install snap build-snaps individually with independent retries ([5937667](https://github.com/saeedkolivand/ai-job-hunter-app/commit/59376675afcb4a96d69d57b04950d10999286498))
* **desktop:** pin autostart app_name to kebab-case slug ([89d84df](https://github.com/saeedkolivand/ai-job-hunter-app/commit/89d84df1ca998a1a69f6136df0b706f2f78f2cf3))
* **release:** fix root ownership before snapcraft pack ([b3d9931](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b3d9931e7cff083d3362801179e785d0ee90227d))
* **release:** pack the snap in destructive mode ([a18ec6d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a18ec6dccaf9b0b9dffce9619ea9891483ce683f))
* **release:** retry snapcraft pack on transient build-snap install failures ([cabd8e8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cabd8e86db7a749238a850f19e1eb91ce23b2570))

## [0.153.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.153.0...v0.153.1) (2026-09-10)

### 🐛 Bug Fixes

* **release:** bootstrap a keyring for msstore-cli on the headless runner ([99df738](https://github.com/saeedkolivand/ai-job-hunter-app/commit/99df738260e338333887873fe016ba1fc1352580))
* **release:** decode msstore-cli's utf-16le checksum file before verifying ([5c08bd0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5c08bd08edfaa234f165eee5223726b345180d25))
* **release:** pin xdg_data_home so msstore-cli's config path is stable ([ab1eda8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ab1eda86a6a6837be8cc0befadf785a7fa48dbff))

## [0.153.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.152.0...v0.153.0) (2026-09-10)

### ✨ Features

* **release:** automate microsoft store submission via msstore cli ([#1193](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1193)) ([22b2175](https://github.com/saeedkolivand/ai-job-hunter-app/commit/22b21751377c9f20b9ec59c2a19d1a7078794fd6))
* **release:** remove flatpak distribution, add standalone msstore re-run ([#1195](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1195)) ([44828c9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/44828c9457f35fe3283b8c8f0a56cecd405973b3))

### 🐛 Bug Fixes

* **release:** correct flathub app id and two linter-blocking manifest bugs ([#1194](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1194)) ([728c1ce](https://github.com/saeedkolivand/ai-job-hunter-app/commit/728c1ce8d9a8589b73ef2ac2d3887505e034595c))

## [0.152.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.151.0...v0.152.0) (2026-09-09)

### ✨ Features

* **landing:** link the microsoft store from the download page and release notes ([#1189](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1189)) ([f0c0063](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f0c00630e18431411c0e61e78c85dde1d452d01f)), closes [#1188](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1188)

### 🐛 Bug Fixes

* **ai:** parse current codex exec events and stop pinning a stale codex model list ([#1187](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1187)) ([be47baa](https://github.com/saeedkolivand/ai-job-hunter-app/commit/be47baaeaf54f9e8c98f909b74f39e29a7aeb070)), closes [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185) [#1185](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1185)

### 📚 Documentation

* **adr:** record the loopback http transport, resources and prompts ([#1186](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1186)) ([f398fcf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f398fcf5489c3e042ea1c34333b64f408b9a6ef0)), closes [#1184](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1184) [#1173](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1173) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146)

## [0.151.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.150.0...v0.151.0) (2026-09-09)

### ✨ Features

* **agent:** photo-safe read tier, mcp polish, loopback http transport, resources and prompts ([#1184](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1184)) ([f93dc91](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f93dc916c268b04bac48d04558ed64bf133b03f6)), closes [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1173](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1173) [#1173](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1173) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146)

### 🐛 Bug Fixes

* **agent:** generated command catalogue, argument validation and one refusal contract ([#1183](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1183)) ([2be3769](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2be376971d60a0859d73af47d6e499d51ab80fe2)), closes [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [1158/#1160](https://github.com/1158/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1154](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1154) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1154](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1154) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1154](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1154) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1154](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1154) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1158](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1158) [#1160](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1160) [#1155](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1155) [#1151](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1151) [#1154](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1154) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1162](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1162) [#1157](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1157) [#1163](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1163) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1182](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1182)
* **agent:** honest policy rows, job identity by board id, and a usable found-jobs read ([#1182](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1182)) ([7777b9d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7777b9d487cd9e8d90a9d4bf9d6f8d5bd91488c2)), closes [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [pre-#1167](https://github.com/saeedkolivand/pre-/issues/1167) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1146](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1146) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1171](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1171) [#1181](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1181) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1181](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1181) [#1180](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1180) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1164](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1164) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1170](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1170) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1169](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1169) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1165](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1165) [#1115](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1115) [1167/#1168](https://github.com/1167/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1168](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1168) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167) [#1166](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1166) [#1167](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1167)
* **commands:** label the health model probe and make the spend summary complete ([#1178](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1178)) ([607c995](https://github.com/saeedkolivand/ai-job-hunter-app/commit/607c995c2121f5bb4a80cf6311fb2db9d290fd5b)), closes [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161) [#1159](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1159) [#1161](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1161)

### 🎨 UI/UX

* **settings:** offer a generic mcpservers snippet and say any mcp client can connect ([#1175](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1175)) ([66a61de](https://github.com/saeedkolivand/ai-job-hunter-app/commit/66a61de0e2dc5a96dd4ad9189cc3570ac500cc73)), closes [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172) [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172) [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172) [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172) [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172)
* **settings:** say the app must stay open and repeat the transcript note on the agent card ([#1174](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1174)) ([d3b874a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d3b874a563d96444efb24d8f1c9a9518b099bc08)), closes [#1156](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1156) [#1156](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1156) [#1156](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1156) [#1156](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1156) [#1156](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1156)

### 📚 Documentation

* **settings:** drop vs code from the mcpservers roster and refresh two-snippet comments ([#1176](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1176)) ([18fefdf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/18fefdf97390126f6131e4a2cf424274f418a918)), closes [#1172](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1172)

## [0.150.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.149.0...v0.150.0) (2026-09-08)

### ✨ Features

* help chat bridges paraphrases, names the page on a miss and answers six more questions ([#1145](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1145)) ([9440d7e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9440d7edd2ceb00c9813906a40afd52e6d791f98))

### 🐛 Bug Fixes

* mcp contract, validation, fencing and the numbers a client reads ([#1150](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1150)) ([552362a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/552362a96c903b2d185450a04ecb982dc6b26d68)), closes [#1139](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1139) [#1142](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1142) [#1128](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1128) [#1130](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1130) [#1132](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1132) [#1129](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1129) [#1134](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1134) [#1137](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1137) [#1140](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1140) [#1129](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1129) [#1143](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1143) [#1144](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1144)
* mcp result caps, paging, base64 exports and safe preference writes ([#1152](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1152)) ([ec1a517](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ec1a517b151e9fcc3748c0abc2be31e079199503)), closes [#1133](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1133) [#1135](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1135) [#1136](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1136) [#1138](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1138)
* **prefs:** merge and write under one lock, and clear the country with its location ([#1153](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1153)) ([8abc6a1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8abc6a1022d67af90e3b138f018b3511d0ff042c))
* vitest lockstep pin, firefox add-on links and a conventionalcommits dependabot ignore ([#1126](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1126)) ([eb1d85b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/eb1d85b1108abd04739e38f0517a3d87b03b3828)), closes [#1124](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1124)

## [0.149.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.148.0...v0.149.0) (2026-09-07)

### ✨ Features

* add the terms of use page and link it from onboarding ([#1120](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1120)) ([97e10bd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/97e10bddca3923acc093aa077861c2b3753ee2fa))
* apache-2.0 relicense, extension store auto-submission and a microsoft store msix flavour ([#1119](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1119)) ([94400be](https://github.com/saeedkolivand/ai-job-hunter-app/commit/94400be3a7b6c2dddb101a441230e0471f1953c4)), closes [#1118](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1118)
* give the extension side panel connection-status awareness ([#1116](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1116)) ([1bfe935](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1bfe9353cc934e0151be2ed48fd8201bfc001b64))
* LinkedIn description enrichment + paginated found-jobs MCP resource ([#1117](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1117)) ([e5f4163](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e5f41630b1898a1a2f244607f29fabb4d245b8e1)), closes [#1115](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1115) [#1115](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1115)

## [0.148.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.147.0...v0.148.0) (2026-09-05)

### ✨ Features

* bring Import/Check fit/Fill form/Save answers into the side panel ([#1113](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1113)) ([cca2e4e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cca2e4e82fe409f0a7eed2f3eeaed66609aca462))

### 🐛 Bug Fixes

* make tray pause/resume-all autopilots actually work ([#1112](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1112)) ([8a289ef](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8a289ef2b70c7e44b234c74ffd86fd5060891416))

### 🎨 UI/UX

* rename the open-panel control to "Open AI Job Hunter answer tool" ([#1111](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1111)) ([12446c0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/12446c07df2c90c53418e73c3658d3526dca33e6)), closes [#btn-open-panel](https://github.com/saeedkolivand/ai-job-hunter-app/issues/btn-open-panel)

## [0.147.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.146.2...v0.147.0) (2026-09-04)

### ✨ Features

* open the answer panel from a plain right-click on the page ([#1110](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1110)) ([be7ec50](https://github.com/saeedkolivand/ai-job-hunter-app/commit/be7ec50bfb10b8a10589fa1a51b16c5f5a09e3d6))

## [0.146.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.146.1...v0.146.2) (2026-09-04)

### 🐛 Bug Fixes

* posting score, trust and agent-cli addressing integrity ([#1104](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1104)-[#1107](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1107)) ([#1109](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1109)) ([84ef96d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/84ef96d377a5d83ca632261fc8f5285744869b13))

## [0.146.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.146.0...v0.146.1) (2026-09-04)

### 🐛 Bug Fixes

* extension answer tools capture script and reasoning-aware draft budget ([#1103](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1103)) ([1034ca5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1034ca546f21556c211fad54e7370d18a5cca7b0))
* give extension answer tools a side panel; fix the inline rewrite popover ([#1108](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1108)) ([57be898](https://github.com/saeedkolivand/ai-job-hunter-app/commit/57be8988d8496a4ee79456a40b284c1565b4acbf)), closes [#1103](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1103)

## [0.146.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.145.2...v0.146.0) (2026-09-03)

### ✨ Features

* help chat, a11y lint over the design system, orphan copy cleanup and the mcp residuals ([#1101](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1101)) ([0c14e8f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0c14e8f15a38f4ced0a5f3bf5a9f5c96cfcb3702))
* hybrid search over the live postings cache ([#1090](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1090)) ([a27d89d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a27d89da76e2edf8921b3eac28448cda636ba173)), closes [#1087](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1087)
* mcp stdio server mode for the agent cli ([#1092](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1092)) ([44fd17d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/44fd17dde4ad2dbe8e5719db52b84fda02f51475)), closes [#1091](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1091)
* per-language help retrieval with cancellation, agent cli settings card, cross-os mcp smoke ([#1102](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1102)) ([f5fa164](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f5fa164d0bd9d5386a1b6c40ae1819dbfaa1be0e))
* persistent next-step tile on the dashboard ([#1095](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1095)) ([9867c06](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9867c060fc97e67c1df9662efa27b0295fe2d734))
* searchable help page over a corrected, feature-grouped corpus ([#1094](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1094)) ([ad6fa2f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ad6fa2f24f083daad9b18aa95af516933ad31b51))

### 📚 Documentation

* make the ai rigour visible where a reviewer actually reads ([#1091](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1091)) ([c01e7ea](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c01e7eaf7a81cbc801498ee40ce1480f6e56924d))
* record the live client handshakes in adr-040 ([#1093](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1093)) ([e98b942](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e98b9421792337c4f0d5382af97e9b5a4bb7c4f1))

## [0.145.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.145.1...v0.145.2) (2026-09-01)

### 🐛 Bug Fixes

* move the nsis installMode guard inside the hook macros ([#1089](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1089)) ([f336aee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f336aee29da2093700de054c75e2dbed99bef6c5)), closes [#1088](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1088)

## [0.145.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.145.0...v0.145.1) (2026-09-01)

### 🐛 Bug Fixes

* make the agent CLI reachable after an install or update ([#1088](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1088)) ([f651032](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f65103265f63cbe18143710d4448bd0c41d95007))

## [0.145.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.144.0...v0.145.0) (2026-09-01)

### ✨ Features

* agent-facing CLI so an AI agent can drive the app ([#1085](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1085)) ([93b09cd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/93b09cd68ad2e746dfff944378e91096adc0bd67)), closes [#1084](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1084) [#1084](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1084)
* generic command dispatch for the agent CLI, read effects first ([#1087](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1087)) ([38b990d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/38b990d0e9491845313946ad7de304e8a492d15c))

### 📚 Documentation

* record the agent surface decisions and sharpen its vocabulary ([#1086](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1086)) ([81cc8dd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/81cc8dd7245c7f4afd381b10f215c9021b4f8937)), closes [#1085](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1085)

## [0.144.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.143.1...v0.144.0) (2026-08-27)

### ✨ Features

* **autopilot:** surface the strongest jobs across every autopilot in one place ([#1083](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1083)) ([9bfb174](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9bfb174a8d3daa84004183988c0463f46cb0f669))

## [0.143.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.143.0...v0.143.1) (2026-08-24)

### 🐛 Bug Fixes

* **pipeline:** stop a cover-letter-only run from generating a résumé ([#1078](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1078)) ([f2f2836](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f2f28361247a3e57d5ff49d04909bd085e6043c8))

## [0.143.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.142.1...v0.143.0) (2026-08-22)

### ✨ Features

* filter jobs by remote, hybrid and on-site ([#1076](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1076)) ([6c6019c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6c6019cf665c992b23aebef497741b739d0404bb)), closes [#614](https://github.com/saeedkolivand/ai-job-hunter-app/issues/614)

## [0.142.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.142.0...v0.142.1) (2026-08-22)

### 🐛 Bug Fixes

* **scraping:** send the requested location to freehire ([#1075](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1075)) ([fc33966](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fc339661d47229b12f5699d97933470e47d96c24))

## [0.142.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.141.2...v0.142.0) (2026-08-22)

### ✨ Features

* **scraping:** make freehire its own selectable board ([#1074](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1074)) ([1d70c49](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1d70c491c3f327d84da5a81059a65da4689ad1d3))

## [0.141.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.141.1...v0.141.2) (2026-08-22)

### 🐛 Bug Fixes

* make letter-spaced headings, plain-text links and placeholder sections behave ([#1073](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1073)) ([52830b0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/52830b0c29885830bf7942af38865530167dba94))

## [0.141.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.141.0...v0.141.1) (2026-08-22)

### 🐛 Bug Fixes

* **export:** render projects from resumes imported as pdf or docx ([#1072](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1072)) ([c2df7bf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c2df7bf6ea04914c8981ccf1961f4457a44ab228))

## [0.141.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.140.0...v0.141.0) (2026-08-21)

### ✨ Features

* **export:** render projects as bold name, technologies meta line, description ([#1071](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1071)) ([1ff8aa3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1ff8aa3bb9c770b0bb74540833469f38cf314598))

## [0.140.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.139.3...v0.140.0) (2026-08-21)

### ✨ Features

* **landing:** ask for support on the download page, in the page's own voice ([#1064](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1064)) ([ee59589](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ee595899e2bfc689a945f1297f9b3a83dd5d4196))
* **landing:** show real per-platform download counts on the download buttons ([#1068](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1068)) ([3971a8d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3971a8d7b5a115b5aef37238f2aaf797a326243d))
* put the growth charts on the home page, and stop the repo doubling yearly ([#1065](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1065)) ([2554382](https://github.com/saeedkolivand/ai-job-hunter-app/commit/25543821feda49c332fa0f73c6fdd1773db6c2db)), closes [#1063](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1063) [#0a0c11](https://github.com/saeedkolivand/ai-job-hunter-app/issues/0a0c11) [#0a0c11](https://github.com/saeedkolivand/ai-job-hunter-app/issues/0a0c11) [#b9c4d4](https://github.com/saeedkolivand/ai-job-hunter-app/issues/b9c4d4) [#6b6459](https://github.com/saeedkolivand/ai-job-hunter-app/issues/6b6459) [#0a0c11](https://github.com/saeedkolivand/ai-job-hunter-app/issues/0a0c11) [#ece2cf](https://github.com/saeedkolivand/ai-job-hunter-app/issues/ece2cf)
* surface the match score on the résumé, and self-host the growth charts ([#1063](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1063)) ([86b3366](https://github.com/saeedkolivand/ai-job-hunter-app/commit/86b3366ad638a1a66507e5e84468eff6e0f3397d)), closes [#1056](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1056)

### 🐛 Bug Fixes

* **ci:** publish downloads-by-platform.json, and stop it from blocking deploys ([#1069](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1069)) ([666ea7b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/666ea7bc1edf86cf2e2d411737a67c09ee908484)), closes [#1068](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1068)

### 📚 Documentation

* repair the citations the history rewrite broke, and stop citing shas ([#1070](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1070)) ([b3132ba](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b3132bac923d0ffa46f190c1ae939ff2f360fc41)), closes [#709](https://github.com/saeedkolivand/ai-job-hunter-app/issues/709) [#313](https://github.com/saeedkolivand/ai-job-hunter-app/issues/313)
* replace three extrapolated git-history figures with a measured one ([#1067](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1067)) ([ee9ca54](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ee9ca540fef9427b4d38d2836ea85996038373af))

## [0.139.3](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.139.2...v0.139.3) (2026-08-20)

### 🐛 Bug Fixes

* **export:** give résumé entries the hierarchy they were never structured for ([#1061](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1061)) ([21a74ee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/21a74eea65b6e2d67e701f1fe5dae0629d7b0f6d))
* **match:** score non-english postings honestly, and let the score tab run semantic ([#1060](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1060)) ([b7764dd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b7764dda472b50b7f6c4d408d7935b4c6461d27e)), closes [#1051](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1051)

### 📚 Documentation

* make the thin-pointer rule reach the agent that writes docs ([#1062](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1062)) ([974cd14](https://github.com/saeedkolivand/ai-job-hunter-app/commit/974cd143591c8dfaf983a32e7c7dd7e7768b7ddf))

## [0.139.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.139.1...v0.139.2) (2026-08-20)

### 🐛 Bug Fixes

* **documents:** score the saved résumé the score tab promises ([#1059](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1059)) ([cbc0dc1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cbc0dc1dc1ac6c278995ff5eede7dca8eb9c3079)), closes [#1057](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1057)

## [0.139.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.139.0...v0.139.1) (2026-08-20)

### 🐛 Bug Fixes

* make the v0.139.0 score tab actually score, and stop embeds timing out under load ([#1057](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1057)) ([0c5d4c0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0c5d4c00c1e3da030e20e8c817f69eaa37a086ca)), closes [#950](https://github.com/saeedkolivand/ai-job-hunter-app/issues/950)

## [0.139.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.138.1...v0.139.0) (2026-08-20)

### ✨ Features

* job-ad score surfaces, and email tracking v2 with opt-in auto-write ([#1056](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1056)) ([74a54b4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/74a54b44c9c6ffa29d0890fdd2593012239ae742))

### 🐛 Bug Fixes

* **landing:** stop the a11y page minting phantom numeric urls ([#1055](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1055)) ([5a79bc2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5a79bc261e162090c002ab9869fb468e890cc8f8))

## [0.138.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.138.0...v0.138.1) (2026-08-19)

### 🐛 Bug Fixes

* **ats:** stop false date-context criticals, and route translation through the active provider ([#1051](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1051)) ([e76a8b3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e76a8b33031a63c4cd65dc145daaa2436693c2c9))

## [0.138.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.137.1...v0.138.0) (2026-08-19)

### ✨ Features

* make the egress inventory testable, and close two holes found doing it ([#1005](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1005)) ([6e238c2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6e238c2d4dbfa970227dc3ad0fc69b56cf932fed)), closes [#1000](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1000)
* **match:** report hard constraints beside the score instead of blending them into it ([#1023](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1023)) ([65aec88](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65aec8802e02047a55f3d1b0ab39890fa7d39db4))
* **scraping:** add freehire as the aggregator's keyless tier ([#1008](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1008)) ([caacf50](https://github.com/saeedkolivand/ai-job-hunter-app/commit/caacf506c1791a958dec0924107c61e9a4560f50))
* **scraping:** remember which boards actually work between runs ([#1027](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1027)) ([98131a9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/98131a97eba622777167ffd64265a0330a4ee53a))
* **validate:** catch invented tenure, certifications and education ([#1024](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1024)) ([26bf195](https://github.com/saeedkolivand/ai-job-hunter-app/commit/26bf195ef28953147e8fdb18f487298141b22478)), closes [#1004](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1004)

### 🐛 Bug Fixes

* **autopilot:** jitter scheduled runs so default installs stop herding ([#1018](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1018)) ([23ceaac](https://github.com/saeedkolivand/ai-job-hunter-app/commit/23ceaac7cc7a1976bcdc29d3fd0895e2c06bf831))
* **autopilot:** keep a run in flight visible after navigating away ([#1013](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1013)) ([2e7e08a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2e7e08aef931fd0496107d2063059d1037c54e66))
* **evidence:** stop filing academic records as work experience ([#1011](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1011)) ([8f5b2ee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8f5b2eeb38b80da1fa6151b1faccfa9e66fb0375))
* **jobs:** keep the scrape state alive across a route change ([#1019](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1019)) ([2abe078](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2abe078551c815b45f1a8c7daaea9c9357405fc8))
* **landing:** serve the /world clips from r2, which can send cors headers ([#1032](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1032)) ([8ca6fed](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8ca6feda562527edeca11b34aa37023122023ea1)), closes [#1031](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1031)
* **locale:** give Spain, Portugal and Brazil the profiles they were already promised ([#1009](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1009)) ([d964aa4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d964aa4036d6f38cdf8905591265325225e1747f))
* make in-flight backend work survive navigation, and stop logs leaking paths ([#1036](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1036)) ([f28b23d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f28b23d5410cefbaac99d95631b8810c9be2a5db)), closes [#1019](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1019) [#1025](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1025) [#125](https://github.com/saeedkolivand/ai-job-hunter-app/issues/125)
* **resume-pipeline:** resolve a fabrication remove by its anchored line ([#1029](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1029)) ([aacd29a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/aacd29a5353ec17b6ebdef483366dfe3b716bda5))
* **resume:** localize every section heading, not the first four ([#1007](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1007)) ([7bf193d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7bf193d21456c57a4f583ee4c8f4529e972c0103)), closes [#1003](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1003) [#1003](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1003)
* **scraping:** register jobicy in the shared board list and make the drift impossible ([#1014](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1014)) ([6e2ad81](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6e2ad814e28d0e6a5d07c7bef4f9624bdb55e116))
* **scraping:** wire the freehire params their spec never documented ([#1035](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1035)) ([36ddb9e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/36ddb9e28aaa4d233f1a9ebceb0cb6cd53c3ab8f)), closes [#1026](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1026) [#1008](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1008) [#1026](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1026)
* **scripts:** stop a doc comment from promoting a hook to a subscriber ([#1016](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1016)) ([287bdbb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/287bdbb18ec4a3a25d65d0b287dd85c12952378f))
* stop a false language critical and read today as a date column ([#1038](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1038)) ([b10b045](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b10b045222a0eef53ed290bc494dae57464b9807)), closes [#1009](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1009)

### ♻️ Refactors

* **landing:** serve the /world clips from a release, not from the repo ([#1031](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1031)) ([af3d955](https://github.com/saeedkolivand/ai-job-hunter-app/commit/af3d955d5f3c1e7820661c39ab6e924fdf825527))
* **platform:** own the test data-dir override where the rule says it belongs ([#1006](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1006)) ([1cff9de](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1cff9de4cfc6894a900dcceead7658b523a74648))

### 📚 Documentation

* generate the ipc api reference from the contracts ([#1037](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1037)) ([02c2120](https://github.com/saeedkolivand/ai-job-hunter-app/commit/02c212071f3d466c597035fe415346dcb5f99f20))
* **persistence:** state that the persisted record is authoritative and events only notify ([#1025](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1025)) ([dcf40cd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dcf40cd35fdd47678fb4fa59a7440ff4331165a1)), closes [#992](https://github.com/saeedkolivand/ai-job-hunter-app/issues/992)
* repoint the audit-report sha after the history rewrite ([#1034](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1034)) ([53f5c13](https://github.com/saeedkolivand/ai-job-hunter-app/commit/53f5c13baf674510e00c6c49cdfaadd066582c26)), closes [#1000](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1000)

## [0.137.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.137.0...v0.137.1) (2026-08-17)

### 🐛 Bug Fixes

* generate the résumé in the job ad's language, and notice when it doesn't ([#1004](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1004)) ([d8b693c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d8b693c6a3ae29adc06c4922444b80fcdfcba8c1)), closes [#1003](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1003) [#1002-adjacent](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1002-adjacent)

## [0.137.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.136.3...v0.137.0) (2026-08-17)

### ✨ Features

* **scraping:** treat an implausible scraped company name as absent ([#1001](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1001)) ([83a322e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/83a322e6fa2967b952d1aee58f8033a6800a2bfb)), closes [#960](https://github.com/saeedkolivand/ai-job-hunter-app/issues/960)

### 🐛 Bug Fixes

* **pipeline:** catch per-section language drift, drop empty sections, and keep the regenerate language ([#1003](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1003)) ([93f0fc0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/93f0fc0d0e191bd5c434b11e7158e24bd5f7afa9)), closes [#969](https://github.com/saeedkolivand/ai-job-hunter-app/issues/969) [#992](https://github.com/saeedkolivand/ai-job-hunter-app/issues/992) [#998](https://github.com/saeedkolivand/ai-job-hunter-app/issues/998) [969/#992](https://github.com/969/ai-job-hunter-app/issues/992) [969/#992](https://github.com/969/ai-job-hunter-app/issues/992)

### 📚 Documentation

* fold the second adr tree into the knowledge base ([#1000](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1000)) ([65ea418](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65ea4188c14390b96372d055663d55f8bccd7af4)), closes [#936](https://github.com/saeedkolivand/ai-job-hunter-app/issues/936) [#937](https://github.com/saeedkolivand/ai-job-hunter-app/issues/937)
* make adr-034's placeholder note a thin pointer ([#999](https://github.com/saeedkolivand/ai-job-hunter-app/issues/999)) ([823ed82](https://github.com/saeedkolivand/ai-job-hunter-app/commit/823ed82ee36be9374eccaf92a170caa31bd030c4)), closes [#998](https://github.com/saeedkolivand/ai-job-hunter-app/issues/998)

## [0.136.3](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.136.2...v0.136.3) (2026-08-16)

### 🐛 Bug Fixes

* **export:** restore lost bold, kill the letter placeholder, and make section order deterministic ([#998](https://github.com/saeedkolivand/ai-job-hunter-app/issues/998)) ([4d8bc18](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4d8bc1819c903ce94314b98045ddb9e95536680e)), closes [#2](https://github.com/saeedkolivand/ai-job-hunter-app/issues/2)

## [0.136.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.136.1...v0.136.2) (2026-08-16)

### 🐛 Bug Fixes

* complete the cover letter at the export boundary and repair the pipeline regressions ([#997](https://github.com/saeedkolivand/ai-job-hunter-app/issues/997)) ([571a50b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/571a50b99d62bc73e26a235d16167f8a007bc4bd))

## [0.136.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.136.0...v0.136.1) (2026-08-16)

### 🐛 Bug Fixes

* pipeline timeouts, fence leaks, the generation-application fk, and rust edition 2024 ([#996](https://github.com/saeedkolivand/ai-job-hunter-app/issues/996)) ([3c2aadc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3c2aadcf48a7247549486399242ae1f483b3e3db)), closes [r#gen](https://github.com/saeedkolivand/r/issues/gen) [r#gen](https://github.com/saeedkolivand/r/issues/gen) [#359](https://github.com/saeedkolivand/ai-job-hunter-app/issues/359)

## [0.136.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.135.0...v0.136.0) (2026-08-15)

### ✨ Features

* **apply:** the apply flow runs the staged 4-step pipeline on both surfaces ([#992](https://github.com/saeedkolivand/ai-job-hunter-app/issues/992)) ([19a6de3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/19a6de3e90907406b8d6713435d9e30d135a0cb4))
* delete the agentic surfaces and extract the prompt fencing ([#995](https://github.com/saeedkolivand/ai-job-hunter-app/issues/995)) ([93174a1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/93174a1c5123a37043bebe0e46a2247270eb4fa2))
* **pipeline:** code-owned projects section at quality depth with link-label fidelity ([#990](https://github.com/saeedkolivand/ai-job-hunter-app/issues/990)) ([9806f69](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9806f691b681b2f2be69a25e5e4a285d6c61f957))
* **pipeline:** cover letter joins the staged run and a humanize stage removes ai signs ([#991](https://github.com/saeedkolivand/ai-job-hunter-app/issues/991)) ([3f9a1da](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3f9a1daaa35f78b1d6371755e6251c3b6c865556))
* **pipeline:** delete the max generation depth and the depth concept ([#993](https://github.com/saeedkolivand/ai-job-hunter-app/issues/993)) ([3f5f153](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3f5f153f52bd036d26bf039cb8b963a9dcf4ec9e)), closes [#986](https://github.com/saeedkolivand/ai-job-hunter-app/issues/986) [#992](https://github.com/saeedkolivand/ai-job-hunter-app/issues/992) [#992](https://github.com/saeedkolivand/ai-job-hunter-app/issues/992) [#986](https://github.com/saeedkolivand/ai-job-hunter-app/issues/986) [#991](https://github.com/saeedkolivand/ai-job-hunter-app/issues/991)

## [0.135.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.134.3...v0.135.0) (2026-08-13)

### ✨ Features

* add exa as a fallback web-search backend for company research ([#961](https://github.com/saeedkolivand/ai-job-hunter-app/issues/961)) ([cc73af9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cc73af992b74eeeeb2ed9378edeb646088997dd6)), closes [#960](https://github.com/saeedkolivand/ai-job-hunter-app/issues/960)
* add jake, awesome and deedy resume templates from the latex classics ([#965](https://github.com/saeedkolivand/ai-job-hunter-app/issues/965)) ([3ca7d9c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3ca7d9cb6411670f85bbf5f63ecf3cc08a66b9d8)), closes [#953](https://github.com/saeedkolivand/ai-job-hunter-app/issues/953)
* **agent:** phase 7 — the flow registry and the improve-resume flow ([#986](https://github.com/saeedkolivand/ai-job-hunter-app/issues/986)) ([3e37b7d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3e37b7d8392374f50b66c788eaa33ed775d3259c)), closes [#970](https://github.com/saeedkolivand/ai-job-hunter-app/issues/970)
* autopilot adopts semantic scoring when enabled ([#966](https://github.com/saeedkolivand/ai-job-hunter-app/issues/966)) ([7e33146](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7e331463ef67c7b1b10dc449a8c547160e79fc01))
* deterministic content validation and quality report for generated documents ([#963](https://github.com/saeedkolivand/ai-job-hunter-app/issues/963)) ([c438eda](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c438eda00ed37b9ed174cba1bf39b1010ddf088e)), closes [#1](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1)
* **export:** phase 8 — sidebar and monogram letter layouts, and a reachable letter ATS toggle ([#988](https://github.com/saeedkolivand/ai-job-hunter-app/issues/988)) ([57f782f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/57f782f314e1f9ecb776827f4cc9792ab7d7bf2d))
* integrate the no-ai-slop catalog into the anti-ai-tell system ([#967](https://github.com/saeedkolivand/ai-job-hunter-app/issues/967)) ([5dc1395](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5dc139577a3b6a76c2f2f4101d7a901197413080))
* native structured output for openai, gemini and ollama with a hardened json parse module ([#964](https://github.com/saeedkolivand/ai-job-hunter-app/issues/964)) ([96cc9f9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/96cc9f9640992bc5ae019788fcedf717a896b307)), closes [#963](https://github.com/saeedkolivand/ai-job-hunter-app/issues/963)
* **pipeline:** phase 2 run infrastructure ([#968](https://github.com/saeedkolivand/ai-job-hunter-app/issues/968)) ([0e0675c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0e0675c29121704665859c0f346ff31ec20c659e))
* **pipeline:** phase 3 — the quality generation depth ([#969](https://github.com/saeedkolivand/ai-job-hunter-app/issues/969)) ([65d5f16](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65d5f169ea0b9a59e38e7c46a0cae3bb2e0963ef))
* **pipeline:** phase 4 — the max generation depth ([#970](https://github.com/saeedkolivand/ai-job-hunter-app/issues/970)) ([73dbd99](https://github.com/saeedkolivand/ai-job-hunter-app/commit/73dbd99b0c9e6b7b0a894a0944e1d5364a9185e0))
* **pipeline:** phase 6 — per-stage models and the local-model advisor ([#985](https://github.com/saeedkolivand/ai-job-hunter-app/issues/985)) ([665505a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/665505a826fa7ff683736aae0db4b285c1ebd86a))
* polish batch — letters sweep, cache keys, contrast, ai-status, italian tells, autopilot dates ([#989](https://github.com/saeedkolivand/ai-job-hunter-app/issues/989)) ([546fc36](https://github.com/saeedkolivand/ai-job-hunter-app/commit/546fc36df4ae75a216d0713284b4fe2e0968b53c)), closes [#985](https://github.com/saeedkolivand/ai-job-hunter-app/issues/985) [#set](https://github.com/saeedkolivand/ai-job-hunter-app/issues/set) [#10](https://github.com/saeedkolivand/ai-job-hunter-app/issues/10)

### 🐛 Bug Fixes

* **autopilot:** stop the double scroll when returning from an application ([#987](https://github.com/saeedkolivand/ai-job-hunter-app/issues/987)) ([8728a67](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8728a672e4f3a169c1d590f1ecb8090e1c73b433))
* generation-burst reliability and the silent defects from the 2026-08-08 diagnostics bundle ([#960](https://github.com/saeedkolivand/ai-job-hunter-app/issues/960)) ([d367bcc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d367bccacdde1b446cc6fb048b18db1dd0eb9fc7))
* link orphaned landing routes from home and add sitemap lastmod ([#962](https://github.com/saeedkolivand/ai-job-hunter-app/issues/962)) ([d1eab7b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d1eab7b3c0d3de2031236650fa11a4f316c1991a)), closes [#934](https://github.com/saeedkolivand/ai-job-hunter-app/issues/934)

## [0.134.3](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.134.2...v0.134.3) (2026-08-08)

### 🐛 Bug Fixes

* make a failed generation visible instead of silently resetting ([#959](https://github.com/saeedkolivand/ai-job-hunter-app/issues/959)) ([c1de59f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c1de59f9d6da6a3b367654d8dc326b01b2aa541a)), closes [#958](https://github.com/saeedkolivand/ai-job-hunter-app/issues/958)
* stop the resume prompt licensing invented metrics, and let each provider own its sampling ([#958](https://github.com/saeedkolivand/ai-job-hunter-app/issues/958)) ([09d9d0f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/09d9d0f2492938665d6f47bdc1793e7fc361fe2b))

## [0.134.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.134.1...v0.134.2) (2026-08-07)

### 🐛 Bug Fixes

* stop the resume header rendering twice and repair pre-v0.134.0 link mojibake ([#957](https://github.com/saeedkolivand/ai-job-hunter-app/issues/957)) ([94d65b3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/94d65b35746dcab83aba69ca3eab372fb36b20ac)), closes [#955](https://github.com/saeedkolivand/ai-job-hunter-app/issues/955)

## [0.134.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.134.0...v0.134.1) (2026-08-07)

### 🎨 UI/UX

* explain what the job match and trust badges mean on hover ([#956](https://github.com/saeedkolivand/ai-job-hunter-app/issues/956)) ([310f20d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/310f20d18cdec68d6b9005c8f0143edfe1ae1b5b))

## [0.134.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.133.0...v0.134.0) (2026-08-07)

### ✨ Features

* résumé trim panel, pdf link-anchor decode fix, and effort picker on every model surface ([#955](https://github.com/saeedkolivand/ai-job-hunter-app/issues/955)) ([67cf9c4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/67cf9c41fb5114a18dc54978dff0285f33a0cf05))

### 📚 Documentation

* remove ai-writing tells from root docs and prompts readme ([bcc3b8c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bcc3b8cca17f06d147287d1b37c4ef708179e435))

## [0.133.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.132.0...v0.133.0) (2026-08-06)

### ✨ Features

* add a tech radar that fails the build when an entry goes stale ([#941](https://github.com/saeedkolivand/ai-job-hunter-app/issues/941)) ([e3556dd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e3556dda4ebc1d2da5f58d54089e220066923efa)), closes [#934](https://github.com/saeedkolivand/ai-job-hunter-app/issues/934)
* add the cologne navy resume template and a shared navy letter layout ([#953](https://github.com/saeedkolivand/ai-job-hunter-app/issues/953)) ([607bac4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/607bac482b91a3103c8a73b2e30bece11f05ebc6))
* index documents automatically, and stop the index strip reading as a chore ([#951](https://github.com/saeedkolivand/ai-job-hunter-app/issues/951)) ([00881e5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/00881e58672170ff9974b7d172ba36bce5bde198))
* load cloud model lists from the provider instead of a curated array ([#936](https://github.com/saeedkolivand/ai-job-hunter-app/issues/936)) ([984cb3d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/984cb3dff272250c652fa494b9814a33f1930fca)), closes [#935](https://github.com/saeedkolivand/ai-job-hunter-app/issues/935) [#935](https://github.com/saeedkolivand/ai-job-hunter-app/issues/935) [#935](https://github.com/saeedkolivand/ai-job-hunter-app/issues/935)
* make provider model listing report failures and carry model metadata ([#935](https://github.com/saeedkolivand/ai-job-hunter-app/issues/935)) ([9c6ee42](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9c6ee42a9b2047f382b750deadd2612081e56e6e))
* offer reasoning effort per model and fix embedding re-indexing ([#933](https://github.com/saeedkolivand/ai-job-hunter-app/issues/933)) ([82d2444](https://github.com/saeedkolivand/ai-job-hunter-app/commit/82d244477cb8d63fdc6064ccf3c199ff8b4bb1a3))

### 🐛 Bug Fixes

* bound every http body read, validate probe base urls, and stop reporting failed imports as success ([#947](https://github.com/saeedkolivand/ai-job-hunter-app/issues/947)) ([1335e87](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1335e870dd9d35c0f091aea1f76d5d4d178bd893))
* import linkedin profiles anonymously, because signing in is what breaks it ([#940](https://github.com/saeedkolivand/ai-job-hunter-app/issues/940)) ([7715a2b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7715a2be6a93ef802c1b8cf0ef0ff32275c0fc61))
* keep project links out of the resume header and make them work ([#931](https://github.com/saeedkolivand/ai-job-hunter-app/issues/931)) ([0c78659](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0c78659a1f84fd6cdc6d12621970c1dd3a7c8c38))
* keep the typed name when onboarding advances by keyboard ([#939](https://github.com/saeedkolivand/ai-job-hunter-app/issues/939)) ([91de55e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/91de55ec924197f66c652011ea16cb29c2882475))
* make clicking an OS notification open the app, on the right screen ([#949](https://github.com/saeedkolivand/ai-job-hunter-app/issues/949)) ([06daf61](https://github.com/saeedkolivand/ai-job-hunter-app/commit/06daf61575e4865c9030a1306cf9afffd88d0c9e))
* make the how-it-works page reachable and add structured data ([#934](https://github.com/saeedkolivand/ai-job-hunter-app/issues/934)) ([c7a9957](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c7a9957d43ad0da22b3b2606b4b49410f8f1f330)), closes [#922](https://github.com/saeedkolivand/ai-job-hunter-app/issues/922)
* map local Ollama's stop reason, and stop presuming an OpenAI embedding model ([#950](https://github.com/saeedkolivand/ai-job-hunter-app/issues/950)) ([ce9000a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ce9000a4d70fe2f9709011c5c601b7d09b408af5)), closes [#948](https://github.com/saeedkolivand/ai-job-hunter-app/issues/948)
* pay off three deferred correctness defects ([#946](https://github.com/saeedkolivand/ai-job-hunter-app/issues/946)) ([b41e049](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b41e049d3226875e08d3eef52590f1d1710088eb)), closes [#933](https://github.com/saeedkolivand/ai-job-hunter-app/issues/933)
* stop probing api.openai.com for users who never configured it ([#937](https://github.com/saeedkolivand/ai-job-hunter-app/issues/937)) ([7a10018](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7a100185ff7af5de19083353f4a27f76c5d5fc23)), closes [#936](https://github.com/saeedkolivand/ai-job-hunter-app/issues/936)
* stop squashing the embeddings checkbox, and unnest the provider row button ([#952](https://github.com/saeedkolivand/ai-job-hunter-app/issues/952)) ([07c9924](https://github.com/saeedkolivand/ai-job-hunter-app/commit/07c9924125088a73f5579f0a11cc3fffafd13b61))
* the macOS bug report — docx sizes, blocked pdf downloads, empty generations, and logs you can actually read ([#948](https://github.com/saeedkolivand/ai-job-hunter-app/issues/948)) ([721c5e5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/721c5e517cb60f024e0178ee9da3353742117852)), closes [#940](https://github.com/saeedkolivand/ai-job-hunter-app/issues/940)
* upload only our own debug files to sentry ([#930](https://github.com/saeedkolivand/ai-job-hunter-app/issues/930)) ([1ff031a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1ff031ad2c5aecbddf8aa66f3212acde188e2a18))
* warn when local ollama has no account key for company research ([#932](https://github.com/saeedkolivand/ai-job-hunter-app/issues/932)) ([386a07f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/386a07f729c7e2cc90c25090f6b09728acdd7398))

### 📚 Documentation

* record the no-fallback-model-list decision, and post medium review findings inline ([#938](https://github.com/saeedkolivand/ai-job-hunter-app/issues/938)) ([cdbe70e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cdbe70ee807dfbddca6bdefa03168a57a6148c3e)), closes [#935](https://github.com/saeedkolivand/ai-job-hunter-app/issues/935) [#936](https://github.com/saeedkolivand/ai-job-hunter-app/issues/936)
* stop claiming zero telemetry now that crash reporting ships ([#954](https://github.com/saeedkolivand/ai-job-hunter-app/issues/954)) ([ce62cca](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ce62cca933ac5ab09953688d800ea45e58d718db))

## [0.132.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.131.0...v0.132.0) (2026-08-02)

### ✨ Features

* add opt-out crash reporting via sentry ([#927](https://github.com/saeedkolivand/ai-job-hunter-app/issues/927)) ([9023c41](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9023c41233c13fea9396c92a9df8aebdaf3d1d65))

### 🐛 Bug Fixes

* bump the privacy policy last-updated date and centralize it ([#928](https://github.com/saeedkolivand/ai-job-hunter-app/issues/928)) ([cfaeaff](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cfaeaffc584bde37449ef6e519ac27d366419593))
* fail the release when a configured sentry symbol upload breaks ([#929](https://github.com/saeedkolivand/ai-job-hunter-app/issues/929)) ([f9713f3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f9713f3b986011332d6f2b8983421e0eddb6982a))

## [0.131.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.130.1...v0.131.0) (2026-08-01)

### ✨ Features

* add an accessibility statement and fix the barriers it found ([#924](https://github.com/saeedkolivand/ai-job-hunter-app/issues/924)) ([cf3f7c5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/cf3f7c5c484ecab1cdaa1f38720fcb0a3f4c1797)), closes [896-#897](https://github.com/saeedkolivand/896-/issues/897)
* diagnose the role a cover letter answers before drafting it ([#926](https://github.com/saeedkolivand/ai-job-hunter-app/issues/926)) ([820ceef](https://github.com/saeedkolivand/ai-job-hunter-app/commit/820ceef7f53e6164318518e5b31bc31210ade043))

### ♻️ Refactors

* split agent-fleet into sections and pure scroll modules ([#916](https://github.com/saeedkolivand/ai-job-hunter-app/issues/916)) ([aa63f2d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/aa63f2d7d5766c8dbb1a322205ee67551b3f9e7a))
* split architecture-map interactions into focused modules ([#915](https://github.com/saeedkolivand/ai-job-hunter-app/issues/915)) ([2a3fdb8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2a3fdb8d6fc1ce42afc8bee6759010a90d3cf267))
* split home body and beats into per-section components ([#917](https://github.com/saeedkolivand/ai-job-hunter-app/issues/917)) ([9c76d79](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9c76d79ba72620bb674d03eae170d8e3e7f4d0bd))
* split mission-control into sections and a pure model module ([#914](https://github.com/saeedkolivand/ai-job-hunter-app/issues/914)) ([b227e9d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b227e9d50cf75179c32982f339e42aab53b10f0c))
* split the remaining ported landing bodies into sections ([#920](https://github.com/saeedkolivand/ai-job-hunter-app/issues/920)) ([7007256](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7007256dbc55559915a9db7c52ef7acabaaa371b))

### 📚 Documentation

* consolidate 13 agent rule files into a canonical agents.md ([#903](https://github.com/saeedkolivand/ai-job-hunter-app/issues/903)) ([414d6d7](https://github.com/saeedkolivand/ai-job-hunter-app/commit/414d6d751b0595a898ece318f7ff1726b9d9b367))

## [0.130.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.130.0...v0.130.1) (2026-07-28)

### 🐛 Bug Fixes

* **ai:** claude 5 family support — adaptive thinking, sampling gates, model lists, spend rates ([#901](https://github.com/saeedkolivand/ai-job-hunter-app/issues/901)) ([0ad1647](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0ad1647aa43456e1e57264b516995064e0a002d4))

### 📚 Documentation

* modernize agent-system model and effort tiering for the claude 5 family ([#900](https://github.com/saeedkolivand/ai-job-hunter-app/issues/900)) ([3e2f648](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3e2f64863f9143fb5385764a883f042492ad0f7e))

## [0.130.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.129.1...v0.130.0) (2026-07-28)

### ✨ Features

* applications page pipeline redesign with unified contacts, reminders, and status notes ([#897](https://github.com/saeedkolivand/ai-job-hunter-app/issues/897)) ([273ef22](https://github.com/saeedkolivand/ai-job-hunter-app/commit/273ef22ba297bd4687c8defca35d2fa290fa6eda))
* jobs page command bar, scrape drawer, responsive split view ([#892](https://github.com/saeedkolivand/ai-job-hunter-app/issues/892)) ([4c1bb88](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4c1bb8843032472ec606f12e45569c962d859857))
* offline geonames geocoding with photon fallback ([#893](https://github.com/saeedkolivand/ai-job-hunter-app/issues/893)) ([70b528c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/70b528c92e4b6b90bc3f394857d731faaee3f927))
* page-bounded aggregator fetch loop with amount-derived search budget ([#896](https://github.com/saeedkolivand/ai-job-hunter-app/issues/896)) ([167cc5a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/167cc5a6a5e043a0a5044b4cde9246a3cdf1d7d2)), closes [#884](https://github.com/saeedkolivand/ai-job-hunter-app/issues/884)
* persist apply-by-email drafts on the generation aggregate ([#894](https://github.com/saeedkolivand/ai-job-hunter-app/issues/894)) ([19b7bcb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/19b7bcba832bc88f4a2dfced6e184c366b1ec990))
* revoke extension pairing over the bridge on token rotation ([#895](https://github.com/saeedkolivand/ai-job-hunter-app/issues/895)) ([650bcdd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/650bcdda79e22036559745e2dbda7b99930acc58))

### 🐛 Bug Fixes

* email copy scope, questions language picker, prep result link ([#888](https://github.com/saeedkolivand/ai-job-hunter-app/issues/888)) ([30da69e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/30da69e960fb42b6b50c9bb41d3beb69177cd693))
* interview questions review follow-ups ([#891](https://github.com/saeedkolivand/ai-job-hunter-app/issues/891)) ([330d3bb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/330d3bb4e91d86a587ca1d60ca912edfeda18e39))
* localize apply-by-email greeting and drop contact line ([#887](https://github.com/saeedkolivand/ai-job-hunter-app/issues/887)) ([9b9431e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9b9431eaaedf6c609f2320d0404b4270684e4679))
* make autopilot scrape target a true pages field ([#885](https://github.com/saeedkolivand/ai-job-hunter-app/issues/885)) ([a8d6db8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a8d6db8e52c699bd76a9d5f835eb72b161fca765))
* match attribute-only and hyphenated name fields in autofill ([#889](https://github.com/saeedkolivand/ai-job-hunter-app/issues/889)) ([fa96198](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fa961982f2d5f4f67a7ded66ec1bd2352dcc2834))
* pin document viewer header while output scrolls ([#886](https://github.com/saeedkolivand/ai-job-hunter-app/issues/886)) ([01e1ccf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/01e1ccfa27dcd81b23d8539f225b5e1377ea4eec))
* prime world videos on ios and classify tablets as desktop ([#890](https://github.com/saeedkolivand/ai-job-hunter-app/issues/890)) ([1ab26e0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1ab26e0a94197d9ab8a48349beeabeec746f7b5d))
* restore agent-fleet assembly-line scroll pin broken by doc-shell overflow ([#882](https://github.com/saeedkolivand/ai-job-hunter-app/issues/882)) ([6d1e75a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6d1e75a99752ebe0cb7fdbb0e8c69af6c8eeeeb9))
* scraping response caps, country backfill, jobicy label ([#884](https://github.com/saeedkolivand/ai-job-hunter-app/issues/884)) ([95a0656](https://github.com/saeedkolivand/ai-job-hunter-app/commit/95a0656baecf8b0f05f4c5333dcc3962303af085))

### 📚 Documentation

* close out the 2026-07-27/28 bug batch ([#883](https://github.com/saeedkolivand/ai-job-hunter-app/issues/883)-[#895](https://github.com/saeedkolivand/ai-job-hunter-app/issues/895)) ([#898](https://github.com/saeedkolivand/ai-job-hunter-app/issues/898)) ([2862d45](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2862d45fef6a6212fad0d27e1fc676326fb73fb0))
* record the applications redesign and aggregator spend budget ([#896](https://github.com/saeedkolivand/ai-job-hunter-app/issues/896)-[#897](https://github.com/saeedkolivand/ai-job-hunter-app/issues/897)) ([#899](https://github.com/saeedkolivand/ai-job-hunter-app/issues/899)) ([5a899f0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5a899f0ae9ab1aed21076f3d1451cd3d993d1404))

## [0.129.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.129.0...v0.129.1) (2026-07-23)

### 🐛 Bug Fixes

* **ai-generations:** make the mismatch merge follow a language-bearing save ([#874](https://github.com/saeedkolivand/ai-job-hunter-app/issues/874)) (@thejesh23) ([57bc6cc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/57bc6cc08a65e8910753f5fa5537c1356d46a8ce))
* **ai:** stop corrupting streamed text at a chunk boundary ([#837](https://github.com/saeedkolivand/ai-job-hunter-app/issues/837)) (@thejesh23) ([aa4cf01](https://github.com/saeedkolivand/ai-job-hunter-app/commit/aa4cf0142863948dd2b9309f7cc0e72928d7e952))
* **export:** bump typst family to 0.15.1 in lockstep ([#865](https://github.com/saeedkolivand/ai-job-hunter-app/issues/865)) ([071cc6a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/071cc6aa81910320cd887b9498d690361b14df74)), closes [#851](https://github.com/saeedkolivand/ai-job-hunter-app/issues/851)
* **export:** do not consume a letter's salutation as the letterhead name ([#876](https://github.com/saeedkolivand/ai-job-hunter-app/issues/876)) (@thejesh23) ([a9c0c91](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a9c0c91d8287dcd5ad71085541caaba18b1895d6))
* **export:** keep a subject-line-first letterhead-less letter's subject line ([#878](https://github.com/saeedkolivand/ai-job-hunter-app/issues/878)) ([a8bf608](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a8bf6089e9e4d89a4daccfc0000da8c6bf219d2f)), closes [#876](https://github.com/saeedkolivand/ai-job-hunter-app/issues/876) [#877](https://github.com/saeedkolivand/ai-job-hunter-app/issues/877)
* **export:** keep body paragraphs separate in a letter with no letterhead ([#839](https://github.com/saeedkolivand/ai-job-hunter-app/issues/839)) (@thejesh23) ([ec671a5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ec671a56d7c045a1e344214c3727cd540baa7f37))
* **scraper:** delegate board location filtering to the central location_filter ([#835](https://github.com/saeedkolivand/ai-job-hunter-app/issues/835)) (@thejesh23) ([a7c217b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a7c217b05fb08e08615fac97d4b2091290553879))
* **scraper:** keep distinct Hacker News job ids apart in cross-source dedup ([#845](https://github.com/saeedkolivand/ai-job-hunter-app/issues/845)) (@thejesh23) ([9e7b698](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9e7b698d51138999d268260e7725b6d5820164bb))
* **ui:** flush a pending RichTextEditor edit on unmount instead of dropping it ([#841](https://github.com/saeedkolivand/ai-job-hunter-app/issues/841)) (@thejesh23) ([869e60b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/869e60b8404ad0eb8f71dcfb828e3320f821a9fe))
* **ui:** ignore a superseded geocode response ([#843](https://github.com/saeedkolivand/ai-job-hunter-app/issues/843)) (@thejesh23) ([5c0a305](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5c0a3050c020543fb7fa458a23fdcf57986ab9dc))
* **ui:** stop rendering "0mo ago" for a 28-29 day old timestamp ([#833](https://github.com/saeedkolivand/ai-job-hunter-app/issues/833)) (@thejesh23) ([919224d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/919224d7489384d2dcca5b62a4f8d441f03f96ae))

### ♻️ Refactors

* convert landing home and creature pages to tsx (PR2/3) ([#879](https://github.com/saeedkolivand/ai-job-hunter-app/issues/879)) ([e26e959](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e26e95930a74b63b69519fbb47397dc6ae59f3a2))
* convert landing how-it-works to tsx and remove raw-html pipeline (PR3/3) ([#881](https://github.com/saeedkolivand/ai-job-hunter-app/issues/881)) ([d9f9c79](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d9f9c7985f45e3fa3f7795bd29f6fbbcad9d18d2))
* convert landing privacy and download pages to tsx (PR1/3) ([#872](https://github.com/saeedkolivand/ai-job-hunter-app/issues/872)) ([395a895](https://github.com/saeedkolivand/ai-job-hunter-app/commit/395a89557a6ec8ffa50dd5edd83585f0aad636fb))

## [0.129.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.128.0...v0.129.0) (2026-07-22)

### ✨ Features

* **landing:** /world scroll-scrubbed papercraft camera-flight route ([#762](https://github.com/saeedkolivand/ai-job-hunter-app/issues/762)) ([f14de8b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f14de8b39ba4e358a062b30de6ffb0bae8d95d4a))
* **landing:** re-render world clips at native 1024x576 with av1 delivery ([#803](https://github.com/saeedkolivand/ai-job-hunter-app/issues/803)) ([56d87c1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/56d87c1af3105a7eb05accfc3677b5bd9bb1ea6c))

### 🐛 Bug Fixes

* **agent:** clamp confirm-request args to the called tool's own cap ([#823](https://github.com/saeedkolivand/ai-job-hunter-app/issues/823)) (@thejesh23) ([1012bc8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1012bc8ccbe8bc18d863eeef7ee76d32fd3f3c2e))
* **ai-generations:** key the per-job aggregate on the normalized url ([#816](https://github.com/saeedkolivand/ai-job-hunter-app/issues/816)) (@thejesh23) ([38b4502](https://github.com/saeedkolivand/ai-job-hunter-app/commit/38b4502e5a6b08e55e7672eb326841f79ccd5d91))
* **applications:** make update_fields read-modify-write atomic ([#772](https://github.com/saeedkolivand/ai-job-hunter-app/issues/772)) (@thejesh23) ([9e34626](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9e34626f2b5969dff8eef108cb63e6ec8ece0677))
* **applications:** read the row inside set_status's transaction ([#811](https://github.com/saeedkolivand/ai-job-hunter-app/issues/811)) (@thejesh23) ([84b42d4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/84b42d45056b91c265e3a678d872646008b59235))
* **applications:** reject a bad-typed next_action_at instead of clearing it ([#782](https://github.com/saeedkolivand/ai-job-hunter-app/issues/782)) (@thejesh23) ([d4a1ee8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d4a1ee855d7d8c427dc754553c911aff73e18ebc))
* **autopilot:** derive step patches from the reducer state, not a snapshot ([#794](https://github.com/saeedkolivand/ai-job-hunter-app/issues/794)) (@thejesh23) ([0f8c533](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0f8c533b5b646d2dfac80fd522772c7eef02d135))
* **autopilot:** honour a cancel on the scrape error path ([#778](https://github.com/saeedkolivand/ai-job-hunter-app/issues/778)) (@thejesh23) ([e0c59c0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e0c59c0a6628859a8d30062c72b70419e5cdb04b))
* **autopilot:** key the ai-notes skip on the merge's canonical key ([#813](https://github.com/saeedkolivand/ai-job-hunter-app/issues/813)) (@thejesh23) ([530b7d6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/530b7d6ac6f52875bc2f0f43fa100dc0fad0e3a9))
* **credentials:** never treat an unreadable metadata index as empty ([#819](https://github.com/saeedkolivand/ai-job-hunter-app/issues/819)) (@thejesh23) ([4242312](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4242312f99996545ae8eff2552ce1b14bbdbeba3))
* **documents:** validate an import bundle before clearing the store ([#774](https://github.com/saeedkolivand/ai-job-hunter-app/issues/774)) (@thejesh23) ([200da13](https://github.com/saeedkolivand/ai-job-hunter-app/commit/200da13379434f08278d19bd06cee9d0c9f52f0b))
* **extension:** anchor the city and phone identity keywords ([#784](https://github.com/saeedkolivand/ai-job-hunter-app/issues/784)) (@thejesh23) ([0d90e82](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0d90e82d5854b622a38747954f20b565fc24fb4b))
* **extension:** anchor the collision-prone denylist terms ([#805](https://github.com/saeedkolivand/ai-job-hunter-app/issues/805)) (@thejesh23) ([0b957d8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0b957d8d680945a76f47f422f007d2f46e50af6a))
* **extension:** only auto-track a submit that came from the application form ([#786](https://github.com/saeedkolivand/ai-job-hunter-app/issues/786)) (@thejesh23) ([f56ba3e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f56ba3e6d168ef2a89c5906745587a34bea9f84c))
* **extension:** reply via the response callback so popup requests work on chrome ([#788](https://github.com/saeedkolivand/ai-job-hunter-app/issues/788)) (@thejesh23) ([66bcec2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/66bcec2ba58f968e29f8267b2a1706bf6381d700))
* **extraction:** do not emit bare w:p docx paragraphs twice ([#764](https://github.com/saeedkolivand/ai-job-hunter-app/issues/764)) (@thejesh23) ([8b6116c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8b6116c857037353f2a9a11fbdc1ecc60a48a437))
* **extraction:** stop rtf hex escape from slicing a str mid-character ([#766](https://github.com/saeedkolivand/ai-job-hunter-app/issues/766)) (@thejesh23) ([2346669](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2346669fb7917c6f69da3e1590739dd8bd092b0d))
* **generate:** prefer the persisted result over a truncated stream buffer ([#802](https://github.com/saeedkolivand/ai-job-hunter-app/issues/802)) (@thejesh23) ([d4239cd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d4239cdf18ccb9e4aaf17dab1ef794a5960cbb58))
* **jobs:** mark a posting applied only after tailor succeeds ([#796](https://github.com/saeedkolivand/ai-job-hunter-app/issues/796)) (@thejesh23) ([e7779d6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e7779d6ae64bbfba7d2da1c43761b33815372d64))
* **monitoring:** dedup the activity feed on the real job id ([#798](https://github.com/saeedkolivand/ai-job-hunter-app/issues/798)) (@thejesh23) ([fc5fe0a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fc5fe0a7f580bb21074cece941e86c6c8a99bcbd))
* **monitoring:** gate the running pulse on a stable id, not a translated label ([#807](https://github.com/saeedkolivand/ai-job-hunter-app/issues/807)) (@thejesh23) ([c77db3b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c77db3bd9d098e9a6b8fa299d541e401275d674c))
* **monitoring:** give the last-24-hours sparkline an actual 24-hour window ([#800](https://github.com/saeedkolivand/ai-job-hunter-app/issues/800)) (@thejesh23) ([47a1aad](https://github.com/saeedkolivand/ai-job-hunter-app/commit/47a1aadab9ff495eb4a55c6c026d261cdd484071))
* persist completed stream text so the poll fallback works ([#828](https://github.com/saeedkolivand/ai-job-hunter-app/issues/828)) ([5c4453e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5c4453e00f8dd58687e970b1d934a10c234dfa40))
* **postings:** write interactions atomically and stop swallowing write errors ([#776](https://github.com/saeedkolivand/ai-job-hunter-app/issues/776)) (@thejesh23) ([9fffdcf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9fffdcf93f5e10dd241dd888263e299265c81b6d))
* pr-batch advisory follow-ups (extension) ([#825](https://github.com/saeedkolivand/ai-job-hunter-app/issues/825)) ([5266408](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5266408012e187618cdcd705a702171e70ea64ff)), closes [#786](https://github.com/saeedkolivand/ai-job-hunter-app/issues/786) [#786](https://github.com/saeedkolivand/ai-job-hunter-app/issues/786) [#784](https://github.com/saeedkolivand/ai-job-hunter-app/issues/784) [#805](https://github.com/saeedkolivand/ai-job-hunter-app/issues/805)
* pr-batch advisory follow-ups (renderer) ([#824](https://github.com/saeedkolivand/ai-job-hunter-app/issues/824)) ([8bfc4af](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8bfc4afe8205a390475afa09a7c8a1d8f4006cb7)), closes [#794](https://github.com/saeedkolivand/ai-job-hunter-app/issues/794)
* pr-batch advisory follow-ups (rust/shared) ([#818](https://github.com/saeedkolivand/ai-job-hunter-app/issues/818)) ([25c1432](https://github.com/saeedkolivand/ai-job-hunter-app/commit/25c1432353800286fe971465c2fdf341235755de)), closes [#778](https://github.com/saeedkolivand/ai-job-hunter-app/issues/778) [#780](https://github.com/saeedkolivand/ai-job-hunter-app/issues/780) [#782](https://github.com/saeedkolivand/ai-job-hunter-app/issues/782) [#790](https://github.com/saeedkolivand/ai-job-hunter-app/issues/790)
* **prompts:** never flag a mismatch against a blank language side ([#831](https://github.com/saeedkolivand/ai-job-hunter-app/issues/831)) ([b83418d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b83418d05bff2cc43f60fcd058ef32ca314401ff))
* **prompts:** only flag a language mismatch when both languages are known ([#809](https://github.com/saeedkolivand/ai-job-hunter-app/issues/809)) (@thejesh23) ([3088008](https://github.com/saeedkolivand/ai-job-hunter-app/commit/308800880102f79d892ffaecf2ec635f6a1f8940))
* **prompts:** stop the italic strip from eating bold markup ([#792](https://github.com/saeedkolivand/ai-job-hunter-app/issues/792)) (@thejesh23) ([ad1fe26](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ad1fe26e23f801ca2283b812ccd11805bb2e1fc1))
* **prompts:** stop the italic strip from eating bullet lists across newlines ([#827](https://github.com/saeedkolivand/ai-job-hunter-app/issues/827)) ([5c7f9b3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5c7f9b3743948273048f479c4cfd789b79ead3f5))
* **scraping:** advertise only gzip on the linkedin client ([#768](https://github.com/saeedkolivand/ai-job-hunter-app/issues/768)) (@thejesh23) ([0eec449](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0eec449610a62c9d299055aa37605ffa8734d07c))
* **scraping:** cap the body read on the user-supplied-url path ([#821](https://github.com/saeedkolivand/ai-job-hunter-app/issues/821)) (@thejesh23) ([5721090](https://github.com/saeedkolivand/ai-job-hunter-app/commit/57210906fca98884153103b4b8ca06c777f87929))
* **scraping:** cap the personio feed body read ([#830](https://github.com/saeedkolivand/ai-job-hunter-app/issues/830)) ([224bb4b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/224bb4b37aec53a5bd3078f937fa45c9a38d82a9)), closes [#821](https://github.com/saeedkolivand/ai-job-hunter-app/issues/821)
* **scraping:** read the remoteok id per json variant ([#770](https://github.com/saeedkolivand/ai-job-hunter-app/issues/770)) (@thejesh23) ([fb2c43a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fb2c43a99fbdea97aac1c50c13e4ec691fed82ea))
* **settings:** clear a pending blur timer before re-arming it ([#826](https://github.com/saeedkolivand/ai-job-hunter-app/issues/826)) ([550ab7b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/550ab7b4a1d0f6a90e09c47f8bf63164106788d1))
* **shared:** map the iso codes franc actually emits for zh, ar and no ([#790](https://github.com/saeedkolivand/ai-job-hunter-app/issues/790)) (@thejesh23) ([d642355](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d642355fbfe66713fc15a9f9a191412f01d724f0))
* small advisory batch (rust) ([#829](https://github.com/saeedkolivand/ai-job-hunter-app/issues/829)) ([4d75800](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4d75800ebacd2667d7ea52c339c54d73940f7823)), closes [#813](https://github.com/saeedkolivand/ai-job-hunter-app/issues/813) [#816](https://github.com/saeedkolivand/ai-job-hunter-app/issues/816) [#811](https://github.com/saeedkolivand/ai-job-hunter-app/issues/811)
* **spend:** recognise a port-less ipv6 loopback as local ([#780](https://github.com/saeedkolivand/ai-job-hunter-app/issues/780)) (@thejesh23) ([2dfb277](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2dfb27756ce6b99b957fe4a89682df1a3931d023))

## [0.128.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.127.0...v0.128.0) (2026-07-21)

### ✨ Features

* add jobicy keyless remote-jobs board with full descriptions ([#700](https://github.com/saeedkolivand/ai-job-hunter-app/issues/700)) ([1a7559a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1a7559a48f528ba4e7b5f1e7dc7c6be698e6e9db))
* **ai:** persist url import provenance and harvest from resolves (adr-031) ([#761](https://github.com/saeedkolivand/ai-job-hunter-app/issues/761)) ([420ba60](https://github.com/saeedkolivand/ai-job-hunter-app/commit/420ba60427f15bba3a86e323799bd871fdd84ebb))
* **extension:** match autofill fields labeled in major eu languages ([#738](https://github.com/saeedkolivand/ai-job-hunter-app/issues/738)) ([1e9d466](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1e9d466df09fc2c4d2523dd6c855a3f401a95dc8))
* landing docs tier — docshell, mission control, agent-system route, next 16 ([#742](https://github.com/saeedkolivand/ai-job-hunter-app/issues/742)) ([774468e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/774468eb5a736e37134117a734920c093f585ccb))
* landing gl p4 - deep fried set-piece and godmode rise ([#708](https://github.com/saeedkolivand/ai-job-hunter-app/issues/708)) ([16b2994](https://github.com/saeedkolivand/ai-job-hunter-app/commit/16b2994656a0601bf0fed6fb3b2d331ef003bd8b))
* landing gl takeover p0 - app skeleton + semantic parity port ([#702](https://github.com/saeedkolivand/ai-job-hunter-app/issues/702)) ([03a4ac6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/03a4ac6bdfbee0506b81f9ae4bb039c390d0b36d))
* landing gl takeover p1 - engine spine ([#703](https://github.com/saeedkolivand/ai-job-hunter-app/issues/703)) ([46d1a44](https://github.com/saeedkolivand/ai-job-hunter-app/commit/46d1a44e0b0210a63978ee59e628d27d374f477b))
* landing gl takeover p2 - ink strokes, self-hosted fonts, gl text ([#705](https://github.com/saeedkolivand/ai-job-hunter-app/issues/705)) ([10533df](https://github.com/saeedkolivand/ai-job-hunter-app/commit/10533df95c6d7568517bcbeaae08a28437cd44db))
* landing gl takeover p3 - slump and descent beats ([#706](https://github.com/saeedkolivand/ai-job-hunter-app/issues/706)) ([e80cdb8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e80cdb8658242cb304b6bce8963a3d9b5cb7249c))
* landing gl takeover p5 - the skeleton completes ([#709](https://github.com/saeedkolivand/ai-job-hunter-app/issues/709)) ([66c36c6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/66c36c68899974446454a6c2e7766c2cfa4c14ad))
* migrate landing to next.js static export with real routes ([#740](https://github.com/saeedkolivand/ai-job-hunter-app/issues/740)) ([408d0dc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/408d0dc30eebd6fc308d64705ccc78604ad80bbf))
* nightly metrics snapshot data plane for mission control ([#759](https://github.com/saeedkolivand/ai-job-hunter-app/issues/759)) ([4f6684b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4f6684b15ce52dc2b6c34ff112aef42e205b52af))
* ripbook m1 - notebook shell and rip rig proof ([#713](https://github.com/saeedkolivand/ai-job-hunter-app/issues/713)) ([f6e0936](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f6e0936bab077dc82a88405de9c11856703de54b))
* ripbook m2 - kraft paper material system ([#714](https://github.com/saeedkolivand/ai-job-hunter-app/issues/714)) ([d833486](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d833486463d506b4e9ae5a085800ff95bea899d4))
* **scraping:** cluster cross-board duplicate jobs with source chips and split (adr-029) ([#756](https://github.com/saeedkolivand/ai-job-hunter-app/issues/756)) ([d435455](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d4354552e572d4d862781f654abea1f36504fe61))
* **scraping:** harvest ats slugs passively with watched-company autopilot targets (adr-030) ([#760](https://github.com/saeedkolivand/ai-job-hunter-app/issues/760)) ([ccaddb3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ccaddb3a6b750e43ca05c5d6bd2920e32237d0e2))
* terminal velocity m1 — scroll rig, playhead, semantic layer parity ([#720](https://github.com/saeedkolivand/ai-job-hunter-app/issues/720)) ([3db3540](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3db3540183e39862bd674ee4d9eb0caa31f4203d))
* terminal velocity m2 — tower canyon and paper storm ([#721](https://github.com/saeedkolivand/ai-job-hunter-app/issues/721)) ([407559c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/407559cf88f4dbc1241aac662e865d15f614b7db))
* terminal velocity m3 — water, splash vat, deep and blackout ([#722](https://github.com/saeedkolivand/ai-job-hunter-app/issues/722)) ([bd87e89](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bd87e89bf0ab77bf85f88371e82a6fce27087d88))
* use dom_smoothie readability pass in scrape_url generic extraction fallback ([#699](https://github.com/saeedkolivand/ai-job-hunter-app/issues/699)) ([026baa5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/026baa51d7e4c5588c5b229d702c9ac438b311d3))

### 🐛 Bug Fixes

* **analyze:** drop false language mismatch when a language is empty string ([#731](https://github.com/saeedkolivand/ai-job-hunter-app/issues/731)) (@thejesh23) ([d46fac5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d46fac53134620f3d1a3677eb64f4a89fc8232dd))
* **applications:** standalone apply-by-email generation and scrollable jobs scrape form ([#736](https://github.com/saeedkolivand/ai-job-hunter-app/issues/736)) ([b8d4f22](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b8d4f227cb06a1bc2a682471521f58e4ae9135bc))
* **export:** keep applicant name out of recipient block and prefer profile casing for signature ([#735](https://github.com/saeedkolivand/ai-job-hunter-app/issues/735)) ([921e723](https://github.com/saeedkolivand/ai-job-hunter-app/commit/921e7238af6e768d531746b9b269b79ca50b5cd4))
* **export:** keep Unicode letters in exported filenames ([#729](https://github.com/saeedkolivand/ai-job-hunter-app/issues/729)) (@thejesh23) ([3a3c9fa](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3a3c9fa073a0fcc51169f436ffd9a9176cf49681))
* **extension:** parse linkedin job ad from captured page dom instead of authwalled refetch ([#741](https://github.com/saeedkolivand/ai-job-hunter-app/issues/741)) ([b91a5d1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b91a5d1cae12cfc3c6577582694ae24089dd3c79))
* hold the gl experience behind a pre-launch gate until the production flip ([#707](https://github.com/saeedkolivand/ai-job-hunter-app/issues/707)) ([8b42603](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8b426036414e1307d4ba1706a9f44b81501ee507))
* **jobs:** post-756 review findings and ai review sticky restyle ([#758](https://github.com/saeedkolivand/ai-job-hunter-app/issues/758)) ([a023089](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a0230890dfbfe85f8444fe1a9554cc734ea19d59)), closes [Post-#756](https://github.com/saeedkolivand/Post-/issues/756)
* **language-detection:** return 'unknown' for codes outside the map ([#727](https://github.com/saeedkolivand/ai-job-hunter-app/issues/727)) (@thejesh23) ([bf2aab1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bf2aab12f26597d1ee6939b765e138d610ad275c))
* **links:** capture markdown urls containing balanced parens ([#733](https://github.com/saeedkolivand/ai-job-hunter-app/issues/733)) (@thejesh23) ([0879044](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0879044006430dedc248f0995b964f43aa27fc98))
* **prompts:** omit company lines instead of emitting placeholders when company unknown ([#734](https://github.com/saeedkolivand/ai-job-hunter-app/issues/734)) ([c0ff9cb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c0ff9cbe8ae1835bfe564d0cfe7284b313988619))
* **referral:** pass iso code instead of display name to locale ([#725](https://github.com/saeedkolivand/ai-job-hunter-app/issues/725)) (@thejesh23) ([d37aff2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d37aff25746cf7d5f5953bd6792e44be66e996b5))

### ♻️ Refactors

* consolidate static landing into apps/landing and retire the scroll-film app ([#737](https://github.com/saeedkolivand/ai-job-hunter-app/issues/737)) ([4faf353](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4faf353f1725bc844293ec7e8b3148d418e2209f))
* port architecture-map passthrough to typed-data next route ([#757](https://github.com/saeedkolivand/ai-job-hunter-app/issues/757)) ([be4477c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/be4477ccab00aea9718984eb9606bdbb8f09839b))

### 📚 Documentation

* add the critic contract and seed the miss ledger ([#716](https://github.com/saeedkolivand/ai-job-hunter-app/issues/716)) ([bf59ca3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bf59ca3516903f543a188f16b217be847b37ab1a))
* adopt the ripbook notebook landing plan ([#711](https://github.com/saeedkolivand/ai-job-hunter-app/issues/711)) ([3019ca0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3019ca04e8791cf66db25b80a670f55b0807eddc))
* adr-0016 — terminal velocity scroll-film supersedes ripbook ([#718](https://github.com/saeedkolivand/ai-job-hunter-app/issues/718)) ([332aa7a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/332aa7a0e79af2c0bd7f15a01848535d33ba12e2))
* bump board count to 24 and document the jobicy board ([#701](https://github.com/saeedkolivand/ai-job-hunter-app/issues/701)) ([add0d7e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/add0d7e012b6b7999abb85576ea7724e75a9b577)), closes [698-#700](https://github.com/saeedkolivand/698-/issues/700) [#700](https://github.com/saeedkolivand/ai-job-hunter-app/issues/700)
* cache-bust the contributors image so new contributors show ([a5a9322](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a5a93229f1a685444366ff73864efc382d88581a))
* dedupe fleet map critics and de-concept gl agent descriptions ([#723](https://github.com/saeedkolivand/ai-job-hunter-app/issues/723)) ([e6fb785](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e6fb7853e7d5c7580ad34234ebde7a87e39369bd))
* refresh readme + landing (12 templates, 23 boards, http linkedin) and unify footers ([#698](https://github.com/saeedkolivand/ai-job-hunter-app/issues/698)) ([289dedc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/289dedcdebd28738f4bd83a5fae8bf4dc28cfbb3))
* rewrite webgl-standards and gate-audit skills for terminal velocity ([#719](https://github.com/saeedkolivand/ai-job-hunter-app/issues/719)) ([562b582](https://github.com/saeedkolivand/ai-job-hunter-app/commit/562b58203cff92be500c0f96bb740089a5654752))

## [0.127.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.126.0...v0.127.0) (2026-07-17)

### ✨ Features

* add ai answer rewrite mode to the extension ([#649](https://github.com/saeedkolivand/ai-job-hunter-app/issues/649)) ([b416749](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b416749752d8dce75269940c668032a33873f428))
* add applied.check bridge verb with adaptive popup status ([#631](https://github.com/saeedkolivand/ai-job-hunter-app/issues/631)) ([6399447](https://github.com/saeedkolivand/ai-job-hunter-app/commit/63994473b965ebeeb351474862737e769441dc38))
* add match.live check fit scoring and import match scores ([#641](https://github.com/saeedkolivand/ai-job-hunter-app/issues/641)) ([bd87ac0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bd87ac06333cfb34e49fca2735ba9b5ec352cc33)), closes [#fragment](https://github.com/saeedkolivand/ai-job-hunter-app/issues/fragment)
* add status.update bridge verb for one-click mark as applied ([#632](https://github.com/saeedkolivand/ai-job-hunter-app/issues/632)) ([4580e11](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4580e112e58075ad5614654024d0bb18aa343848))
* auto-suggest answers on popup open and offer the saved salary expectation ([#695](https://github.com/saeedkolivand/ai-job-hunter-app/issues/695)) ([89d51ee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/89d51ee45560ad9e0db59e742ba2fca2421a772e))
* auto-track sent applications on a detected form submit (opt-in) ([#687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/687)) ([798c82f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/798c82fefe5ecaddabb54f5d222eb7052e078f16))
* capture filled application answers from the extension ([#636](https://github.com/saeedkolivand/ai-job-hunter-app/issues/636)) ([c25c2b8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c25c2b813ab2fa78badcda3562b236c5c74e7d2a))
* connect gmail for email-confirmation watching (auto-track layer c, foundation) ([#689](https://github.com/saeedkolivand/ai-job-hunter-app/issues/689)) ([7de160e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7de160e10f457b19a83d89575ac61733ee985299)), closes [#23](https://github.com/saeedkolivand/ai-job-hunter-app/issues/23) [#23](https://github.com/saeedkolivand/ai-job-hunter-app/issues/23)
* draft application answers from the extension behind a new opt-in ([#643](https://github.com/saeedkolivand/ai-job-hunter-app/issues/643)) ([d6d820f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d6d820f01f7c2f7dc82cdbdf95868e24c15ada92))
* fill portfolio and custom link fields from contact profile extra links ([#634](https://github.com/saeedkolivand/ai-job-hunter-app/issues/634)) ([d267ad8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d267ad87bd65cd7099697025d3c3f32a138d20fd))
* prefer extension job-root hint in generic page parsing ([#633](https://github.com/saeedkolivand/ai-job-hunter-app/issues/633)) ([27a5d73](https://github.com/saeedkolivand/ai-job-hunter-app/commit/27a5d732ae9625a6b50dce537d90005ff4db2ecc))
* source the settings changelog from the bundled changelog file ([#640](https://github.com/saeedkolivand/ai-job-hunter-app/issues/640)) ([abf8f2b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/abf8f2bdbe5b161ceb35530319107922fe25e842))
* stream extension answer drafts over the bridge ([#646](https://github.com/saeedkolivand/ai-job-hunter-app/issues/646)) ([9985ff6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9985ff6136dd01afa52417b6b4a97fa376e19369))
* suggest saved answers for application form questions ([#637](https://github.com/saeedkolivand/ai-job-hunter-app/issues/637)) ([d888929](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d888929429b677e7d25c06ecdc26aabfec883fc7))
* update dependencies with 24h cooldown and adopt typescript 7 ([#638](https://github.com/saeedkolivand/ai-job-hunter-app/issues/638)) ([c0753b3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c0753b3b270bedb09face681f51dd2894f340117))
* watch the inbox for application confirmations and notify to confirm (auto-track layer c) ([#696](https://github.com/saeedkolivand/ai-job-hunter-app/issues/696)) ([d2f6fb2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d2f6fb2040202e1e3598c559540e6bf03c5398de)), closes [#23](https://github.com/saeedkolivand/ai-job-hunter-app/issues/23)

### 🐛 Bug Fixes

* **analyze:** don't flag language mismatch when a language is unknown ([#680](https://github.com/saeedkolivand/ai-job-hunter-app/issues/680)) (@thejesh23) ([1bb7474](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1bb747438d159b9b35043dd4734db687c21236ed)), closes [#677](https://github.com/saeedkolivand/ai-job-hunter-app/issues/677)
* bring hmac keyinit trait into scope for the 0.13 api ([#674](https://github.com/saeedkolivand/ai-job-hunter-app/issues/674)) ([2ec7a8c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2ec7a8cfcbe3851283bcd3f2d1b157c94afd2c74)), closes [#672](https://github.com/saeedkolivand/ai-job-hunter-app/issues/672) [#669](https://github.com/saeedkolivand/ai-job-hunter-app/issues/669) [#670](https://github.com/saeedkolivand/ai-job-hunter-app/issues/670)
* contain model selector within its panel row ([#635](https://github.com/saeedkolivand/ai-job-hunter-app/issues/635)) ([d191951](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d191951d52d1d4fc2fbdc4b5c3e6e15c8c8a1b39))
* harden the extension bridge answer-assist streaming transport ([#648](https://github.com/saeedkolivand/ai-job-hunter-app/issues/648)) ([1adfc42](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1adfc4286e42f90cfa810c50e226f12fcd95fcc3))
* own the active ai provider config in the backend so the renderer can't set base_url ([#682](https://github.com/saeedkolivand/ai-job-hunter-app/issues/682)) ([b9230da](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b9230da4ca21f546926c14c4e06b01f549cbd35c)), closes [#16](https://github.com/saeedkolivand/ai-job-hunter-app/issues/16) [#5](https://github.com/saeedkolivand/ai-job-hunter-app/issues/5) [#16](https://github.com/saeedkolivand/ai-job-hunter-app/issues/16)
* **prompts:** count zero words for empty or whitespace-only resume ([#681](https://github.com/saeedkolivand/ai-job-hunter-app/issues/681)) (@thejesh23) ([014dead](https://github.com/saeedkolivand/ai-job-hunter-app/commit/014dead79eb75876f42e050ee6e61303ad01cf52)), closes [#678](https://github.com/saeedkolivand/ai-job-hunter-app/issues/678)
* repair main after dependabot merges (ts7 lint pin + aes-gcm deprecation) ([#662](https://github.com/saeedkolivand/ai-job-hunter-app/issues/662)) ([f58216f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f58216f23e12771254f7884a3b0329d0d1321ec5)), closes [#660](https://github.com/saeedkolivand/ai-job-hunter-app/issues/660) [#14](https://github.com/saeedkolivand/ai-job-hunter-app/issues/14) [#659](https://github.com/saeedkolivand/ai-job-hunter-app/issues/659)
* resolve the agent_run provider from the backend store, not the renderer request ([#685](https://github.com/saeedkolivand/ai-job-hunter-app/issues/685)) ([9eb2e75](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9eb2e75ade9434797b405e5f75a4f4ad07d5d070)), closes [#5](https://github.com/saeedkolivand/ai-job-hunter-app/issues/5) [#16](https://github.com/saeedkolivand/ai-job-hunter-app/issues/16) [#25](https://github.com/saeedkolivand/ai-job-hunter-app/issues/25) [#25](https://github.com/saeedkolivand/ai-job-hunter-app/issues/25) [#5](https://github.com/saeedkolivand/ai-job-hunter-app/issues/5)
* restore rewrite-mode review fixes lost in [#649](https://github.com/saeedkolivand/ai-job-hunter-app/issues/649) ([#675](https://github.com/saeedkolivand/ai-job-hunter-app/issues/675)) ([9bf24aa](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9bf24aa0e11dca454dcbe8bf3715d289a44fc349))
* **shared:** map swedish to iso 639-1 'sv' not iso 639-3 'swe' ([#679](https://github.com/saeedkolivand/ai-job-hunter-app/issues/679)) (@thejesh23) ([0459ea2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0459ea21f5e12125032f59d6f78f9d2fbbb3f97f)), closes [#676](https://github.com/saeedkolivand/ai-job-hunter-app/issues/676)
* surface matched application status in extension import popup ([#630](https://github.com/saeedkolivand/ai-job-hunter-app/issues/630)) ([fba0211](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fba02111d4ae669d691ff2ad99acadaf1e106feb)), closes [#btn-import](https://github.com/saeedkolivand/ai-job-hunter-app/issues/btn-import)
* track bridge connections with a refcount and push status changes to settings ([#693](https://github.com/saeedkolivand/ai-job-hunter-app/issues/693)) ([b6281d6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b6281d6d84d9f36b24f4de514961799ac43232e0))

### 🎨 UI/UX

* regroup the extension popup by task with a context probe and collapsed answer tools ([#690](https://github.com/saeedkolivand/ai-job-hunter-app/issues/690)) ([a9c29d9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a9c29d97c135997de18232abee019687f7820fb1)), closes [#rewrite-preset](https://github.com/saeedkolivand/ai-job-hunter-app/issues/rewrite-preset)

### 📚 Documentation

* close out the extension features roadmap ([#647](https://github.com/saeedkolivand/ai-job-hunter-app/issues/647)) ([eb8c25f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/eb8c25f13a15accf57f56a2c5622f61cbfbc67cf))
* fix contributing release process and merge duplicate sections ([#686](https://github.com/saeedkolivand/ai-job-hunter-app/issues/686)) ([fd08935](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fd08935e1eff89e233565350f84b5e4538528351))
* fix drifted directory paths, add apps/extension listings, narrow CI path filter ([#683](https://github.com/saeedkolivand/ai-job-hunter-app/issues/683)) ([8161de3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8161de30ee0327bae20cfe5c7ef3004a5fed899d))
* fix stale apps/tauri trees, app-data dir name, and ci badge ([#684](https://github.com/saeedkolivand/ai-job-hunter-app/issues/684)) ([09a1458](https://github.com/saeedkolivand/ai-job-hunter-app/commit/09a1458895a88490c38a84ecbc1fb54e1448e71a))
* refresh the status tracker, de-drift the knowledge base, retire finished audit worklists ([#692](https://github.com/saeedkolivand/ai-job-hunter-app/issues/692)) ([4abedd2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4abedd27d8b5dddb5a65cefa39d44841d6858ed6)), closes [#548](https://github.com/saeedkolivand/ai-job-hunter-app/issues/548) [#549](https://github.com/saeedkolivand/ai-job-hunter-app/issues/549) [#551](https://github.com/saeedkolivand/ai-job-hunter-app/issues/551) [#623](https://github.com/saeedkolivand/ai-job-hunter-app/issues/623) [#563](https://github.com/saeedkolivand/ai-job-hunter-app/issues/563) [#590-594](https://github.com/saeedkolivand/ai-job-hunter-app/issues/590-594) [#687](https://github.com/saeedkolivand/ai-job-hunter-app/issues/687) [#689](https://github.com/saeedkolivand/ai-job-hunter-app/issues/689) [#499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/499) [#618](https://github.com/saeedkolivand/ai-job-hunter-app/issues/618)

## [0.126.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.125.0...v0.126.0) (2026-07-13)

### ✨ Features

* add detector-resistant sampling params for prose generation ([#615](https://github.com/saeedkolivand/ai-job-hunter-app/issues/615)) ([d6102dd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/d6102dd54b2a8b52b810e7ce6d8cef22905e317a))
* add jooble as a byo-key aggregator fallback provider ([#618](https://github.com/saeedkolivand/ai-job-hunter-app/issues/618)) ([7e4c72f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7e4c72f943fcabb3be6154b234c9fd4401c6fc73)), closes [597-#604](https://github.com/saeedkolivand/597-/issues/604)
* ai spend visibility — real per-provider token + estimated cost tracking ([#624](https://github.com/saeedkolivand/ai-job-hunter-app/issues/624)) ([9f93f42](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9f93f42db49beea10f9c5a18930bbb3e400b12ae))
* assisted autofill for application forms from contact profile ([#625](https://github.com/saeedkolivand/ai-job-hunter-app/issues/625)) ([49ba3e6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/49ba3e60e8bdd80be68ece395234a6f5e062ab87))
* bundle a verified company-to-ats-slug seed directory (data only) ([#620](https://github.com/saeedkolivand/ai-job-hunter-app/issues/620)) ([ab54a80](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ab54a8061ff2908698beb181f058b0299088b7d0))
* interview practice mode (mock questions + star answer feedback) ([#623](https://github.com/saeedkolivand/ai-job-hunter-app/issues/623)) ([65bf385](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65bf38502404c3e1c68b0e7167c2731846368f1f)), closes [#617](https://github.com/saeedkolivand/ai-job-hunter-app/issues/617)
* language-aware anti-ai-tell voice + résumé style transfer for prose ([#616](https://github.com/saeedkolivand/ai-job-hunter-app/issues/616)) ([5ddb3d9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5ddb3d9b50236d5458bb1c9e393b44cce8535528))
* mutual hmac handshake for the extension bridge (protocol v2) ([#627](https://github.com/saeedkolivand/ai-job-hunter-app/issues/627)) ([548f841](https://github.com/saeedkolivand/ai-job-hunter-app/commit/548f84196f4ee6e493e04059cab19faa223897c4))
* route the ats seed into company-scoped boards (engine-side) — DO NOT MERGE until disclosure decision ([#621](https://github.com/saeedkolivand/ai-job-hunter-app/issues/621)) ([0dd532b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0dd532b51af0e1c62206a56b8a49c8ccd6dcfcf3))

### 🐛 Bug Fixes

* derive multi-board batch cap from the scraper registry so selecting all boards works ([#629](https://github.com/saeedkolivand/ai-job-hunter-app/issues/629)) ([3e2f325](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3e2f32549a4b8eefdf30a11411240c942ea9e0b7))
* fence the scraped job ad as untrusted input in all prompt builders ([#617](https://github.com/saeedkolivand/ai-job-hunter-app/issues/617)) ([bac6c0a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bac6c0a6992f7b099e66073993319dde59bd69bf))
* parse jooble timezone-less timestamps instead of dropping posted_at ([#619](https://github.com/saeedkolivand/ai-job-hunter-app/issues/619)) ([c6b8b85](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c6b8b85d5037c005772a305691c2f6bfb79b6353))
* remove dead work-type stub, wire monitoring i18n, correct landing license claim ([#614](https://github.com/saeedkolivand/ai-job-hunter-app/issues/614)) ([6c7a9e0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6c7a9e050320aefc12d143c64027c4c201d8ac53))

### 📚 Documentation

* fix architecture drift (rusqlite not drizzle, semantic scoring not hybrid search) ([#628](https://github.com/saeedkolivand/ai-job-hunter-app/issues/628)) ([b17d12f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b17d12f4498387b41254d6add95eb53ca445a8fd))
* sync scraping docs for merged jooble + ats seed work ([#622](https://github.com/saeedkolivand/ai-job-hunter-app/issues/622)) ([9760d38](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9760d38e7bdeb0779964a919299f48217dc1df74)), closes [#618](https://github.com/saeedkolivand/ai-job-hunter-app/issues/618) [#619](https://github.com/saeedkolivand/ai-job-hunter-app/issues/619) [#620](https://github.com/saeedkolivand/ai-job-hunter-app/issues/620) [#621](https://github.com/saeedkolivand/ai-job-hunter-app/issues/621) [#621](https://github.com/saeedkolivand/ai-job-hunter-app/issues/621)

## [0.125.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.124.2...v0.125.0) (2026-07-11)

### ✨ Features

* aria and saffron photo templates with per-template placement (templates pr 4/6) ([#593](https://github.com/saeedkolivand/ai-job-hunter-app/issues/593)) ([4a5d18c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4a5d18c955c270d0bf272fb33acfc612b0c0b6ff))
* cadence and regent single-column templates (templates pr 3/6) ([#592](https://github.com/saeedkolivand/ai-job-hunter-app/issues/592)) ([1172aff](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1172aff7a72ebea50954e612846f88cc113b9137))
* canonical location model with honest per-board location handling ([#602](https://github.com/saeedkolivand/ai-job-hunter-app/issues/602)) ([7abc20e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7abc20e2f80596c4b5247b93dfe8ae458abf550c))
* collapse cross-source duplicate jobs behind one canonical key ([#601](https://github.com/saeedkolivand/ai-job-hunter-app/issues/601)) ([0b13fc3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0b13fc3bb44286b8941ca84baba8563b04c21b64))
* make location broadening and guessed markets visible ([#600](https://github.com/saeedkolivand/ai-job-hunter-app/issues/600)) ([b5e9c38](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b5e9c387282e6c41bfb21e6a46ea85e0c4ce0c3b))
* merge modern into classic and add per-export document accent (templates pr 1/6) ([#590](https://github.com/saeedkolivand/ai-job-hunter-app/issues/590)) ([0eda637](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0eda637072557b64c13e35dc5db54f828ab12785))
* record honest autopilot run status with per-board summaries ([#598](https://github.com/saeedkolivand/ai-job-hunter-app/issues/598)) ([dcd5081](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dcd50817f698a04d314647e85f114c699ec27d41))
* scheduler retry with honest scores and partial-visibility notes ([#604](https://github.com/saeedkolivand/ai-job-hunter-app/issues/604)) ([75ba0f5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/75ba0f5f75e960a2d1b5783c8e414ba246e9470f))
* selectable letter layouts inheriting the resume template palette (templates pr 5/6) ([#594](https://github.com/saeedkolivand/ai-job-hunter-app/issues/594)) ([1adb050](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1adb050e7827640f636470e2efcc624bf2581b8e))
* surface per-board scrape diagnostics in jobs and autopilot views ([#599](https://github.com/saeedkolivand/ai-job-hunter-app/issues/599)) ([f47851b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f47851b803de050f13612e678ea8e2f135ffd484))
* template tiers with grouped gallery and lebenslauf ats toggle fix (templates pr 2/6) ([#591](https://github.com/saeedkolivand/ai-job-hunter-app/issues/591)) ([256ee72](https://github.com/saeedkolivand/ai-job-hunter-app/commit/256ee72fb933ccb95a9ca05d0804094a93a25905))

### 🐛 Bug Fixes

* classic cover letters render the recipient address block again ([#596](https://github.com/saeedkolivand/ai-job-hunter-app/issues/596)) ([f060c8d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f060c8de1f15070bd40a0a8959712ed345a526cb))
* job-search trust quick wins (silent failures, location determinism, dedupe) ([#589](https://github.com/saeedkolivand/ai-job-hunter-app/issues/589)) ([5cf5bdd](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5cf5bdd5ae610c9320251fc7d34b780bc2ba7818))
* live-verified board hygiene with honest failure reasons ([#603](https://github.com/saeedkolivand/ai-job-hunter-app/issues/603)) ([8b1a167](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8b1a16715b0e41117ef397f87cc11e4a6c00f347))
* represent board fetch failures instead of silent zero results ([#597](https://github.com/saeedkolivand/ai-job-hunter-app/issues/597)) ([4245370](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4245370dc79fe7d0b6f9107c7b8b109bf4bccdba))

### 🎨 UI/UX

* autopilot board results behind an info popover ([#611](https://github.com/saeedkolivand/ai-job-hunter-app/issues/611)) ([b002882](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b002882cefd0050ba21870ef31dc2eb31fb6358b))

### 📚 Documentation

* template series closeout (templates pr 6/6) ([#595](https://github.com/saeedkolivand/ai-job-hunter-app/issues/595)) ([8e28429](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8e28429d48462a5db5989c6e8b4cef84f9c5ed24))

## [0.124.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.124.1...v0.124.2) (2026-07-09)

### 🐛 Bug Fixes

* aggregator low-count filtering + resume experience translation ([#588](https://github.com/saeedkolivand/ai-job-hunter-app/issues/588)) ([360dc7e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/360dc7ebd734aab72e3b0286649f2f1956c0c663))

## [0.124.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.124.0...v0.124.1) (2026-07-09)

### 🐛 Bug Fixes

* autopilot aggregator zero-jobs + move export diagnostics to developer settings ([#587](https://github.com/saeedkolivand/ai-job-hunter-app/issues/587)) ([8fb0522](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8fb0522a57d6ea3ed6b56653f3122c96d7566269)), closes [#586](https://github.com/saeedkolivand/ai-job-hunter-app/issues/586) [pre-#586](https://github.com/saeedkolivand/pre-/issues/586)
* **deps:** migrate rustcrypto stack to cipher 0.5 and digest 0.11 ([#585](https://github.com/saeedkolivand/ai-job-hunter-app/issues/585)) ([abc24e1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/abc24e1a2789818d025dcbdcbc60875c80a8ca21)), closes [#579](https://github.com/saeedkolivand/ai-job-hunter-app/issues/579) [#577](https://github.com/saeedkolivand/ai-job-hunter-app/issues/577)
* **deps:** migrate typst family to 0.15 ([#586](https://github.com/saeedkolivand/ai-job-hunter-app/issues/586)) ([794f38e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/794f38e712729fd1ba1c5379db844babb1a34c55))

## [0.124.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.123.0...v0.124.0) (2026-07-08)

### ✨ Features

* copyable email subject and ai select-to-rewrite in apply-by-email ([#565](https://github.com/saeedkolivand/ai-job-hunter-app/issues/565)) ([9395bf4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9395bf45de95c0e991d718c8318f810300a77c79))
* default the company-search toggle on when the model supports web search ([#567](https://github.com/saeedkolivand/ai-job-hunter-app/issues/567)) ([5544c53](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5544c53349c95e8e173732973750ed82cdc6ceb8))
* fix gemini/codex cli providers on windows and add antigravity ([#582](https://github.com/saeedkolivand/ai-job-hunter-app/issues/582)) ([676f71c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/676f71c6c8100e7e438d0f82b14829720796da27))
* resolve full-history audit findings (fixes, cleanups, docs) ([#564](https://github.com/saeedkolivand/ai-job-hunter-app/issues/564)) ([eb70230](https://github.com/saeedkolivand/ai-job-hunter-app/commit/eb7023079ff0c344ec292c676427eb3496e13b83))

### 🐛 Bug Fixes

* **applications:** dedup indeed imports by job id and link docs via fk ([#568](https://github.com/saeedkolivand/ai-job-hunter-app/issues/568)) ([73fb663](https://github.com/saeedkolivand/ai-job-hunter-app/commit/73fb6631294a9293888183a75ef42a14e3ca3d27))
* floor aggregator sub-day date filters to 3 days ([#569](https://github.com/saeedkolivand/ai-job-hunter-app/issues/569)) ([46f7825](https://github.com/saeedkolivand/ai-job-hunter-app/commit/46f7825c9f1eae6f96892ba91d22ead315c40864))

## [0.123.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.122.0...v0.123.0) (2026-07-07)

### ✨ Features

* add opt-in autopilot ai notes for top matches (headless, notify-only) ([#557](https://github.com/saeedkolivand/ai-job-hunter-app/issues/557)) ([7d2d759](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7d2d759968d44e3ff1773a6f570607e918fc0d3d))
* add optional per-question web search to application answers ([#562](https://github.com/saeedkolivand/ai-job-hunter-app/issues/562)) ([4ceeb66](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4ceeb66b221a34d6803c975bf2637cc28a92733f))
* draft a tailored resume in the prep-this-application flow ([#561](https://github.com/saeedkolivand/ai-job-hunter-app/issues/561)) ([125afd4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/125afd46a3d63296b416aae343bb3f1a71228e94))
* humanize generated application text so it reads as authentic human writing ([#563](https://github.com/saeedkolivand/ai-job-hunter-app/issues/563)) ([169f7ae](https://github.com/saeedkolivand/ai-job-hunter-app/commit/169f7ae8e386b47c58b9546f5cf0986f1d063424))

### 🐛 Bug Fixes

* ground salary-lookup currency in the job's country ([#560](https://github.com/saeedkolivand/ai-job-hunter-app/issues/560)) ([f7765e0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f7765e0fee720fbb78f16f77d7f157ce911bea2d)), closes [#551](https://github.com/saeedkolivand/ai-job-hunter-app/issues/551)
* prevent prep-this-application runs from getting stuck at pending ([#558](https://github.com/saeedkolivand/ai-job-hunter-app/issues/558)) ([5cf2534](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5cf2534655bd11f609b1da9c7944180160708796))
* repair feature tour on collapsed sidebar, answer text selection, and rewrite popover stacking ([#559](https://github.com/saeedkolivand/ai-job-hunter-app/issues/559)) ([e949bcf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e949bcfc015bdc78279ef4fa4700795f155cdd7b))

## [0.122.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.121.0...v0.122.0) (2026-07-05)

### ✨ Features

* add agentic tool-calling foundation (provider channel + budgeted loop) ([#552](https://github.com/saeedkolivand/ai-job-hunter-app/issues/552)) ([a6face0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/a6face033944df702c9aaa6cbb008630b1fea44a))
* add prep-application agentic assistant flow with streaming panel ([#555](https://github.com/saeedkolivand/ai-job-hunter-app/issues/555)) ([0fbd7c8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0fbd7c82946ad7cc7547d2b061c26f9755a874a4))
* gate agent write actions behind human-in-the-loop confirmation ([#556](https://github.com/saeedkolivand/ai-job-hunter-app/issues/556)) ([ce0558f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ce0558f31c5ce39d20f2bdafed4f8a98092b08d1))

## [0.121.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.120.0...v0.121.0) (2026-07-04)

### ✨ Features

* give a paste-ready number for salary-expectation answers ([#548](https://github.com/saeedkolivand/ai-job-hunter-app/issues/548)) ([c41bc22](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c41bc22c864dcfd43d3e1e1612b8c2ee70222542))
* ground salary answers in a job's scraped salary range ([#551](https://github.com/saeedkolivand/ai-job-hunter-app/issues/551)) ([b3ed856](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b3ed856690e934f2344e4ef562b47f9ad39344e7)), closes [#6](https://github.com/saeedkolivand/ai-job-hunter-app/issues/6)
* research the market salary range for salary-expectation answers ([#549](https://github.com/saeedkolivand/ai-job-hunter-app/issues/549)) ([4bed556](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4bed556c96a6d2a71b77d9ab7157732739d2e9f5))

### 🐛 Bug Fixes

* rate-limit the ai_research_company web-search command ([#550](https://github.com/saeedkolivand/ai-job-hunter-app/issues/550)) ([7da5c92](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7da5c92f275c4dc8fe16df8ab7b4c691d54605ff))
* restore autopilot list to the applied job on back-navigation ([#546](https://github.com/saeedkolivand/ai-job-hunter-app/issues/546)) ([f7bc03f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f7bc03f9c9e0d7f96abf1ccd144e44ba61d909d5))
* stop project links seeding the contact profile on import ([#547](https://github.com/saeedkolivand/ai-job-hunter-app/issues/547)) ([43a78de](https://github.com/saeedkolivand/ai-job-hunter-app/commit/43a78def8fe8623626718ca5b34edc682d348e2d))
* surface newly found autopilot jobs at the top of the list ([#545](https://github.com/saeedkolivand/ai-job-hunter-app/issues/545)) ([af02e53](https://github.com/saeedkolivand/ai-job-hunter-app/commit/af02e53167532450ba5c5260bfaed2da2056461a))

## [0.120.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.119.0...v0.120.0) (2026-07-02)

### ✨ Features

* add job trust / ghost-job validator with badge ([#530](https://github.com/saeedkolivand/ai-job-hunter-app/issues/530)) ([65bf530](https://github.com/saeedkolivand/ai-job-hunter-app/commit/65bf53014ccffcef7611d56444d3496f413c23f7))
* add pinpoint, rippling, breezy, bamboohr ats board scrapers ([#513](https://github.com/saeedkolivand/ai-job-hunter-app/issues/513)) ([29fe2e5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/29fe2e5770ed74fbe21ae1e7dee00738e74dbded))
* add the muse aggregator job board scraper ([#529](https://github.com/saeedkolivand/ai-job-hunter-app/issues/529)) ([32e1dd3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/32e1dd316215b4f44410df5de77e260922c4820a))
* scraping hardening + workable and comeet boards (21 to 23) ([#535](https://github.com/saeedkolivand/ai-job-hunter-app/issues/535)) ([47111d9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/47111d9a085da96c74c64ce1366f0bbd2dc812ac))

### 🐛 Bug Fixes

* harden rippling scraper against a single malformed row ([#531](https://github.com/saeedkolivand/ai-job-hunter-app/issues/531)) ([75f633e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/75f633e5848c1921386748375e299b0e56052ba0))

### ♻️ Refactors

* rename apps/tauri to apps/desktop and @ajh/tauri to @ajh/desktop ([#512](https://github.com/saeedkolivand/ai-job-hunter-app/issues/512)) ([04e6e78](https://github.com/saeedkolivand/ai-job-hunter-app/commit/04e6e78aed29a22b3f1d370a91823bd89cdf1ef9))

## [0.119.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.118.2...v0.119.0) (2026-06-30)

### ✨ Features

* add apify linkedin aggregator provider (opt-in) ([#510](https://github.com/saeedkolivand/ai-job-hunter-app/issues/510)) ([075e240](https://github.com/saeedkolivand/ai-job-hunter-app/commit/075e24010ea48ba2105a40e8c96c5022ed63c63e))
* export a redacted diagnostics bundle for crash reports ([#509](https://github.com/saeedkolivand/ai-job-hunter-app/issues/509)) ([87f0b97](https://github.com/saeedkolivand/ai-job-hunter-app/commit/87f0b97c4860479723c8df4a6f31f34edd48b0cb))
* apply by email — generate a tailored application email per job ([#508](https://github.com/saeedkolivand/ai-job-hunter-app/issues/508)) ([708c6fc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/708c6fc852f688840db36083b579442ff7ac0d01))

### 🐛 Bug Fixes

* jobs-list scroll restore, clearer selection, rewrite ux ([#506](https://github.com/saeedkolivand/ai-job-hunter-app/issues/506)) ([8dee5d6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/8dee5d672a25755d307147977546b8098b2e4ae3))
* prevent cover-letter extractor panic on multibyte job ads ([#504](https://github.com/saeedkolivand/ai-job-hunter-app/issues/504)) ([f622c5c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f622c5c08421375dd11b5af79a5cac28122eb751))

### 🎨 UI/UX

* align landing fleet authors header with its cards ([6efea88](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6efea88298e029dae55a105b467a09ac7bf8f5f8))

### 📚 Documentation

* bump privacy policy last-updated date ([e640c88](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e640c886d226f978997ab2306fac58361f31ae9c))
* correct extension import mode, disclose native-messaging, note rate budget ([#507](https://github.com/saeedkolivand/ai-job-hunter-app/issues/507)) ([951a480](https://github.com/saeedkolivand/ai-job-hunter-app/commit/951a480726dc850ae0c7c956ddab33d3c0950deb))

## [0.118.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.118.1...v0.118.2) (2026-06-25)

### 🎨 UI/UX

* **extension:** recolor icons to brand teal and regenerate promo cards ([2a68df9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2a68df91a26dc112ab40e3aa1be5e450d4da2edd)), closes [#5bb8b7](https://github.com/saeedkolivand/ai-job-hunter-app/issues/5bb8b7)

## [0.118.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.118.0...v0.118.1) (2026-06-25)

### 🐛 Bug Fixes

* **landing:** center assembly-line token within belt viewport ([0d73544](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0d73544f969560abfb8a52c979660dc7a417e78a))

### 🎨 UI/UX

* **icons:** recolor app and tray icons from purple to brand teal ([0ab036b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0ab036b0282411c8af9fcf7927efa78fec46f8c8)), closes [#5bb8b7](https://github.com/saeedkolivand/ai-job-hunter-app/issues/5bb8b7)
* **landing:** rebuild agent-system as dark ink explainer with drawn assembly line ([67526bb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/67526bb35ed8fa4b4bac0ca60575315523045144))

### 📚 Documentation

* **agents:** correct stale agent count and config drift ([b311945](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b31194564fe3f61824a8083e97360307dcbcf04e))
* drop stale codegraph file count ([81cfb76](https://github.com/saeedkolivand/ai-job-hunter-app/commit/81cfb769d984653240b509a9b7749b8f0e3e8833))
* fix stale semgrep workflow reference in coderabbit config ([30899a9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/30899a95ddc36143172fee5ef17be2a8cf6f5c0e))
* update agent system landing page ([f54032c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f54032c6bdc886df31a709513018eb114ecc8b0e))

## [0.118.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.117.0...v0.118.0) (2026-06-25)

### ✨ Features

* github project import, job-summary fixes, and answer rewrite ([#500](https://github.com/saeedkolivand/ai-job-hunter-app/issues/500)) ([5bbc5c7](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5bbc5c7a69746abacd488481f32bc0a222a33df9)), closes [#236](https://github.com/saeedkolivand/ai-job-hunter-app/issues/236)

## [0.117.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.116.1...v0.117.0) (2026-06-24)

### ✨ Features

* **jobs:** linkedin-style jobs page, viewed dwell, show-more dedup ([#499](https://github.com/saeedkolivand/ai-job-hunter-app/issues/499)) ([be378fb](https://github.com/saeedkolivand/ai-job-hunter-app/commit/be378fb5637673ed443dcc0da56a3cea8026c9d5))

## [0.116.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.116.0...v0.116.1) (2026-06-24)

### 🐛 Bug Fixes

* invalidate the interactions query prefix when clearing interactions ([#487](https://github.com/saeedkolivand/ai-job-hunter-app/issues/487)) ([ca3c686](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ca3c686b8379001a3d2155e2bc8a0bf2ebdb01d8))
* **landing:** a11y-floor pass across all pages and harden the frontend standard ([#489](https://github.com/saeedkolivand/ai-job-hunter-app/issues/489)) ([0c9e2ab](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0c9e2ab16289ee66d492e186357a42db5cbdc6bd))
* **landing:** point agent-system links to root and add favicons ([#493](https://github.com/saeedkolivand/ai-job-hunter-app/issues/493)) ([03b617f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/03b617feca583ace855efe91d1763bf2b4b88cbf))
* **landing:** resolve the re-audit second-pass a11y findings and 2 regressions ([#490](https://github.com/saeedkolivand/ai-job-hunter-app/issues/490)) ([20b299d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/20b299d5e2aeb51fc40ee6b374d010d69df72351))
* **landing:** restore straight quotes so the creature film plays ([#492](https://github.com/saeedkolivand/ai-job-hunter-app/issues/492)) ([e84b518](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e84b518b63d8027d20a5e9741d62ee0b8d085425)), closes [#endcard](https://github.com/saeedkolivand/ai-job-hunter-app/issues/endcard)

## [0.116.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.115.1...v0.116.0) (2026-06-24)

### ✨ Features

* jobs split view, markdown descriptions, on-demand scoring, and linux/steam deck support ([#486](https://github.com/saeedkolivand/ai-job-hunter-app/issues/486)) ([bc6c9e8](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bc6c9e8789b39f85c208967163a067d3da6a1f18))

## [0.115.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.115.0...v0.115.1) (2026-06-23)

### 🐛 Bug Fixes

* **autopilot:** forward country to aggregator + stop keyword-prefill (with dep bump, landing OG fix) ([#483](https://github.com/saeedkolivand/ai-job-hunter-app/issues/483)) ([bc5e00e](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bc5e00e1040936ed59ee4dfef71b36f71fe75d86))
* **autopilot:** match manual-search filters and surface zero-result reasons ([#484](https://github.com/saeedkolivand/ai-job-hunter-app/issues/484)) ([16ebdf7](https://github.com/saeedkolivand/ai-job-hunter-app/commit/16ebdf751de96dc998f9f6b3e477517c95f6e243)), closes [pre-#483](https://github.com/saeedkolivand/pre-/issues/483) [#483](https://github.com/saeedkolivand/ai-job-hunter-app/issues/483)
* **autopilot:** redact standalone credential tokens in scrape diagnostics ([#485](https://github.com/saeedkolivand/ai-job-hunter-app/issues/485)) ([b53e296](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b53e296b023f83930f9fc574c922fc7c9284ca92)), closes [#484](https://github.com/saeedkolivand/ai-job-hunter-app/issues/484)

## [0.115.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.114.0...v0.115.0) (2026-06-23)

### ✨ Features

* auto-commit preview edits and add referral improve-with-ai ([#476](https://github.com/saeedkolivand/ai-job-hunter-app/issues/476)) ([bc78377](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bc7837727cb151e430f14e86542ce85bae993f4d))

### 🐛 Bug Fixes

* buffer cold-start deep-link autopilot focus so it isn't lost ([#477](https://github.com/saeedkolivand/ai-job-hunter-app/issues/477)) ([f15e83d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f15e83d190cf720aa3eb0af4d6e6253664b9ce10))
* show aggregator in autopilot; centralize board and date-filter constants ([#473](https://github.com/saeedkolivand/ai-job-hunter-app/issues/473)) ([99e7286](https://github.com/saeedkolivand/ai-job-hunter-app/commit/99e7286d3a68571af4de811362d41c94a9d156b5))

### 🎨 UI/UX

* flat white content surfaces in light mode + invalid-field borders ([#482](https://github.com/saeedkolivand/ai-job-hunter-app/issues/482)) ([e49dac1](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e49dac1687d7bb3ba7fcb17e97a5e805211f3aa0))

### ♻️ Refactors

* centralize credential slot names in @ajh/shared via codegen ([#472](https://github.com/saeedkolivand/ai-job-hunter-app/issues/472)) ([5299a13](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5299a13cdb04e239761e5a45c2ed28915b551324))
* centralize data-testid literals into @ajh/test-ids package ([#471](https://github.com/saeedkolivand/ai-job-hunter-app/issues/471)) ([1198158](https://github.com/saeedkolivand/ai-job-hunter-app/commit/11981580c5f2c5dc53579c95932129557ce69855))
* centralize timeouts/durations and use section/stage registries ([#474](https://github.com/saeedkolivand/ai-job-hunter-app/issues/474)) ([1196b8c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1196b8c901b0f39e49c79b9e3e674797160ec8d3))
* replace the native splash window with an in-app overlay ([#475](https://github.com/saeedkolivand/ai-job-hunter-app/issues/475)) ([48f9158](https://github.com/saeedkolivand/ai-job-hunter-app/commit/48f9158f178aff1ccdaa1a6f2dc349d1b29c1c7b))

## [0.114.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.113.0...v0.114.0) (2026-06-22)

### ✨ Features

* settings search, theme-aware splash, aggregator default + tailoring fix, extension polish ([#470](https://github.com/saeedkolivand/ai-job-hunter-app/issues/470)) ([ca59779](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ca59779f66c173afedf177895ee75c5d42dcfc1f))

## [0.113.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.112.0...v0.113.0) (2026-06-21)

### ✨ Features

* **jobs:** prompt for adzuna key in onboarding and scrape form ([#466](https://github.com/saeedkolivand/ai-job-hunter-app/issues/466)) ([e0bafe6](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e0bafe681649bb1b681ee73cc941bae4105679b1))
* **scraping:** add adzuna and jsearch aggregator with key settings ([#465](https://github.com/saeedkolivand/ai-job-hunter-app/issues/465)) ([be2ff48](https://github.com/saeedkolivand/ai-job-hunter-app/commit/be2ff48b44e94fd3f16e8e857388e273203713a3))
* **scraping:** add company identifier for company-scoped boards ([#464](https://github.com/saeedkolivand/ai-job-hunter-app/issues/464)) ([06c5617](https://github.com/saeedkolivand/ai-job-hunter-app/commit/06c5617a1aaf505621fb0a6767f0c8c56cf438e5))

### 🐛 Bug Fixes

* **jobs:** persist scrape results across navigation ([#463](https://github.com/saeedkolivand/ai-job-hunter-app/issues/463)) ([bce7a1c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bce7a1c6575ff33e3786bf4f74f8525a9de7dc37))
* **scraping:** harden company-scoped boards (ssrf, fan-out caps, stale events) ([#467](https://github.com/saeedkolivand/ai-job-hunter-app/issues/467)) ([ea681ef](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ea681ef2c4961e20293ede4e394cb16873f550c4)), closes [#464](https://github.com/saeedkolivand/ai-job-hunter-app/issues/464)

### ♻️ Refactors

* **scraping:** retire 5 anti-bot board scrapers covered by the aggregator ([#469](https://github.com/saeedkolivand/ai-job-hunter-app/issues/469)) ([bd3c344](https://github.com/saeedkolivand/ai-job-hunter-app/commit/bd3c34424d28f3a169b78e2fed06edb407525309))

### 📚 Documentation

* **scraping:** document company-scoped boards and the aggregator ([#468](https://github.com/saeedkolivand/ai-job-hunter-app/issues/468)) ([e1e2b1f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/e1e2b1fa7e82de9365efd76daa868323b72245bd)), closes [463-#467](https://github.com/saeedkolivand/463-/issues/467)

## [0.112.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.111.1...v0.112.0) (2026-06-21)

### ✨ Features

* **jobs:** disable scrape until required boards are logged in ([#458](https://github.com/saeedkolivand/ai-job-hunter-app/issues/458)) ([7e12ad5](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7e12ad56defc776cf096a500fc5b41cd5850abdc))
* **jobs:** repair broken job boards and gate logged-out scraping ([#462](https://github.com/saeedkolivand/ai-job-hunter-app/issues/462)) ([0e3535f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0e3535f2642266a974b5610f16adcc07371276e3)), closes [#458](https://github.com/saeedkolivand/ai-job-hunter-app/issues/458)
* **scraping:** scrape multiple job boards per run with rate-limit hardening ([#455](https://github.com/saeedkolivand/ai-job-hunter-app/issues/455)) ([92bf979](https://github.com/saeedkolivand/ai-job-hunter-app/commit/92bf97973d9e2843c2940ae68cac7df98cbf4149))
* **scraping:** surface per-board login requirement in jobs picker ([#449](https://github.com/saeedkolivand/ai-job-hunter-app/issues/449)) ([eff970d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/eff970d3036404bc728c53b91bfdd2e72a10d63a))

### 🐛 Bug Fixes

* **ai:** make cli-agent stream cancellable and move gemini auth to header ([#443](https://github.com/saeedkolivand/ai-job-hunter-app/issues/443)) ([92df12a](https://github.com/saeedkolivand/ai-job-hunter-app/commit/92df12a3bdfe0e45ada1b494cb16aa18340cb997))
* **data:** surface partial restore failures instead of reporting success ([#434](https://github.com/saeedkolivand/ai-job-hunter-app/issues/434)) ([44afc66](https://github.com/saeedkolivand/ai-job-hunter-app/commit/44afc6613c018b32c7e74e5d588877211cd22ed8))
* **extension:** validate token format in background settoken handler ([#444](https://github.com/saeedkolivand/ai-job-hunter-app/issues/444)) ([928cfb2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/928cfb28670616af5142b32dd75338a8bc8a0c83))
* **i18n:** add the glassdoor board label ([#457](https://github.com/saeedkolivand/ai-job-hunter-app/issues/457)) ([11ab8c0](https://github.com/saeedkolivand/ai-job-hunter-app/commit/11ab8c0a38b2acf9be49a2d96b6d4c92086e0baf)), closes [#456](https://github.com/saeedkolivand/ai-job-hunter-app/issues/456)
* **job-match:** align evidence grounding with scorer and add guidance framing ([#442](https://github.com/saeedkolivand/ai-job-hunter-app/issues/442)) ([2dd85c2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/2dd85c20dddc3b0b835f7cd3ce36452fbba0e9fa)), closes [#447](https://github.com/saeedkolivand/ai-job-hunter-app/issues/447)
* **jobs:** list glassdoor in the board picker ([#456](https://github.com/saeedkolivand/ai-job-hunter-app/issues/456)) ([b9e90be](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b9e90be42edb32c5f726378a68d646015a05804b)), closes [#455](https://github.com/saeedkolivand/ai-job-hunter-app/issues/455)
* **menu:** gate the menu_take_pending poll to macos only ([#451](https://github.com/saeedkolivand/ai-job-hunter-app/issues/451)) ([f9050ba](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f9050ba21a6cb83afe5270323dd6208515c460a6))
* **prompts:** truncate oversized sections and strip fenced code blocks ([#446](https://github.com/saeedkolivand/ai-job-hunter-app/issues/446)) ([448a428](https://github.com/saeedkolivand/ai-job-hunter-app/commit/448a428094303c334e7a61504c01ff5dd1a78bbe))
* **renderer:** a11y, i18n, and design-token fixes across renderer and ui ([#439](https://github.com/saeedkolivand/ai-job-hunter-app/issues/439)) ([91d8669](https://github.com/saeedkolivand/ai-job-hunter-app/commit/91d86694679039565236745c9d8bd0df8cd1e32d))
* **resume:** preserve literal markdown chars and resolve region-suffixed locales ([#441](https://github.com/saeedkolivand/ai-job-hunter-app/issues/441)) ([9664d21](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9664d218a716a97ba54a4884b78459d082f1e9c8))
* **scraping:** close glassdoor browser on error and share linkedin rate limiter ([#436](https://github.com/saeedkolivand/ai-job-hunter-app/issues/436)) ([62f3ff4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/62f3ff46cadd417efe4cc3664ce45dcf52238cd5))
* **scraping:** preserve caller headers and stream-cap http responses ([#454](https://github.com/saeedkolivand/ai-job-hunter-app/issues/454)) ([9b40e7b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9b40e7bdbdbe5d2a2672694d2c9d3aad664a1fea))
* **scraping:** repair drifted board scrapers and add live smoke tests ([#450](https://github.com/saeedkolivand/ai-job-hunter-app/issues/450)) ([b9817a9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b9817a9fb2bf2dfcac863b9343d30863504b05a1))
* **security:** restrict system_open_external to http and https schemes ([#435](https://github.com/saeedkolivand/ai-job-hunter-app/issues/435)) ([44aa347](https://github.com/saeedkolivand/ai-job-hunter-app/commit/44aa3472fa11f43c991e22f8f83134b4ba98db3e))
* **ui:** keep modal open when a text-selection drag ends on the backdrop ([#452](https://github.com/saeedkolivand/ai-job-hunter-app/issues/452)) ([7d43d60](https://github.com/saeedkolivand/ai-job-hunter-app/commit/7d43d6081ae1620a58ac1d944c4ea53a9a8c7178))

### ⚡ Performance

* **db:** run sqlite off the async runtime and speed up store hot paths ([#437](https://github.com/saeedkolivand/ai-job-hunter-app/issues/437)) ([c2ac215](https://github.com/saeedkolivand/ai-job-hunter-app/commit/c2ac215aef402b92d9228211d56aef40db520547))

### 🎨 UI/UX

* clarify autopilot wizard target labels ([#453](https://github.com/saeedkolivand/ai-job-hunter-app/issues/453)) ([31285b9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/31285b948570c02b2a9447e86cd10bfd57270b55))

### ♻️ Refactors

* dedupe now_ms, job-id, and renderer doc helpers ([#438](https://github.com/saeedkolivand/ai-job-hunter-app/issues/438)) ([67a6a6b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/67a6a6b83d386755e40a961dea80691de8a95d9a))

### 📚 Documentation

* add scraping endpoint reconnaissance for all 20 boards ([#461](https://github.com/saeedkolivand/ai-job-hunter-app/issues/461)) ([5002ff9](https://github.com/saeedkolivand/ai-job-hunter-app/commit/5002ff9fac50e1b1102c9500f8357733d2694003))
* capture fleet-audit decisions and intentional simplifications ([#448](https://github.com/saeedkolivand/ai-job-hunter-app/issues/448)) ([4ffa4fc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/4ffa4fc609d2444bf3872962c3bc7af2edfd6045))

## [0.111.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.111.0...v0.111.1) (2026-06-19)

### 🐛 Bug Fixes

* cut release for pending extension bridge auth fix and ui polish ([1db08ee](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1db08eec778b68815a3eca0b3319b11d8ae1e12f))

## [0.111.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.110.0...v0.111.0) (2026-06-19)

### ✨ Features

* sponsorship, agent-system redesign, landing perf, i18n parity ([#431](https://github.com/saeedkolivand/ai-job-hunter-app/issues/431)) ([6999cc2](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6999cc22be610a1e2a263ac111d139f7260ba6a2))

## [0.110.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.109.4...v0.110.0) (2026-06-19)

### ✨ Features

* add a download button to each saved resume in the uploader ([#423](https://github.com/saeedkolivand/ai-job-hunter-app/issues/423)) ([89b1824](https://github.com/saeedkolivand/ai-job-hunter-app/commit/89b1824a3e991d37e46d2fed565ca12a74871247))
* add a global back button to the titlebar ([#421](https://github.com/saeedkolivand/ai-job-hunter-app/issues/421)) ([6d426bf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/6d426bfb493bdb0dab8fb434b13102610c8dd6b6))
* apply pending extension updates immediately ([#425](https://github.com/saeedkolivand/ai-job-hunter-app/issues/425)) ([0907e7b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/0907e7b86955c252959406aa30b67372cf42bcea))
* collapsible sidebar with persisted state ([#424](https://github.com/saeedkolivand/ai-job-hunter-app/issues/424)) ([1663caf](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1663cafab2ecad6f54de09c12854cdf07f9dc190))
* harden extension job import and gate release behind a manual trigger ([#418](https://github.com/saeedkolivand/ai-job-hunter-app/issues/418)) ([f54b3f4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/f54b3f4f3b97f0bdd076f9a57095d86ed3b76bb6))
* persist the job-ad summary and add a language selector ([#426](https://github.com/saeedkolivand/ai-job-hunter-app/issues/426)) ([9793258](https://github.com/saeedkolivand/ai-job-hunter-app/commit/979325846b92eaf4a9747abd46ad8a475216be84))

### 🐛 Bug Fixes

* keep the autopilot edit wizard open on backdrop click ([#420](https://github.com/saeedkolivand/ai-job-hunter-app/issues/420)) ([ce87b82](https://github.com/saeedkolivand/ai-job-hunter-app/commit/ce87b82dfc67a4521197865271d09de01cb88071))
* let users change a stored provider key in settings in place ([#422](https://github.com/saeedkolivand/ai-job-hunter-app/issues/422)) ([1254338](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1254338b99b5a1c9e5938fe14d22f5db4ba8315e))

### ⚡ Performance

* reduce aurora background blur on retina displays ([#427](https://github.com/saeedkolivand/ai-job-hunter-app/issues/427)) ([b30287c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b30287c7c71dea0dd9239ad5fb184678169a55ef))

### 📚 Documentation

* sync readme scripts with current package.json ([#419](https://github.com/saeedkolivand/ai-job-hunter-app/issues/419)) ([9bf78f4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9bf78f442b33994476409b9b8aae382e9bb9a0a2))

## [0.109.4](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.109.3...v0.109.4) (2026-06-18)

### 🐛 Bug Fixes

* keep app chrome fixed and drop redundant results referral button ([#417](https://github.com/saeedkolivand/ai-job-hunter-app/issues/417)) ([886f091](https://github.com/saeedkolivand/ai-job-hunter-app/commit/886f091f030a34cd4411d0262aa2cae03a812133))

## [0.109.3](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.109.2...v0.109.3) (2026-06-18)

### 🐛 Bug Fixes

* keep popup views hidden, scroll small viewports, drop autopilot auto-apply copy ([#416](https://github.com/saeedkolivand/ai-job-hunter-app/issues/416)) ([366c5e4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/366c5e4c6f51d395b9906e375783204e9f573091))

## [0.109.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.109.1...v0.109.2) (2026-06-17)

### ⚡ Performance

* emit social card as compressed jpeg to cut og image 83% ([#415](https://github.com/saeedkolivand/ai-job-hunter-app/issues/415)) ([028256f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/028256fa9fd0ae3aca3cefc28de3e3f553f58d3d))

## [0.109.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.109.0...v0.109.1) (2026-06-17)

### 🐛 Bug Fixes

* firefox-on-windows extension connectivity (native-host launch detection) ([#412](https://github.com/saeedkolivand/ai-job-hunter-app/issues/412)) ([df6863f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/df6863f33041af87761808a3b539da169dc6ab26))

## [0.109.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.108.1...v0.109.0) (2026-06-17)

### ✨ Features

* editable job-ad summary tabs + custom application questions ([#396](https://github.com/saeedkolivand/ai-job-hunter-app/issues/396)) ([fdffe6c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/fdffe6c8e0ab407e3192b6fae5eac81a4e0196d1)), closes [#403](https://github.com/saeedkolivand/ai-job-hunter-app/issues/403)

## [0.108.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.108.0...v0.108.1) (2026-06-17)

### 🐛 Bug Fixes

* **extension:** remove "looking for the desktop app" searching placeholder ([#395](https://github.com/saeedkolivand/ai-job-hunter-app/issues/395)) ([77d3149](https://github.com/saeedkolivand/ai-job-hunter-app/commit/77d3149d58d26738069b90fbc690cb58054e2acc)), closes [#view-searching](https://github.com/saeedkolivand/ai-job-hunter-app/issues/view-searching)

## [0.108.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.107.0...v0.108.0) (2026-06-17)

### ✨ Features

* redesign resume input to library-first card ([#393](https://github.com/saeedkolivand/ai-job-hunter-app/issues/393)) ([1f8f01f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/1f8f01f26cedbc43140b259d5b65609de8f9d456))

### 📚 Documentation

* responsive layout conventions + ModalShell slot API ([#392](https://github.com/saeedkolivand/ai-job-hunter-app/issues/392)) ([77a5d89](https://github.com/saeedkolivand/ai-job-hunter-app/commit/77a5d893f86bff6b04fb6a93d121d0663a8df4b4)), closes [#391](https://github.com/saeedkolivand/ai-job-hunter-app/issues/391)

## [0.107.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.106.0...v0.107.0) (2026-06-17)

### ✨ Features

* app-wide window-resize responsiveness + scroll-to-top nav ([#391](https://github.com/saeedkolivand/ai-job-hunter-app/issues/391)) ([b79dab4](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b79dab462fff0bd6d8a19eafefeb2c830f20f4ee))

## [0.106.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.105.0...v0.106.0) (2026-06-16)

### ✨ Features

* import selected job from board list views + reset/pairing fixes ([#390](https://github.com/saeedkolivand/ai-job-hunter-app/issues/390)) ([dfc837d](https://github.com/saeedkolivand/ai-job-hunter-app/commit/dfc837d5d87aebf4d60aea34a70ca78b7a8ada97))

## [0.105.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.104.3...v0.105.0) (2026-06-16)

### ✨ Features

* native-messaging transport for firefox https-only mode ([#387](https://github.com/saeedkolivand/ai-job-hunter-app/issues/387)) ([96274db](https://github.com/saeedkolivand/ai-job-hunter-app/commit/96274db22c8bf3d5b1dbd715610e086eae324afc))

## [0.104.3](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.104.2...v0.104.3) (2026-06-16)

### 🎨 UI/UX

* slim the extension offline state and move retry to a header icon ([#386](https://github.com/saeedkolivand/ai-job-hunter-app/issues/386)) ([b56349c](https://github.com/saeedkolivand/ai-job-hunter-app/commit/b56349c0e6e71bb8fe95984679e2ec251db260ee))

## [0.104.2](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.104.1...v0.104.2) (2026-06-16)

### 🐛 Bug Fixes

* import jobs as applications only, sidebar nav, tab order, popup UX + Firefox launch ([#385](https://github.com/saeedkolivand/ai-job-hunter-app/issues/385)) ([465ea0b](https://github.com/saeedkolivand/ai-job-hunter-app/commit/465ea0b7eed5b97e92cde3f776df14c98f62d180))

## [0.104.1](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.104.0...v0.104.1) (2026-06-16)

### 🐛 Bug Fixes

* download page button seam + serialize release main pushes ([#384](https://github.com/saeedkolivand/ai-job-hunter-app/issues/384)) ([3f8227f](https://github.com/saeedkolivand/ai-job-hunter-app/commit/3f8227fe10099896e3db8cc885b691afb947800a))

## [0.104.0](https://github.com/saeedkolivand/ai-job-hunter-app/compare/v0.103.0...v0.104.0) (2026-06-16)

### ✨ Features

* ui improvements across applications, settings, jobs, onboarding, and the design system ([#383](https://github.com/saeedkolivand/ai-job-hunter-app/issues/383)) ([22298c3](https://github.com/saeedkolivand/ai-job-hunter-app/commit/22298c3d7a3da96649f75cefc93ea59e67eebf8f)), closes [#2ea36b](https://github.com/saeedkolivand/ai-job-hunter-app/issues/2ea36b) [#0f6b3f](https://github.com/saeedkolivand/ai-job-hunter-app/issues/0f6b3f) [#f7a325](https://github.com/saeedkolivand/ai-job-hunter-app/issues/f7a325) [#c2740a](https://github.com/saeedkolivand/ai-job-hunter-app/issues/c2740a) [#272729](https://github.com/saeedkolivand/ai-job-hunter-app/issues/272729) [#1a1a1d](https://github.com/saeedkolivand/ai-job-hunter-app/issues/1a1a1d) [#366569](https://github.com/saeedkolivand/ai-job-hunter-app/issues/366569) [#ba9249](https://github.com/saeedkolivand/ai-job-hunter-app/issues/ba9249)

### 📚 Documentation

* landing seo/social/a11y polish + relicense to polyform noncommercial 1.0.0 ([#382](https://github.com/saeedkolivand/ai-job-hunter-app/issues/382)) ([9b542cc](https://github.com/saeedkolivand/ai-job-hunter-app/commit/9b542ccd84fca93edc67bb314cf4a1f348268feb))
