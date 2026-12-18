#!/usr/bin/env python3
"""Génère le site multipage d'Ismaïl Oujdi Immobilier.

Usage : python3 site-src/build.py   (depuis la racine du dépôt)
Chaque fichier de site-src/pages/ devient /<slug>/index.html (index.html à la racine pour « accueil »).
La 1re ligne d'un fichier de page est un commentaire JSON : <!--{"title":..., "desc":..., "nav":..., "head":..., "hero":true}-->
  - "hero": true  -> en-tête transparent posé sur une photo plein écran
Jetons utilisables dans les pages : {{tel}}, {{email}}… (valeurs de CONF), {{ico:nom}} (icône SVG),
{{communes_grid}}, {{communes_grid_home}}, {{stat_vendus}}, {{stat_total}}, {{stat_dispo}}.
Les 12 pages communes (/secteurs/<commune>/) sont générées à partir de site-src/communes.py.
"""
import json, math, pathlib, re, html, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from icons import ico  # noqa: E402
from communes import COMMUNES, PHOTOS  # noqa: E402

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
               'Barneville-Carteret': 2400, 'Martinvast': 2000, 'Tollevast': 1950},
    # Barème D'EXEMPLE [plafond du prix, valeur, mode] — le PDF officiel du conseiller fait foi
    'bareme': [[50000, 4000, 'forfait'], [100000, 7, 'pct'], [200000, 5.5, 'pct'], [350000, 5, 'pct'], [1e12, 4.5, 'pct']],
}

# Menu : 4 entrées. (clé, lien, libellé, sous-menu [(lien, icône, titre, description)])
NAV = [
    ('acheter', '/acheter/', 'Acheter', [
        ('/acheter/', 'search', 'Tous les biens', 'Maisons, appartements, immeubles'),
        ('/carte/', 'map', 'Carte des biens', 'Tous les biens de la région sur la carte'),
        ('/recherche-sur-mesure/', 'target', 'Recherche sur mesure', 'Je cherche pour vous, même hors annonces'),
        ('/investir/', 'trend', 'Investir', 'Immeubles de rapport, petites surfaces'),
        ('/secteurs/', 'pin', 'Les communes', '12 communes du Nord-Cotentin à la loupe')]),
    ('vendre', '/vendre/', 'Vendre', [
        ('/vendre/', 'key', 'Vendre avec moi', "Méthode, diffusion, suivi jusqu'à l'acte"),
        ('/estimation/', 'euro', 'Estimation gratuite', 'Fourchette en 1 minute, avis de valeur sous 48 h'),
        ('/vendre/#rapide', 'zap', 'Vente rapide', 'Succession, mutation, travaux'),
        ('/honoraires/', 'file', 'Honoraires', 'Barème clair et calculateur')]),
    ('estimer', '/estimation/', 'Estimer', None),
    ('ismail', '/conseiller/', 'Ismaïl', [
        ('/conseiller/', 'user', 'Qui suis-je ?', 'Votre conseiller dans le Cotentin'),
        ('/conseiller/#avis', 'star', 'Avis clients', 'Ce que disent vendeurs et acquéreurs'),
        ('/faq/', 'help', 'Questions fréquentes', 'Estimer, vendre, acheter, investir'),
        ('/contact/#rdv', 'cal', 'Contact et rendez-vous', 'Choisissez un créneau en ligne')]),
]
NAVMAP = {'acheter': 'acheter', 'chasse': 'acheter', 'investir': 'acheter', 'secteurs': 'acheter', 'carte': 'acheter',
          'vendre': 'vendre', 'honoraires': 'vendre', 'estimer': 'estimer', 'ismail': 'ismail', 'conseiller': 'ismail'}
TABS = [('acheter', '/acheter/', 'search', 'Biens'), ('carte', '/carte/', 'map', 'Carte'),
        ('estimation', '/estimation/', 'euro', 'Estimer'), ('contact', '/contact/#rdv', 'cal', 'RDV'),
        ('tel', CONF['telHref'], 'phone', 'Appeler')]
TABMAP = {'acheter': 'acheter', 'annonce': 'acheter', 'carte': 'carte', 'estimation': 'estimation', 'contact': 'contact'}

