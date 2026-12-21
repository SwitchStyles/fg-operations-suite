# Unified Operations Hub v1.0.2 — Production physical iPhone verification
Navigation/Layout Refinement Revision 1 + production-only four-icon navigation

Owner-certified TEST source: 40ad76f46483fe2d31cd321c11397ccf951e2bcb (24/24 TEST physical checks reported passed). Production results are pending. Record the full deployed production commit from Build diagnostics and match it to the successful stamped Pages run before testing.

Open the existing production Home Screen Hub. First export private backups to Files from Inventory, Order and both Prep modes as appropriate. Do not delete or reinstall the Hub, clear its data, upload store backups, or restore practice fixtures into production. Use non-destructive checks of existing values and preserve all operational records. If new data is needed for a check, use a separately saved backup/recoverable non-operational entry.

1. In-place controlled update from Hub v1.0.1 to v1.0.2; Home Screen icon/identity unchanged.
2. Home Screen shows Production v1.0.2 and Build diagnostics matches the deployed full production commit and immutable TEST source.
3. Top bar contains exactly four branded icons: Hub, Inventory, Order, Prep, in that order; no Migration/Build Diagnostics/developer module in the top bar.
4. Hub Home active indicator is red; exact artwork, title, and dashboard card images match existing branding.
5. Inventory active indicator red; top bar precedes calculator header.
6. Order active indicator red; top bar precedes calculator header.
7. Prep active indicator red; top bar precedes calculator header.
8. Bring over your data (Migration) is at bottom of Home, opens correct guidance, and returns to Hub without another window.
9. Build diagnostics is at bottom of Home, opens correct pins, theme, refresh and update controls; returns to Hub.
10. Direct module-to-module switching and back to Hub occurs in the same installed app.
11. Compact Production, storage, network and update indicators legible; warnings not clipped.
12. Correct calculator versions: Inventory 2.0.1, Order 2.0.1, Prep 1.2.1; no TEST Hub identity in production.
13. Light theme and exact icon/active state remain legible and readable.
14. Dark theme and exact icon/active state remain legible; theme persists on relaunch.
15. Portrait, landscape, safe areas and keyboard transitions have no clipping or horizontal overflow.
16. Inventory Quick Count current item, result, Next/Previous and keyboard remain usable without unwanted shifts.
17. Existing Inventory counts, calibration, history, settings and recovery backups retain their values.
18. Order existing forecasts, yields, safety stock, history and calculations are retained; keyboard and navigation work.
19. Prep Morning existing forecast, carryover, completion and history retained; keyboard/manual scroll stable through status updates.
20. Prep Afternoon existing store field trial and separate synthetic workspace remain isolated; carryover, history, buffers and mode selection survive reopening.
21. Immediate navigation after a non-destructive, recoverable edit saves correctly; reopen and verify storage across modules.
22. Private backup export/recovery controls and Prep daily/weekly print/PDF remain usable; do not overwrite live data to test a restore.
23. After offline assets ready, airplane mode: open Hub, all calculators, both Prep modes and navigate; cached data and calculations remain available. Reconnect; no unrequested update activation.
24. Original standalone apps and TEST Hub still open separately with original identities, data, settings and caches unaffected.

Record PASS/FAIL for each numbered check; report any failure without clearing storage. Production release is already authorized; physical production verification remains a separate gate for any subsequent work.
