#!/usr/bin/env python3
"""Génère le site multipage d'Ismaïl Oujdi Immobilier.

Usage : python3 site-src/build.py   (depuis la racine du dépôt)
Chaque fichier de site-src/pages/ devient /<slug>/index.html (index.html à la racine pour « accueil »).
La 1re ligne d'un fichier de page est un commentaire JSON : <!--{"title":..., "desc":..., "nav":..., "head":...}-->
Les coordonnées et réglages communs sont dans CONF ci-dessous.
"""
import json, pathlib, re, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'site-src' / 'pages'
SITE_URL = 'https://cotentin-chasse-immo.netlify.app'  # à remplacer par le nom de domaine définitif

CONF = {
    'nom': 'Ismaïl Oujdi',
    'marque': 'Ismaïl Oujdi Immobilier',
    'tel': '06 21 13 68 32',
    'telHref': 'tel:+33621136832',
    'email': 'ismail.oujdi@immobilier.email',
    'whatsapp': 'https://wa.me/33621136832',
    'rsac': '878 351 204 — RSAC de Cherbourg',
    'baremePdf': 'https://www.lesportecles.com/bareme-des-honoraires/825.pdf?user_id=94655',
    'pagePorteclés': 'https://www.lesportecles.com/agents/2315-ismail-oujdi-50100-cherbourg-en-cotentin-france',
    # Prix au m² D'EXEMPLE pour l'estimation en ligne : à remplacer par les données DVF / la connaissance du conseiller
    'prixM2': {'Cherbourg-en-Cotentin': 2100, 'Tourlaville': 2200, 'Équeurdreville-Hainneville': 2000, 'La Glacerie': 2150,
               'Querqueville': 2050, 'La Hague': 2000, 'Les Pieux': 1900, 'Flamanville': 1850, 'Le Rozel': 2200,
               'Valognes': 1850, 'Bricquebec-en-Cotentin': 1500, 'Montebourg': 1600, 'Le Vast': 1500,
               'Saint-Pierre-Église': 1750, 'Barfleur': 2600, 'Saint-Vaast-la-Hougue': 2900, 'Quettehou': 2100,
               'Martinvast': 2000, 'Tollevast': 1950},
    # Barème D'EXEMPLE [plafond du prix, valeur, mode] — le PDF officiel du conseiller fait foi
    'bareme': [[50000, 4000, 'forfait'], [100000, 7, 'pct'], [200000, 5.5, 'pct'], [350000, 5, 'pct'], [1e12, 4.5, 'pct']],
}

NAV = [
    ('acheter', '/acheter/', 'Acheter', [('/acheter/', 'Tous les biens', 'Maisons, appartements, immeubles'),
                                          ('/carte/', 'Carte des biens', 'Tous les biens de la région sur une carte'),
                                          ('/acheter/?type=Maison', 'Maisons', 'Avec jardin, de ville, de campagne'),
                                          ('/recherche-sur-mesure/', 'Recherche sur mesure', 'Je cherche pour vous, même hors annonces'),
                                          ('/acheter/?favs=1', 'Mes favoris', 'Les biens que vous avez sauvegardés')]),
    ('vendre', '/vendre/', 'Vendre', [('/estimation/', 'Estimer mon bien', 'Fourchette en 1 min, avis de valeur sous 48 h'),
                                       ('/vendre/', 'Vendre avec moi', 'Méthode, diffusion, suivi jusqu\'à l\'acte'),
                                       ('/vendre/#rapide', 'Vente rapide', 'Succession, mutation, travaux'),
                                       ('/honoraires/', 'Honoraires', 'Barème clair et calculateur')]),
    ('chasse', '/recherche-sur-mesure/', 'Recherche sur mesure', None),
    ('investir', '/investir/', 'Investir', None),
    ('secteurs', '/secteurs/', 'Secteurs', None),
    ('conseiller', '/conseiller/', 'Votre conseiller', None),
]


def header(active):
    items = []
    for key, href, label, sub in NAV:
        cls = ' class="on" aria-current="page"' if key == active else ''
        if sub:
            s = ''.join(f'<li><a href="{h}"><b>{t}</b><small>{d}</small></a></li>' for h, t, d in sub)
            items.append(f'<li><a href="{href}"{cls}>{label} ▾</a><ul class="sub">{s}</ul></li>')
        else:
            items.append(f'<li><a href="{href}"{cls}>{label}</a></li>')
    c = CONF
    return f'''<a class="skip" href="#main">Aller au contenu</a>
<div class="topbar"><div class="wrap"><span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> Cherbourg-en-Cotentin &amp; tout le Nord-Cotentin <span class="hide-m">· Conseiller indépendant du réseau Les Porteclés</span></span>
<span><a href="{c['telHref']}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg> {c['tel']}</a><span class="hide-m"> · <a href="mailto:{c['email']}">{c['email']}</a></span></span></div></div>
<header class="hdr"><div class="wrap">
 <a class="logo" href="/" aria-label="{c['marque']} — accueil"><span class="mk">IO</span><span><b>Ismaïl Oujdi</b><small>Conseiller immobilier · Cotentin</small></span></a>
 <nav aria-label="Navigation principale"><ul class="menu">{''.join(items)}<li class="hide-d" style="padding:14px 0"><a class="btn acc block" href="/estimation/">Estimation gratuite</a></li></ul></nav>
 <div class="hdr-actions"><a class="fav-link" href="/acheter/?favs=1" aria-label="Mes favoris">♡<i data-fav-count hidden>0</i></a>
 <a class="btn acc cta-h" href="/estimation/">Estimation gratuite</a><button class="burger" aria-label="Menu" aria-expanded="false">☰</button></div>
</div></header>'''