LOGO = '<span class="mk">IO</span><span><b>Ismaïl Oujdi</b><small>Conseiller immobilier · Cotentin</small></span>'
CHERBOURG = (49.6386, -1.6163)
A_LIEU = {'les-pieux': 'aux Pieux', 'le-vast': 'au Vast', 'saint-vaast-la-hougue': 'à Saint-Vaast et dans le Val de Saire'}


def lieu(c):
    return A_LIEU.get(c['slug'], 'à ' + c['court'])


def header(active):
    items = []
    for key, href, label, sub in NAV:
        on = ' class="on" aria-current="page"' if key == active else ''
        if sub:
            s = ''.join(f'<a href="{h}"><span class="si">{ico(i)}</span><span><b>{t}</b><small>{d}</small></span></a>' for h, i, t, d in sub)
            items.append(f'<li><a href="{href}"{on}>{label}{ico("chev", "i chev")}</a><div class="sub">{s}</div></li>')
        else:
            items.append(f'<li><a href="{href}"{on}>{label}</a></li>')
    c = CONF
    return f'''<a class="skip" href="#main">Aller au contenu</a>
<header class="hdr"><div class="wrap hdr-in">
 <a class="logo" href="/" aria-label="{c['marque']}, accueil">{LOGO}</a>
 <nav class="nav" aria-label="Navigation principale"><ul class="menu">{''.join(items)}</ul></nav>
 <div class="hdr-act"><a class="ic-btn fav" href="/acheter/?favs=1" aria-label="Mes favoris">{ico('heart')}<i data-fav-count hidden>0</i></a>
 <a class="btn call" href="{c['telHref']}">{ico('phone')} {c['tel']}</a>
 <button class="burger" type="button" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="mnav"><span></span></button></div>
</div></header>'''


def mnav():
    blocks = []
    for key, href, label, sub in NAV:
        if sub:
            extra = [('/acheter/?favs=1', 'heart', 'Mes favoris', 'Les biens que vous avez sauvegardés')] if key == 'acheter' else []
            s = ''.join(f'<a href="{h}"><b>{t}</b><small>{d}</small></a>' for h, i, t, d in sub + extra)
            blocks.append(f'<details><summary>{label}{ico("chev")}</summary><div class="mn-sub">{s}</div></details>')
        else:
            blocks.append(f'<a class="mn-a" href="{href}">Estimer mon bien{ico("right")}</a>')
    c = CONF
    return f'''<div class="mnav" id="mnav" role="dialog" aria-modal="true" aria-label="Menu" inert>
 <div class="mnav-h"><a class="logo" href="/">{LOGO}</a><button class="mnav-x" type="button" aria-label="Fermer le menu">{ico('x')}</button></div>
 <nav class="mnav-b" aria-label="Menu principal">{''.join(blocks)}</nav>
 <div class="mnav-f"><a class="btn acc" href="/estimation/">Estimation gratuite</a><a class="btn ghost" href="{c['telHref']}">{ico('phone')} Appeler</a><a class="btn ghost" href="{c['whatsapp']}" target="_blank" rel="noopener">{ico('chat')} WhatsApp</a></div>
</div>'''


def tabbar(slug):
    cur = TABMAP.get(slug)
    out = []
    for key, href, icon, label in TABS:
        cls = (['tb-acc'] if key == 'estimation' else []) + (['on'] if key == cur else [])
        attr = (f' class="{" ".join(cls)}"' if cls else '') + (' aria-current="page"' if key == cur else '')
        out.append(f'<a href="{href}"{attr}><span class="tbi">{ico(icon)}</span>{label}</a>')
    return f'<nav class="tabbar" aria-label="Raccourcis">{"".join(out)}</nav>'


