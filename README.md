# Unified Operations Hub

Production Hub v1.0.2, Navigation and Layout Refinement Revision 1. Source: owner-certified TEST commit `40ad76f46483fe2d31cd321c11397ccf951e2bcb` (3,196 regression executions passed; owner reported 24/24 physical iPhone checks passed). The production-only refinement is explicitly approved: the primary bar contains exactly Operations Hub, Inventory, Order and Prep, using the pinned artwork and red active-module state. Bring over your data (Migration) and Build diagnostics remain at the bottom of the Home Screen. Utility routes have no false current-module state.

Inventory v2.0.1, Order v2.0.1, and Prep v1.2.1 remain pinned to their certified standalone production commits. Morning and Afternoon Prep remain available; Afternoon mapping is an uncertified manager field trial, not a validated consumption schedule.

Production keeps the preceding installation identity, scope, database names and schema, backup formats, local preferences and cache namespace. Update in place; do not delete an installed Hub or clear its storage. Export private backups before updating. The standalone calculators and TEST Hub are separate and remain unchanged. Never upload store information or restore TEST practice data into production.

The protected workflow runs the entire 3,196-execution reference, mapped and Hub suite against the immutable TEST source, including the original keyboard/scroll regressions and added worker-readiness checks. All original regression assertions remain intact. The previous production-only mapped Firefox timing workaround is no longer invoked; the certified TEST runner is used unchanged. The workflow verifies all 126 file hashes against the three immutable production trees; the one approved omitted historical Order note is independently read/hash-verified from its original repository, never copied or deployed.

Production smoke and actual v1.0.1-to-v1.0.2 upgrade rehearsal run in Chromium, Firefox and WebKit. They use the preceding verified Pages artifact from run 50686337124, not operational store data, and assert controlled update consent, exact artwork, primary navigation, Home-only utilities, data/backup parity, both Prep workspaces, theme, offline functionality, rollback cache retention and standalone/TEST isolation. The artifact must remain available for this release rehearsal; no weaker synthetic fallback is used. A failed job blocks publishing. Only the protected main branch of this repository may deploy, and each published URL is checked byte-for-byte against the stamped manifest.

Production physical verification is pending owner execution. See [the 24-check checklist](docs/navigation-layout-r1-production-physical.md).

## v1.0.3 Production — Prep Holiday Import Hotfix

This production-only integration promotes the certified standalone Prep v1.2.2 hotfix. The certified TEST Hub v1.0.2 source remains the immutable baseline for original reference/mapped/Hub regressions (3,196 executions). The original 126-file source reconciliation remains intact, and the new standalone Prep pin is independently verified file-by-file before applying the existing Hub adapter. Only Prep runtime files and release metadata are updated. Additional 33 exact holiday Node tests run against the assembled Hub runtime, and the production smoke now exercises holiday summary/split import, closure calculation, daily and weekly PDF preview and adjacent operating day navigation in all three engines. Actual prior v1.0.2 published artifact is used for controlled update rehearsal, preserving all prior production data, including field-trial and synthetic workspace histories. No TEST repository, Inventory or Order standalone source is modified. The four-icon navigation and Home-only Migration and Build Diagnostics remain unchanged.

An omitted calendar date bounded by complete source dates is CLOSED. An unknown edge date stays unavailable. Existing backups remain valid; new holiday records need Prep v1.2.2 or newer. Export private backups before upgrading.

## v1.0.4 — Hub icon-only production release

Owner-certified TEST source: 7c9dfd51fd99c53c28c2b6d1552dddcfda5c070f (5/5 physical iPhone checks passed). Promote the 180, 192, 512 and maskable 512 PNGs, dashboard favicon and manifest without changing module pins or storage identity. All reference/mapped checks, 197 Hub Node checks, 108 browser checks per engine, 33 holiday Node checks, production smoke and controlled data-preserving upgrade rehearsal remain required. The preceding Pages artifact is no longer listed; capture the actual stamped live v1.0.3 production assets, verify every file against the manifest and verify the exact prior commit. No standalone repo or TEST modification is permitted.

## v1.0.5 Production — Prep Calendar Week View Revision 1

Promotes the certified Hub TEST release with pinned Prep v1.3.0 (original TEST source fa02082), including the native holiday hotfix; the historical overlay is retained for audit only, not applied to this newer source. Inventory and Order pins remain unchanged. The production gate re-runs all reference/mapped/Hub lanes and the actual prior v1.0.4 → v1.0.5 upgrade test across three engines, including preservation of existing module data, Calendar preference, and offline function. See [physical verification](docs/calendar-week-r1-physical.md).

## v1.0.6 — Prep Backup Identity Hotfix Revision 1

Promotes the certified Hub TEST build with Prep v1.3.1. Explicit environment-specific filename policy is transformed back to PRODUCTION at promotion; synthetic safeguards and existing storage remain unchanged. Full reference, mapped and Hub regression gates, actual prior-build upgrade rehearsal, production smoke and 33 holiday assertions remain required. See [physical verification](docs/backup-identity-r1-physical.md).
