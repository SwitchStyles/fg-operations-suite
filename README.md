# Unified Operations Hub

Production Hub for Inventory v2.0.0, Order v2.0.0, and Prep v1.2.0, built from owner-certified Hub TEST Revision 3 (5db05b625fb1d51a208d254162132f91b954319b). Morning and Afternoon Prep are available. Afternoon mapping is an uncertified manager field trial, not a validated consumption schedule.

Production uses a separate installation, cache and database. Install from GitHub Pages rather than removing any existing app. Export private backups from the original Home Screen apps, then restore in the corresponding production module only if desired. Morning and Afternoon Prep use separate backups. Do not restore TEST data into production or commit any store information.

The production workflow builds from the immutable TEST commit, verifies the pinned sources, recertifies the three calculators, validates the production transform, and checks every live file after deployment. Deployment is limited to the main branch of this repository.