def footer():
    c = CONF
    coms = ''.join(f'<a href="/secteurs/{x["slug"]}/">{x["court"]}</a>' for x in COMMUNES[:7])
    return f'''<footer class="foot"><div class="wrap">
 <div class="cols">
  <div><a class="logo" href="/">{LOGO}</a>
   <p style="margin:14px 0 10px;max-width:340px">Vente, achat, estimation et recherche sur mesure à Cherbourg-en-Cotentin et dans tout le Nord-Cotentin. Un seul interlocuteur, de la première visite à la remise des clés.</p>
   <a href="{c['telHref']}">{ico('phone')} {c['tel']}</a><a href="mailto:{c['email']}">{ico('mail')} {c['email']}</a><a href="{c['whatsapp']}" rel="noopener" target="_blank">{ico('chat')} WhatsApp</a></div>
  <div><h4>Acheter</h4><a href="/acheter/">Biens à vendre</a><a href="/carte/">Carte des biens</a><a href="/recherche-sur-mesure/">Recherche sur mesure</a><a href="/investir/">Investissement locatif</a><a href="/acheter/?favs=1">Mes favoris</a></div>
  <div><h4>Vendre</h4><a href="/estimation/">Estimation gratuite</a><a href="/vendre/">Vendre avec moi</a><a href="/vendre/#rapide">Vente rapide</a><a href="/honoraires/">Honoraires</a><a href="/contact/?sujet=estimation#rdv">Prendre rendez-vous</a></div>
  <div><h4>Communes</h4>{coms}<a href="/secteurs/">Toutes les communes</a></div>
  <div><h4>Ismaïl</h4><a href="/conseiller/">Qui suis-je ?</a><a href="/conseiller/#avis">Avis clients</a><a href="/faq/">Questions fréquentes</a><a href="/contact/">Contact et rendez-vous</a><a href="/crm/" rel="nofollow">Espace conseiller</a></div>
 </div>
 <div class="legal"><span>© <span data-year></span> Ismaïl Oujdi, agent commercial indépendant en immobilier (EI), mandataire de SAS Immobilier Email (réseau Les Porteclés) · RSAC {c['rsac']}.</span>
 <span><a href="/honoraires/">Barème des honoraires</a> · <a href="/mentions-legales/">Mentions légales et confidentialité</a></span></div>
</div></footer>
<div class="fab"><a href="{c['whatsapp']}" rel="noopener" target="_blank" aria-label="Écrire sur WhatsApp">{ico('chat')}</a></div>'''


