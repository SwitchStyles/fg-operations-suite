# Hub v1.0.8 production — physical iPhone verification

Certified TEST source: ba56a54134cd2ffc1228bef2e0a9d2a9632616b3. Production Order source: 34ae69fbec18405dc39015e11e766d96f319d664.
Only report passing checks after testing the deployed production build. Export private backups first; do not delete the installed Hub, clear storage, or import TEST practice data into production.

1. Update the installed production Hub in place, accepting the verified update when offered.
2. Confirm v1.0.8 Production, expected stamped commit and no TEST identity.
3. Confirm Inventory v2.1.0, Order v2.0.2 and Prep v1.3.1 in diagnostics.
4. Confirm Order pin 34ae69fbec18 and unchanged Inventory/Prep source pins.
5. Verify exactly four navigation icons; Migration and Diagnostics remain at Home bottom.
6. Verify existing Order sales forecasts, counts, final quantities and delivery dates.
7. Verify six new default yields: HB buns 1842/box, pickles 9741/case, potatoes 767/bag, beef 710/case, cheese 4689/case, tomatoes 7981/case.
8. Verify eight other default yields and custom product order/values remain unchanged.
9. Verify exact partial-unit yields: HB bag 184.2/rack 921, pickle jar 2435.25, cheese sleeve 1172.25.
10. Verify safety stock preferences, overrides and desired sales coverage.
11. Verify order suggestions, rounding, normal and holiday scheduling.
12. Verify historical order details and CSV export retain saved original values.
13. Verify backup export; test restore only on a safely backed-up practice state, never overwrite live work using synthetic data.
14. Verify Inventory calibration, current counts, history and multi-container totals.
15. Verify Prep Morning/Afternoon data, import, calendar and PDF/backup behavior.
16. Verify theme, saves, reopening and offline navigation among all three modules.
17. Verify TEST and standalone apps are unchanged, and production has no synthetic tooling in navigation.
18. Close/reopen Hub; verify new version, saved states and no unexpected reset.

Custom rows matching the old defaults exactly cannot be distinguished from an unmodified default; do not reset custom settings to force values. Old backup restore retains its saved yield values. Report any mismatch before depending on updated production for ordering.
