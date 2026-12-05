# KKG Project: website

The website of KKG Project sh.p.k. (kkg.al): a static site in Albanian.

## Deploying

No build step, no server code, no database. Serve this folder's root as it is, with any web server (Apache, Nginx, cPanel `public_html`, and so on). `index.html` is the home page and `404.html` is the not-found page.

The site is in Albanian and English. Each page has its English twin, and each visitor is sent to their own language automatically (a switch in the header changes it):

| Albanian | English | Content |
|---|---|---|
| `index.html` | `en.html` | Home, with the 3D map of the projects |
| `kompania.html` | `company.html` | About the company and its clients |
| `sherbimet.html` | `services.html` | Services |
| `projektet.html` | `projects.html` | All projects |
| `kontakt.html` | `contact.html` | Contact |

`sitemap.xml` and `robots.txt` are for search engines and assume the site is served at `https://kkg.al/`. After it goes live, submit `https://kkg.al/sitemap.xml` in Google Search Console.

`diorama/` holds the 3D map and the 360° project models, and `assets/` holds the images and scripts.

The contact form opens the visitor's own mail app, so it needs no mail server.