def page(meta, body, slug, path=None):
    path = ('' if slug == 'accueil' else slug) if path is None else path
    url = SITE_URL + '/' + (path + '/' if path else '')
    title, desc = meta['title'], meta['desc']
    conf = {k: CONF[k] for k in ('tel', 'telHref', 'email', 'whatsapp', 'prixM2', 'bareme')}
    conf['secteurs'] = [{'slug': x['slug'], 'nom': x['nom'], 'court': x['court'], 'prix': x['prix'], 'communes': x['communes'],
                         'quartiers': x.get('quartiers', []), 'centre': x['centre']} for x in COMMUNES]
    conf_js = json.dumps(conf, ensure_ascii=False, separators=(',', ':'))
    ld = {"@context": "https://schema.org", "@type": "RealEstateAgent", "name": CONF['marque'], "telephone": "+33621136832",
          "email": CONF['email'], "url": SITE_URL, "image": SITE_URL + "/assets/img/ismail-oujdi.jpg", "areaServed": "Cotentin, Manche",
          "address": {"@type": "PostalAddress", "addressLocality": "Cherbourg-en-Cotentin", "postalCode": "50100", "addressCountry": "FR"}}
    robots = '<meta name="robots" content="noindex">' if meta.get('noindex') else ''
    img = SITE_URL + meta.get('image', '/assets/img/ismail-oujdi.jpg')
    cls = ['p-' + slug.replace('/', '-')] + (['hdr-over'] if meta.get('hero') else [])
    pre = f'<link rel="preload" as="image" href="{meta["preload"]}">' if meta.get('preload') else ''
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">{robots}
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:site_name" content="{CONF['marque']}"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{img}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#26303B">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%2326303B'/%3E%3Ctext x='32' y='42' font-family='Arial' font-weight='700' font-size='28' fill='white' text-anchor='middle'%3EIO%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/io.css">{pre}
{meta.get('head', '')}
<script>window.IO_CONF={conf_js};document.documentElement.classList.add('js');setTimeout(function(){{if(!window.IO)document.documentElement.classList.remove('js')}},4000)</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>{meta.get('ld', '')}
</head>
<body class="{' '.join(cls)}">
{header(NAVMAP.get(meta.get('nav', ''), ''))}
<main id="main">
{body}
</main>
{footer()}
{tabbar(slug)}
{mnav()}
<script src="/assets/js/io.js" defer></script>
</body>
</html>
'''


# ---------------------------------------------------------------- communes
def km(a, b):
    r = 6371
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp, dl = p2 - p1, math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def fr(n):
    return f'{n:,}'.replace(',', '\u202f')


def by_slug(s):
    return next(c for c in COMMUNES if c['slug'] == s)


def town_card(c, cls='town reveal'):
    ph = PHOTOS.get(c['slug'])
    if ph:
        im = f'<div class="im"><img src="{ph[0]}" alt="{html.escape(c["nom"])}" loading="lazy" width="800" height="600"></div>'
    else:
        im = f'<div class="im loc" style="background-image:url(/assets/img/communes/{c["slug"]}.svg),url(/assets/img/communes/base.svg)" role="img" aria-label="Situation de {html.escape(c["nom"])} dans le Cotentin"></div>'
    pm = CONF['prixM2'].get(c['prix'])
    data = f' data-communes="{html.escape("|".join(c["communes"]))}" data-quartiers="{html.escape("|".join(c["quartiers"]))}"'
    return (f'<a class="{cls}" href="/secteurs/{c["slug"]}/"{data}>{im}<div class="bd"><h3>{c.get("titre", c["nom"])}</h3>'
            f'<p>{c["sous"]}</p><div class="px">{f"<span><b>{fr(pm)} €/m²</b> indicatif</span>" if pm else ""}<span data-town-count></span></div></div></a>')


def communes_grid(slugs=None, cls='towns'):
    lst = [by_slug(s) for s in slugs] if slugs else COMMUNES
    return f'<div class="{cls}">' + ''.join(town_card(c) for c in lst) + '</div>'


def matches(a, c):
    q = str(a.get('quartier') or '')
    if c['quartiers'] and any(x.lower() in q.lower() for x in c['quartiers']):
        return True
    if c['quartiers']:
        return a.get('commune') in c['communes'] and not q
    return a.get('commune') in c['communes']


def commune_page(c, annonces):
    nom, titre = c['nom'], c.get('titre', c['nom'])
    ph = PHOTOS.get(c['slug'])
    pm = CONF['prixM2'].get(c['prix'])
    dist = round(km(c['centre'], CHERBOURG))
    n_dispo = sum(1 for a in annonces if matches(a, c) and not re.search(r'vendu|compromis', str(a.get('statut', '')), re.I))
    est = '/estimation/?ville=' + c['prix'].replace(' ', '+')
    if ph:
        bg = f'<div class="bg" style="background-image:url(\'{ph[0]}\')"></div>'
        credit = f'<p class="credit">Photo : {html.escape(ph[1])}, {html.escape(ph[2])} (<a href="{ph[3]}" rel="noopener" target="_blank">source</a>)</p>'
    else:
        bg = f'<div class="bg sat" data-hero-map="{c["centre"][0]},{c["centre"][1]},{c["zoom"]}"></div>'
        credit = ''
    mapdata = html.escape(json.dumps({'centre': c['centre'], 'zoom': c['zoom'], 'geo': c['geo'], 'communes': c['communes'],
                                      'quartiers': c['quartiers'], 'nom': nom}, ensure_ascii=False))
    f3 = ('<div><b>1<sup>re</sup> ville</b><small>de la Manche, tous services</small></div>' if c['slug'] == 'cherbourg-en-cotentin'
          else f'<div><b>{dist} km</b><small>du centre de Cherbourg, à vol d\'oiseau</small></div>')
    faq = ''.join(f'<details><summary>{q}</summary><p>{r}</p></details>' for q, r in c['faq'])
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in c['faq']]}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Accueil", "item": SITE_URL + "/"},
        {"@type": "ListItem", "position": 2, "name": "Communes", "item": SITE_URL + "/secteurs/"},
        {"@type": "ListItem", "position": 3, "name": titre, "item": f"{SITE_URL}/secteurs/{c['slug']}/"}]}
    voisins = ''.join(town_card(by_slug(s)) for s in c['voisins'])
    body = f'''<section class="hero chero">
  {bg}
  <div class="wrap">
    <nav class="crumbs" aria-label="Fil d'Ariane"><a href="/">Accueil</a><span aria-hidden="true">/</span><a href="/secteurs/">Communes</a><span aria-hidden="true">/</span><span>{titre}</span></nav>
    <p class="kick">{ico('pin')} {c['sous']}</p>
    <h1>{titre}</h1>
    <p class="lead">{c['tagline']}</p>
    <div class="hero-acts"><a class="btn acc lg" href="{est}">Estimer mon bien</a><a class="btn light lg" href="#biens">Voir les biens</a></div>
  </div>
  {credit}