def footer():
    c = CONF
    return f'''<footer class="foot"><div class="wrap">
 <div class="cols">
  <div><a class="logo" href="/"><span class="mk">IO</span><span><b>Ismaïl Oujdi</b><small>Conseiller immobilier · Cotentin</small></span></a>
   <p style="margin-top:14px">Vente, achat, estimation et recherche sur mesure à Cherbourg-en-Cotentin et dans tout le Nord-Cotentin. Un seul interlocuteur, de la première visite à la remise des clés.</p>
   <a href="{c['telHref']}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg> {c['tel']}</a><a href="mailto:{c['email']}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg> {c['email']}</a><a href="{c['whatsapp']}" rel="noopener" target="_blank"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg> WhatsApp</a></div>
  <div><h4>Acheter</h4><a href="/acheter/">Biens à vendre</a><a href="/carte/">Carte des biens</a><a href="/recherche-sur-mesure/">Recherche sur mesure</a><a href="/investir/">Investissement locatif</a><a href="/secteurs/">Secteurs du Cotentin</a></div>
  <div><h4>Vendre</h4><a href="/estimation/">Estimation gratuite</a><a href="/vendre/">Vendre avec moi</a><a href="/vendre/#rapide">Vente rapide</a><a href="/honoraires/">Honoraires</a></div>
  <div><h4>Infos</h4><a href="/conseiller/">Qui suis-je ?</a><a href="/faq/">Questions fréquentes</a><a href="/contact/">Contact &amp; rendez-vous</a><a href="/mentions-legales/">Mentions légales</a><a href="/crm/" rel="nofollow">Espace conseiller</a></div>
 </div>
 <div class="legal"><span>© <span data-year></span> Ismaïl Oujdi — agent commercial indépendant en immobilier (EI), mandataire de SAS Immobilier Email (réseau Les Porteclés) · RSAC {c['rsac']}.</span>
 <span><a href="/honoraires/">Barème des honoraires</a> · <a href="/mentions-legales/">Mentions légales &amp; confidentialité</a></span></div>
</div></footer>
<div class="mbar"><a class="btn ghost" href="{c['telHref']}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Appeler</a><a class="btn ghost" href="/acheter/"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg> Biens</a><a class="btn acc" href="/estimation/">Estimer</a></div>
<div class="fab"><a href="{c['whatsapp']}" rel="noopener" target="_blank" aria-label="Écrire sur WhatsApp"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg></a></div>'''


def page(meta, body, slug):
    url = SITE_URL + ('/' if slug == 'accueil' else f'/{slug}/')
    title, desc = meta['title'], meta['desc']
    conf_js = json.dumps({k: CONF[k] for k in ('tel', 'telHref', 'email', 'whatsapp', 'prixM2', 'bareme')}, ensure_ascii=False)
    ld = {"@context": "https://schema.org", "@type": "RealEstateAgent", "name": CONF['marque'], "telephone": "+33621136832",
          "email": CONF['email'], "url": SITE_URL, "areaServed": "Cotentin, Manche",
          "address": {"@type": "PostalAddress", "addressLocality": "Cherbourg-en-Cotentin", "postalCode": "50100", "addressCountry": "FR"}}
    robots = '<meta name="robots" content="noindex">' if meta.get('noindex') else ''
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">{robots}
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&amp;fit=crop&amp;w=1200&amp;q=70">
<meta name="theme-color" content="#13233a">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%230f6b72'/%3E%3Ctext x='32' y='42' font-family='Arial' font-weight='700' font-size='28' fill='white' text-anchor='middle'%3EIO%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&amp;family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/io.css">
<style>@media(min-width:1241px){{.hide-d{{display:none}}}}</style>
{meta.get('head', '')}
<script>window.IO_CONF={conf_js};</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
{header(meta.get('nav'))}
<main id="main">
{body}
</main>
{footer()}
<script src="/assets/js/io.js" defer></script>
</body>
</html>
'''


def build():
    out = []
    for f in sorted(SRC.glob('*.html')):
        raw = f.read_text(encoding='utf-8')
        m = re.match(r'<!--(\{.*?\})-->\s*', raw, re.S)
        meta, body = json.loads(m.group(1)), raw[m.end():]
        for k, v in CONF.items():
            if isinstance(v, str):
                body = body.replace('{{' + k + '}}', v)
        slug = f.stem
        dest = ROOT / ('index.html' if slug == 'accueil' else '404.html' if slug == '404' else f'{slug}/index.html')
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(page(meta, body, slug), encoding='utf-8')
        if not meta.get('noindex'):
            out.append(SITE_URL + ('/' if slug == 'accueil' else f'/{slug}/'))
        print('✓', dest.relative_to(ROOT))
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in out) + '</urlset>\n', encoding='utf-8')
    (ROOT / 'robots.txt').write_text(f'User-agent: *\nDisallow: /crm/\nDisallow: /propositions/\nSitemap: {SITE_URL}/sitemap.xml\n', encoding='utf-8')
    print('✓ sitemap.xml, robots.txt')


if __name__ == '__main__':
    build()
