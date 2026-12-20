# Unified Operations Hub

Production Hub v1.0.1 for Inventory v2.0.1, Order v2.0.1, and Prep v1.2.1, based on owner-certified Visual Consistency and Header Standardization TEST Revision 1 (cbdaa5f2cd77a00e8e5043a6224460733ff0d290; physical verification 24/24). Morning and Afternoon Prep are available. Afternoon mapping is an uncertified manager field trial, not a validated consumption schedule.

Production uses a separate installation, cache and database. Install from GitHub Pages rather than removing any existing app. Export private backups from the original Home Screen apps, then restore in the corresponding production module only if desired. Morning and Afternoon Prep use separate backups. Do not restore TEST data into production or commit any store information.

The production workflow builds from the immutable TEST commit, verifies the pinned sources, recertifies the three calculators, validates the production transform, and checks every live file after deployment. Deployment is limited to the main branch of this repository.

The immutable production-pins.json records every file hash and released commit. The existing certified TEST reference/mapped and 82-scenario browser suites run unchanged before the production build regenerates from the three new production trees. The production smoke suite checks actual module versions, header artwork bytes, responsive spacing, connectivity, theme persistence, navigation and offline operation. No TEST branches or data are modified.