</section>
<section><div class="wrap">
  <div class="cfacts reveal">
    <div><b>{fr(pm) + ' €/m²' if pm else 'Sur estimation'}</b><small>Prix moyen indicatif *</small></div>
    <div><b data-commune-count>{n_dispo or 'Bientôt'}</b><small>{'bien' + ('s' if n_dispo > 1 else '') + ' en vente avec Ismaïl' if n_dispo else 'de nouveaux biens : créez une alerte'}</small></div>
    {f3}
    <div><b>{c['fait'][0]}</b><small>{c['fait'][1]}</small></div>
  </div>
  <div class="split cintro">
    <div class="prose reveal"><span class="eyebrow">Le secteur</span><h2>Vivre {lieu(c)}</h2>{''.join(f'<p>{p}</p>' for p in c['intro'])}
      <ul class="checks">{''.join(f'<li>{x}</li>' for x in c['atouts'])}</ul></div>
    <div class="reveal"><div class="cmap" data-commune-map="{mapdata}"></div><p class="small muted" style="margin-top:10px">{'Contour officiel ' + ('de la commune' if len(c['geo']) == 1 else 'des communes du secteur') if c['geo'] else 'Commune déléguée de Cherbourg-en-Cotentin'} ; positions des biens approximatives.</p></div>
  </div>
</div></section>
<section class="sec-alt" id="biens"><div class="wrap">
  <div class="sh"><div><span class="eyebrow">Acheter</span><h2>Biens {lieu(c)}</h2><p class="muted">Biens en vente et dernières ventes du secteur.</p></div><a class="btn ghost" href="/acheter/?q={html.escape(c['court'])}">Rechercher dans le secteur</a></div>
  <div class="cards" data-annonces="commune" data-communes="{html.escape('|'.join(c['communes']))}" data-quartiers="{html.escape('|'.join(c['quartiers']))}" data-lieu="{html.escape(lieu(c))}" data-ville="{html.escape(c['court'])}" data-limit="6"></div>
</div></section>
<section><div class="wrap"><div class="cta-band reveal"><div><span class="eyebrow">Vendre</span><h2>Vous vendez {lieu(c)} ?</h2><p>Une première fourchette en ligne en une minute, puis un avis de valeur écrit après visite, gratuit et sans engagement, fondé sur les ventes réelles du secteur.</p></div>
  <div class="acts"><a class="btn acc lg" href="{est}">Estimer mon bien</a><a class="btn ghost lg" href="/contact/?sujet=estimation#rdv">Prendre rendez-vous</a></div></div></div></section>
<section class="sec-alt"><div class="narrow faq reveal"><h2>Questions fréquentes</h2>{faq}
  <p class="small muted" style="margin-top:22px">* Prix moyen au m² donné à titre indicatif : seule une estimation du bien, sur place, permet de fixer un prix de vente.</p></div></section>
