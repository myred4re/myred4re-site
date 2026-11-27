# myred4re — a daily Ferrari fan journal

Static site for **www.myred4re.com**. It is a fan site, not affiliated with Ferrari S.p.A.

The featured Ferrari photograph and model fact rotate once a day (America/New_York midnight). Some days the photograph is Michael Schumacher during his Ferrari years (1996–2006). A smaller “A moment in red” card also rotates daily through verified Schumacher-at-Ferrari stats and famous races. A “F1 Family Contest” card and header link open the family pick-’em spreadsheet (Rob, Connor, and Amanda) in a new tab. Formula 1 results and standings load in the browser from the free Jolpica / Ergast-compatible API. Headlines are written to `data/news.json` (a snapshot ships with the site; a GitHub Action refreshes it daily), including a Schumacher watch group when recent headlines exist.

## What to host it on

**Recommended: GitHub Pages** (free). Reasons:

- The site is only HTML, CSS, JS, and JSON. No server is required.
- F1 data is fetched in the visitor’s browser (the Jolpica API sends `Access-Control-Allow-Origin: *`).
- The daily car rotation is computed in the browser from `data/images.json`, including several Schumacher-at-Ferrari photographs so he appears on some days in the hero. A smaller Schumacher moment card uses `data/schumacher.json`. No cron job is needed for images, results, or that card.
- News RSS feeds do **not** allow browser requests (no CORS). A once-a-day GitHub Action writes `data/news.json` into the repo, which Pages then serves from the same origin.
- You can leave the domain’s nameservers at GoDaddy, so existing email records stay untouched.

Cloudflare Pages or Netlify would also work. They are not better enough here to justify a second account. Do **not** move nameservers to Cloudflare just to host this site — that would mean copying every mail-related DNS record and is an easy way to break email.

You do **not** need to buy GoDaddy Website Builder, cPanel, or a hosting plan.

## Accounts

- **GoDaddy** — you already have this (the domain, and personal email). You will only change DNS records in the control panel. Do not change nameservers.
- **GitHub** — a free personal account, if you do not already have one. Create a public repository, upload this folder, turn on Pages, and turn on Actions.
- No Cloudflare, Netlify, or Google account is required for the recommended setup.

## Publish on GitHub Pages

1. Create a GitHub repository (for example `myred4re-site`) and upload everything in this folder, including the `.github/workflows` directory.
2. In the repo: **Settings → Pages**. Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Under **Custom domain**, enter `www.myred4re.com` and save. GitHub will use the included `CNAME` file. After DNS is pointed here, tick **Enforce HTTPS**.
4. Optional but recommended: in your GitHub account **Settings → Pages**, verify the `myred4re.com` domain (GitHub will ask you to add a TXT record). Do this *before* or right after adding the custom domain, so nobody else can claim it.
5. Make sure Actions are enabled so the daily news workflow can run. You can also trigger **Update Ferrari news** manually from the Actions tab.

## DNS at GoDaddy (do this after the GitHub custom domain is saved)

Stay in **DNS Management** for `myred4re.com`. **Do not change nameservers** — they should remain `ns17.domaincontrol.com` and `ns18.domaincontrol.com`.

If the domain is still set to **Parked** or **Forwarding**, turn that off first. The site currently loads GoDaddy’s parking lander, which is what put the current apex A records in place. If parking stays on, GoDaddy may overwrite the new records.

### Change these records only

**Apex (`@` / `myred4re.com`) — replace the current parking A records**

Delete the existing A records:

| Type | Name | Current value (remove) |
|------|------|-------------------------|
| A | `@` | `15.197.148.33` |
| A | `@` | `3.33.130.190` |

Add GitHub Pages IPs:

| Type | Name | Value |
|------|------|--------|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |

**`www` — change the CNAME target**

| Type | Name | Change from | Change to |
|------|------|-------------|-----------|
| CNAME | `www` | `myred4re.com` | `YOUR_GITHUB_USERNAME.github.io` |

Use your GitHub username, not the repository name. Example: if the account is `robmonroe`, the target is `robmonroe.github.io`.

If GitHub asks for a domain-verification TXT record, add that TXT and nothing else.

DNS can take up to a few hours (occasionally up to 24) to propagate. Then GitHub can issue a certificate and **Enforce HTTPS** will stay on.

### Do not touch these (email)

These records are live and should be left exactly as they are:

- **MX** for `@` → `mx1-usg2.ppe-hosted.com`, `mx2-usg2.ppe-hosted.com`, `mx3-usg2.ppe-hosted.com` (Proofpoint)
- **TXT** for `@` → SPF (`v=spf1 include:_spf-usg2.ppe-hosted.com include:secureserver.net ~all`)
- **TXT** for `@` → `NETORGFT7272094.onmicrosoft.com` (Microsoft 365)
- **TXT** for `_dmarc` → current DMARC policy
- **CNAME** `autodiscover` → `autodiscover.outlook.com`
- **CNAME** `mail` → `pop.secureserver.net`
- **CNAME** `email` → `email.secureserver.net`
- **CNAME** `webmail` → `webmail.secureserver.net`
- **CNAME** `sip` / `lyncdiscover` and the `_sip._tls` / `_sipfederationtls._tcp` SRV records (Microsoft 365 / Teams)

Changing any of those can break personal email on this domain.

## Local preview

```bash
cd myred4re-site
python3 -m http.server 8765
# open http://127.0.0.1:8765/
```

To refresh headlines by hand:

```bash
python3 scripts/update_news.py
```

## Credits and data sources

- Photographs: Wikimedia Commons, each with author and license in `data/images.json` and on the page.
- Formula 1: [Jolpica F1 API](https://api.jolpi.ca/ergast/f1/).
- News: Google News RSS for Ferrari F1 and, when available, Michael Schumacher, stored as `data/news.json`.
- Schumacher at Ferrari: `data/schumacher.json` moments, with win/title/result figures checked against the Jolpica F1 API.
