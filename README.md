# Smart Pet Shop BD

Website for Smart Pet Shop BD (Chak Mirpur, Dhaka) – cat food, cat litter, toys and pet supplies.

- Static site on Cloudflare Pages (free). Product data in `data/*.json`.
- Admin panel at `/admin/` (password = Cloudflare Pages secret `ADMIN_PASSWORD`). Saves go to Workers KV (binding `DATA`); `functions/data/[file].js` serves KV data over the repo JSON, `functions/images/u/[name].js` serves uploaded images.