<section><div class="wrap"><div class="sh"><div><span class="eyebrow">À proximité</span><h2>Communes voisines</h2></div><a class="go" href="/secteurs/">Les 12 communes</a></div>
  <div class="towns four">{voisins}</div></div></section>'''
    meta = {'title': f'Immobilier {lieu(c)} : acheter, vendre, prix au m² | Ismaïl Oujdi',
            'desc': c['tagline'] + ' Biens à vendre, prix indicatif et estimation gratuite avec Ismaïl Oujdi.',
            'nav': 'secteurs', 'hero': True,
            'head': '<link rel="stylesheet" href="/assets/vendor/leaflet/leaflet.css"><script src="/assets/vendor/leaflet/leaflet.js" defer></script>',
            'ld': f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(crumbs, ensure_ascii=False)}</script>'}
    if ph:
        meta['image'] = ph[0]
    return page(meta, body, 'commune', f'secteurs/{c["slug"]}')


def locator_svgs():
    """Cartes de situation : un fond commun (base.svg) et un calque par commune, mêmes dimensions (800 × 600)."""
    gj = json.loads((ROOT / 'assets/data/cotentin-communes.geojson').read_text(encoding='utf-8'))
    lat0, lat1 = 49.32, 49.74
    kx = math.cos(math.radians((lat0 + lat1) / 2))
    W, H = 800, 600
    sc = H / (lat1 - lat0)
    lonc = -1.575
    lon0 = lonc - W / sc / kx / 2

    def P(lon, lat):
        return round((lon - lon0) * kx * sc, 1), round((lat1 - lat) * sc, 1)

    def path(g):
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        out = []
        for poly in polys:
            for ring in poly:
                pts, last = [], None
                for lon, lat in ring:
                    p = P(lon, lat)
                    if p != last:
                        pts.append(p)
                        last = p
                if len(pts) > 2:
                    out.append('M' + 'L'.join(f'{x:g} {y:g}' for x, y in pts) + 'Z')
        return ''.join(out)

    feats = {f['properties']['nom']: f for f in gj['features']}
    dest = ROOT / 'assets/img/communes'
    dest.mkdir(parents=True, exist_ok=True)
    base = ''.join(path(f['geometry']) for f in gj['features'])
    (dest / 'base.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#dfe5e3"/>'
        f'<path d="{base}" fill="#f4f2ea" stroke="#d6d1bf" stroke-width=".7" stroke-linejoin="round"/></svg>', encoding='utf-8')
    for c in COMMUNES:
        hi = [feats[n] for n in c['geo'] if n in feats]
        x, y = P(c['centre'][1], c['centre'][0])
        if hi:
            d = ''.join(path(f['geometry']) for f in hi)
            layer = f'<path d="{d}" fill="#9A694E" fill-opacity=".88" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>'
        else:
            d = path(feats['Cherbourg-en-Cotentin']['geometry'])
            layer = (f'<path d="{d}" fill="#9A694E" fill-opacity=".28" stroke="#9A694E" stroke-width="1" stroke-linejoin="round"/>'
                     f'<circle cx="{x}" cy="{y}" r="9" fill="#26303B" stroke="#fff" stroke-width="3"/>')
        (dest / f'{c["slug"]}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{layer}</svg>', encoding='utf-8')


def build():
    out = []
    try:
        annonces = json.loads((ROOT / 'annonces.json').read_text(encoding='utf-8'))
    except Exception:
        annonces = []
    sold = [a for a in annonces if re.search(r'vendu|compromis', str(a.get('statut', '')), re.I)]
    tokens = {'communes_grid': communes_grid(),
              'communes_grid_home': communes_grid(['cherbourg-en-cotentin', 'tourlaville', 'la-hague', 'les-pieux', 'valognes',
                                                   'saint-vaast-la-hougue', 'barneville-carteret', 'bricquebec-en-cotentin'], 'towns four'),
              'stat_vendus': str(len(sold)), 'stat_total': str(len(annonces)), 'stat_dispo': str(len(annonces) - len(sold))}
    for f in sorted(SRC.glob('*.html')):
        raw = f.read_text(encoding='utf-8')
        m = re.match(r'<!--(\{.*?\})-->\s*', raw, re.S)
        meta, body = json.loads(m.group(1)), raw[m.end():]
        for k, v in list(CONF.items()) + list(tokens.items()):
            if isinstance(v, str):
                body = body.replace('{{' + k + '}}', v)
        body = re.sub(r'\{\{ico:([a-z]+)\}\}', lambda mm: ico(mm.group(1)), body)
        slug = f.stem
        dest = ROOT / ('index.html' if slug == 'accueil' else '404.html' if slug == '404' else f'{slug}/index.html')
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(page(meta, body, slug), encoding='utf-8')
        if not meta.get('noindex'):
            out.append(SITE_URL + ('/' if slug == 'accueil' else f'/{slug}/'))
        print('✓', dest.relative_to(ROOT))
    for c in COMMUNES:
        dest = ROOT / 'secteurs' / c['slug'] / 'index.html'
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(commune_page(c, annonces), encoding='utf-8')
        out.append(f'{SITE_URL}/secteurs/{c["slug"]}/')
        print('✓', dest.relative_to(ROOT))
    locator_svgs()
    print('✓ assets/img/communes/*.svg')
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in out) + '</urlset>\n', encoding='utf-8')
    (ROOT / 'robots.txt').write_text(f'User-agent: *\nDisallow: /crm/\nDisallow: /propositions/\nSitemap: {SITE_URL}/sitemap.xml\n', encoding='utf-8')
    print('✓ sitemap.xml, robots.txt')


if __name__ == '__main__':
    build()
