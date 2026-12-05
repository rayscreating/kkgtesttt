# KKG Project: website

The website of KKG Project sh.p.k. (kkg.al): a static site in Albanian.

## Deploying

No build step, no server code, no database. Serve this folder's root as it is, with any web server (Apache, Nginx, cPanel `public_html`, and so on). `index.html` is the home page and `404.html` is the not-found page.

| Page | Content |
|---|---|
| `index.html` | Home, with the 3D map of the projects |
| `kompania.html` | About the company and its clients |
| `sherbimet.html` | Services |
| `projektet.html` | All projects |
| `kontakt.html` | Contact |

`diorama/` holds the 3D map and the 360° project models, and `assets/` holds the images and scripts.

The contact form opens the visitor's own mail app, so it needs no mail server.
