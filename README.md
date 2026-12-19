# Smart Pet Shop BD

Website for Smart Pet Shop BD (Chak Mirpur, Dhaka) – cat food, cat litter, toys and pet supplies.

- Static site on Cloudflare Pages (free). Product data in `data/*.json`.
- Admin panel at `/admin/` (password set in Cloudflare Pages env `ADMIN_PASSWORD`); saves commit to this repo via `functions/api/save.js` using env `GITHUB_TOKEN`, `GITHUB_REPO`, `GITHUB_BRANCH`.
