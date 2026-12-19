#!/usr/bin/env python3
"""Génère le site multipage bilingue d'Ismaïl Oujdi Immobilier.

Usage : python3 site-src/build.py   (depuis la racine du dépôt)
- site-src/pages/<slug>.html     -> /<slug>/index.html  (index.html à la racine pour « accueil »)
- site-src/pages-en/<slug>.html  -> /en/<slug>/index.html (/en/ pour « home ») : version anglaise
La 1re ligne d'un fichier de page est un commentaire JSON : <!--{"title":..., "desc":..., "nav":..., "head":..., "hero":true}-->
  - "hero": true  -> en-tête transparent posé sur une photo plein écran
  - "nav" : clé du menu à allumer (clés françaises, y compris pour les pages anglaises)
Jetons utilisables dans les pages : {{tel}}, {{telIntl}}, {{email}}… (valeurs de CONF), {{ico:nom}} (icône SVG),
{{communes_grid}}, {{communes_grid_home}}, {{stat_vendus}}, {{stat_total}}, {{stat_dispo}}.
Les 12 pages communes (/secteurs/<commune>/ et /en/areas/<commune>/) sont générées à partir de site-src/communes.py.
PAIRS fait correspondre chaque page française à sa version anglaise (sélecteur de langue, balises hreflang).
"""
import json, math, pathlib, re, html, sys, urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from icons import ico  # noqa: E402
from communes import COMMUNES, PHOTOS  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = {'fr': ROOT / 'site-src' / 'pages', 'en': ROOT / 'site-src' / 'pages-en'}
SITE_URL = 'https://cotentin-chasse-immo.netlify.app'  # à remplacer par le nom de domaine définitif
CREDIT = {'name': 'NextValueDigital', 'url': 'https://nextvaluedigital.com/'}  # agence qui a réalisé le site (pied de page)

CONF = {
    'nom': 'Ismaïl Oujdi',
    'marque': 'Ismaïl Oujdi Immobilier',
    'tel': '06 21 13 68 32',
    'telIntl': '+33 6 21 13 68 32',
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
    # Version anglaise : prix indicatif en livres sterling (1 € = gbp £). À mettre à jour de temps en temps.
    'gbp': 0.835, 'gbpDate': 'December 2026',
}

# ---------------------------------------------------------------- langues
# (page française, page anglaise) ; None quand la page n'existe que dans une langue
PAIRS = [('accueil', 'home'), ('acheter', 'buy'), ('annonce', 'property'), ('carte', 'map'), ('conseiller', 'about'),
         ('contact', 'contact'), ('estimation', 'valuation'), ('faq', 'faq'), ('honoraires', 'fees'), ('investir', 'invest'),
         ('mentions-legales', 'legal'), ('recherche-sur-mesure', 'property-search'), ('secteurs', 'areas'), ('vendre', 'sell'),
         ('404', '404'), (None, 'buying-in-france')]
FR2EN = {f: e for f, e in PAIRS if f and e}
EN2FR = {e: f for f, e in PAIRS if f and e}
HOME = {'fr': 'accueil', 'en': 'home'}


def path_of(lang, slug):
    """Chemin public d'une page, sans barres de début et de fin ('' pour l'accueil français)."""
    if lang == 'fr':
        return '' if slug == 'accueil' else slug
    return 'en' if slug == 'home' else 'en/' + slug


def href(lang, slug):
    p = path_of(lang, slug)
    return '/' + (p + '/' if p else '')


def area_href(lang, s):
    return f'/secteurs/{s}/' if lang == 'fr' else f'/en/areas/{s}/'


# adresses françaises -> anglaises, utilisées par le script du site sur les pages anglaises
URLS_EN = {href('fr', f): href('en', e) for f, e in FR2EN.items() if f != '404'}


def L(lang, fr_path):
    """Lien vers une page française ou sa version anglaise (garde ?requête et #ancre)."""
    if lang == 'fr':
        return fr_path
    m = re.match(r'^(/[^?#]*)(.*)$', fr_path)
    p, rest = m.group(1), m.group(2)
    if p in URLS_EN:
        return URLS_EN[p] + rest
    s = re.match(r'^/secteurs/([\w-]+)/$', p)
    return (f'/en/areas/{s.group(1)}/' if s else fr_path) + rest


def conf_for(lang):
    c = dict(CONF)
    if lang == 'en':  # WhatsApp en anglais : le message commence par « Hello Ismaïl »
        c['whatsapp'] = CONF['whatsapp'] + '?text=' + urllib.parse.quote('Hello Ismaïl, ')
    return c


S = {  # textes de l'interface commune (en-tête, menus, pied de page)
    'fr': dict(skip='Aller au contenu', home_aria='accueil', nav='Navigation principale', favs='Mes favoris', burger='Ouvrir le menu',
               menu='Menu', close='Fermer le menu', mainmenu='Menu principal', estimate_cta='Estimer mon bien', free_est='Estimation gratuite',
               call='Appeler', tabs='Raccourcis', fav_sub='Les biens que vous avez sauvegardés', wa_aria='Écrire sur WhatsApp',
               other='English', other_long='English version', other_aria='English version of this page', other_lang='en',
               logo_sub='Conseiller immobilier · Cotentin'),
    'en': dict(skip='Skip to content', home_aria='home', nav='Main navigation', favs='My favourites', burger='Open menu',
               menu='Menu', close='Close menu', mainmenu='Main menu', estimate_cta='Value my property', free_est='Free valuation',
               call='Call', tabs='Shortcuts', fav_sub="Properties you've saved", wa_aria='Message me on WhatsApp',
               other='Français', other_long='Version française', other_aria='Version française de cette page', other_lang='fr',
               logo_sub='Estate agent · Cotentin<span class="lg-x"> · English spoken</span>'),
}

# Menu : 4 entrées. (clé, lien, libellé, sous-menu [(lien, icône, titre, description)])
NAV = {
    'fr': [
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
    ],
    'en': [
        ('acheter', '/en/buy/', 'Buy', [
            ('/en/buy/', 'search', 'All properties', 'Houses, flats and buildings for sale'),
            ('/en/map/', 'map', 'Property map', 'Every property in the area on the map'),
            ('/en/buying-in-france/', 'compass', 'Buying in France', 'Step-by-step guide for buyers from abroad'),
            ('/en/property-search/', 'target', 'Property search', 'I search for you, even off-market'),
            ('/en/invest/', 'trend', 'Invest', 'Rental buildings, small flats'),
            ('/en/areas/', 'pin', 'Areas', '12 towns of the Nord-Cotentin up close')]),
        ('vendre', '/en/sell/', 'Sell', [
            ('/en/sell/', 'key', 'Sell with me', 'Method, marketing, support until completion'),
            ('/en/valuation/', 'euro', 'Free valuation', 'Price range in 1 minute, written valuation within 48 h'),
            ('/en/sell/#rapide', 'zap', 'Quick sale', 'Probate, relocation, renovation'),
            ('/en/fees/', 'file', 'Fees', 'Clear fee scale and calculator')]),
        ('estimer', '/en/valuation/', 'Valuation', None),
        ('ismail', '/en/about/', 'Ismaïl', [
            ('/en/about/', 'user', 'About me', 'Your English-speaking agent in the Cotentin'),
            ('/en/about/#avis', 'star', 'Reviews', 'What sellers and buyers say'),
            ('/en/faq/', 'help', 'FAQ', 'Valuing, selling, buying, investing'),
            ('/en/contact/#rdv', 'cal', 'Contact and appointments', 'Book a time slot online')]),
    ],
}
NAVMAP = {'acheter': 'acheter', 'chasse': 'acheter', 'investir': 'acheter', 'secteurs': 'acheter', 'carte': 'acheter',
          'vendre': 'vendre', 'honoraires': 'vendre', 'estimer': 'estimer', 'ismail': 'ismail', 'conseiller': 'ismail'}
TABS = {
    'fr': [('acheter', '/acheter/', 'search', 'Biens'), ('carte', '/carte/', 'map', 'Carte'),
           ('estimation', '/estimation/', 'euro', 'Estimer'), ('contact', '/contact/#rdv', 'cal', 'RDV'),
           ('tel', CONF['telHref'], 'phone', 'Appeler')],
    'en': [('acheter', '/en/buy/', 'search', 'Homes'), ('carte', '/en/map/', 'map', 'Map'),
           ('estimation', '/en/valuation/', 'euro', 'Valuation'), ('contact', '/en/contact/#rdv', 'cal', 'Book'),
           ('tel', CONF['telHref'], 'phone', 'Call')],
}
TABMAP = {'acheter': 'acheter', 'annonce': 'acheter', 'carte': 'carte', 'estimation': 'estimation', 'contact': 'contact'}

CHERBOURG = (49.6386, -1.6163)
A_LIEU = {'les-pieux': 'aux Pieux', 'le-vast': 'au Vast', 'saint-vaast-la-hougue': 'à Saint-Vaast et dans le Val de Saire'}


def logo(lang):
    return f'<span class="mk">IO</span><span><b>Ismaïl Oujdi</b><small>{S[lang]["logo_sub"]}</small></span>'


def en_of(c):
    return c.get('en') or {}


def lieu(c, lang='fr'):
    if lang == 'en':
        return en_of(c).get('lieu') or 'in ' + court(c, 'en')
    return A_LIEU.get(c['slug'], 'à ' + c['court'])


def court(c, lang='fr'):
    return (en_of(c).get('court') if lang == 'en' else None) or c['court']


def ctext(c, k, lang):
    """Texte d'une commune dans la langue demandée (repli sur le français tant que la traduction manque)."""
    if lang == 'en' and k in en_of(c):
        return en_of(c)[k]
    return c.get(k)


def lang_switch(lang, alt, cls='lang-sw'):
    s = S[lang]
    return (f'<a class="{cls}" href="{alt}" hreflang="{s["other_lang"]}" lang="{s["other_lang"]}" data-keep-query '
            f'aria-label="{s["other_aria"]}" title="{s["other_long"]}">{"EN" if lang == "fr" else "FR"}</a>')


def header(active, lang, alt):
    items, s, c = [], S[lang], conf_for(lang)
    for key, link, label, sub in NAV[lang]:
        on = ' class="on" aria-current="page"' if key == active else ''
        if sub:
            sb = ''.join(f'<a href="{h}"><span class="si">{ico(i)}</span><span><b>{t}</b><small>{d}</small></span></a>' for h, i, t, d in sub)
            items.append(f'<li><a href="{link}"{on}>{label}{ico("chev", "i chev")}</a><div class="sub">{sb}</div></li>')
        else:
            items.append(f'<li><a href="{link}"{on}>{label}</a></li>')
    tel = c['tel'] if lang == 'fr' else c['telIntl']
    return f'''<a class="skip" href="#main">{s['skip']}</a>
<header class="hdr"><div class="wrap hdr-in">
 <a class="logo" href="{href(lang, HOME[lang])}" aria-label="{c['marque']}, {s['home_aria']}">{logo(lang)}</a>
 <nav class="nav" aria-label="{s['nav']}"><ul class="menu">{''.join(items)}</ul></nav>
 <div class="hdr-act">{lang_switch(lang, alt)}<a class="ic-btn fav" href="{L(lang, '/acheter/')}?favs=1" aria-label="{s['favs']}">{ico('heart')}<i data-fav-count hidden>0</i></a>
 <a class="btn call" href="{c['telHref']}">{ico('phone')} {tel}</a>
 <button class="burger" type="button" aria-label="{s['burger']}" aria-expanded="false" aria-controls="mnav"><span></span></button></div>
</div></header>'''


def mnav(lang, alt):
    blocks, s, c = [], S[lang], conf_for(lang)
    for key, link, label, sub in NAV[lang]:
        if sub:
            extra = [(L(lang, '/acheter/') + '?favs=1', 'heart', s['favs'], s['fav_sub'])] if key == 'acheter' else []
            sb = ''.join(f'<a href="{h}"><b>{t}</b><small>{d}</small></a>' for h, i, t, d in sub + extra)
            blocks.append(f'<details><summary>{label}{ico("chev")}</summary><div class="mn-sub">{sb}</div></details>')
        else:
            blocks.append(f'<a class="mn-a" href="{link}">{s["estimate_cta"]}{ico("right")}</a>')
    blocks.append(f'<a class="mn-a mn-lang" href="{alt}" hreflang="{s["other_lang"]}" lang="{s["other_lang"]}" data-keep-query>{s["other_long"]}{ico("right")}</a>')
    return f'''<div class="mnav" id="mnav" role="dialog" aria-modal="true" aria-label="{s['menu']}" inert>
 <div class="mnav-h"><a class="logo" href="{href(lang, HOME[lang])}">{logo(lang)}</a><button class="mnav-x" type="button" aria-label="{s['close']}">{ico('x')}</button></div>
 <nav class="mnav-b" aria-label="{s['mainmenu']}">{''.join(blocks)}</nav>
 <div class="mnav-f"><a class="btn acc" href="{L(lang, '/estimation/')}">{s['free_est']}</a><a class="btn ghost" href="{c['telHref']}">{ico('phone')} {s['call']}</a><a class="btn ghost" href="{c['whatsapp']}" target="_blank" rel="noopener">{ico('chat')} WhatsApp</a></div>
</div>'''


def tabbar(slug, lang):
    cur = TABMAP.get(slug)
    out = []
    for key, link, icon, label in TABS[lang]:
        cls = (['tb-acc'] if key == 'estimation' else []) + (['on'] if key == cur else [])
        attr = (f' class="{" ".join(cls)}"' if cls else '') + (' aria-current="page"' if key == cur else '')
        out.append(f'<a href="{link}"{attr}><span class="tbi">{ico(icon)}</span>{label}</a>')
    return f'<nav class="tabbar" aria-label="{S[lang]["tabs"]}">{"".join(out)}</nav>'


def footer(lang, alt):
    c, s = conf_for(lang), S[lang]
    coms = ''.join(f'<a href="{area_href(lang, x["slug"])}">{court(x, lang)}</a>' for x in COMMUNES[:7])
    if lang == 'fr':
        return f'''<footer class="foot"><div class="wrap">
 <div class="cols">
  <div><a class="logo" href="/">{logo(lang)}</a>
   <p style="margin:14px 0 10px;max-width:340px">Vente, achat, estimation et recherche sur mesure à Cherbourg-en-Cotentin et dans tout le Nord-Cotentin. Un seul interlocuteur, de la première visite à la remise des clés.</p>
   <a href="{c['telHref']}">{ico('phone')} {c['tel']}</a><a href="mailto:{c['email']}">{ico('mail')} {c['email']}</a><a href="{c['whatsapp']}" rel="noopener" target="_blank">{ico('chat')} WhatsApp</a></div>
  <div><h4>Acheter</h4><a href="/acheter/">Biens à vendre</a><a href="/carte/">Carte des biens</a><a href="/recherche-sur-mesure/">Recherche sur mesure</a><a href="/investir/">Investissement locatif</a><a href="/acheter/?favs=1">Mes favoris</a></div>
  <div><h4>Vendre</h4><a href="/estimation/">Estimation gratuite</a><a href="/vendre/">Vendre avec moi</a><a href="/vendre/#rapide">Vente rapide</a><a href="/honoraires/">Honoraires</a><a href="/contact/?sujet=estimation#rdv">Prendre rendez-vous</a></div>
  <div><h4>Communes</h4>{coms}<a href="/secteurs/">Toutes les communes</a></div>
  <div><h4>Ismaïl</h4><a href="/conseiller/">Qui suis-je ?</a><a href="/conseiller/#avis">Avis clients</a><a href="/faq/">Questions fréquentes</a><a href="/contact/">Contact et rendez-vous</a><a href="/crm/" rel="nofollow">Espace conseiller</a></div>
 </div>
 <div class="legal"><span>© <span data-year></span> Ismaïl Oujdi, agent commercial indépendant en immobilier (EI), mandataire de SAS Immobilier Email (réseau Les Porteclés) · RSAC {c['rsac']}.</span>
 <span><a href="/honoraires/">Barème des honoraires</a> · <a href="/mentions-legales/">Mentions légales et confidentialité</a> · <a href="{alt}" hreflang="en" lang="en" data-keep-query>English version</a></span></div>
 <div class="made-by">Site créé par <a href="{CREDIT['url']}" target="_blank" rel="noopener">{CREDIT['name']}</a></div>
</div></footer>
<div class="fab"><a href="{c['whatsapp']}" rel="noopener" target="_blank" aria-label="{s['wa_aria']}">{ico('chat')}</a></div>'''
    return f'''<footer class="foot"><div class="wrap">
 <div class="cols">
  <div><a class="logo" href="/en/">{logo(lang)}</a>
   <p style="margin:14px 0 10px;max-width:340px">Selling, buying, valuations and property search in Cherbourg-en-Cotentin and across the Nord-Cotentin. One point of contact, in English or French, from the first viewing to the handover of the keys.</p>
   <a href="{c['telHref']}">{ico('phone')} {c['telIntl']}</a><a href="mailto:{c['email']}">{ico('mail')} {c['email']}</a><a href="{c['whatsapp']}" rel="noopener" target="_blank">{ico('chat')} WhatsApp</a></div>
  <div><h4>Buy</h4><a href="/en/buy/">Properties for sale</a><a href="/en/map/">Property map</a><a href="/en/buying-in-france/">Buying in France: the guide</a><a href="/en/property-search/">Property search</a><a href="/en/invest/">Buy-to-let investment</a><a href="/en/buy/?favs=1">My favourites</a></div>
  <div><h4>Sell</h4><a href="/en/valuation/">Free valuation</a><a href="/en/sell/">Sell with me</a><a href="/en/sell/#rapide">Quick sale</a><a href="/en/fees/">Fees</a><a href="/en/contact/?sujet=estimation#rdv">Book an appointment</a></div>
  <div><h4>Areas</h4>{coms}<a href="/en/areas/">All 12 areas</a></div>
  <div><h4>Ismaïl</h4><a href="/en/about/">About me</a><a href="/en/about/#avis">Reviews</a><a href="/en/faq/">FAQ</a><a href="/en/contact/">Contact and appointments</a><a href="/crm/" rel="nofollow">Agent area</a></div>
 </div>
 <div class="legal"><span>© <span data-year></span> Ismaïl Oujdi, independent estate agent (EI, sole trader), agent of SAS Immobilier Email (Les Porteclés network) · RSAC Cherbourg 878 351 204.</span>
 <span><a href="/en/fees/">Fee scale</a> · <a href="/en/legal/">Legal notice and privacy</a> · <a href="{alt}" hreflang="fr" lang="fr" data-keep-query>Version française</a></span></div>
 <div class="made-by">Website created by <a href="{CREDIT['url']}" target="_blank" rel="noopener">{CREDIT['name']}</a></div>
</div></footer>
<div class="fab"><a href="{c['whatsapp']}" rel="noopener" target="_blank" aria-label="{s['wa_aria']}">{ico('chat')}</a></div>'''


def page(meta, body, slug, path=None, lang='fr', alts=None, cls_slug=None):
    """alts : {'fr': '/chemin/', 'en': '/en/chemin/'} quand la page existe dans les deux langues."""
    path = path_of(lang, slug) if path is None else path
    url = SITE_URL + '/' + (path + '/' if path else '')
    other = 'en' if lang == 'fr' else 'fr'
    alt = (alts or {}).get(other) or href(other, HOME[other])
    title, desc = meta['title'], meta['desc']
    conf = {k: CONF[k] for k in ('tel', 'telHref', 'email', 'whatsapp', 'prixM2', 'bareme')}
    conf['secteurs'] = [{'slug': x['slug'], 'nom': x['nom'], 'court': x['court'], 'label': court(x, lang), 'prix': x['prix'],
                         'communes': x['communes'], 'quartiers': x.get('quartiers', []), 'centre': x['centre']} for x in COMMUNES]
    if lang == 'en':
        conf.update(lang='en', urls=URLS_EN, telIntl=CONF['telIntl'], gbp=CONF['gbp'], gbpDate=CONF['gbpDate'])
    conf_js = json.dumps(conf, ensure_ascii=False, separators=(',', ':'))
    ld = {"@context": "https://schema.org", "@type": "RealEstateAgent", "name": CONF['marque'], "telephone": "+33621136832",
          "email": CONF['email'], "url": SITE_URL + ('/en/' if lang == 'en' else ''), "image": SITE_URL + "/assets/img/ismail-oujdi.jpg",
          "areaServed": "Cotentin, Manche", "knowsLanguage": ["fr", "en"],
          "address": {"@type": "PostalAddress", "addressLocality": "Cherbourg-en-Cotentin", "postalCode": "50100", "addressCountry": "FR"}}
    robots = '<meta name="robots" content="noindex">' if meta.get('noindex') else ''
    img = SITE_URL + meta.get('image', '/assets/img/ismail-oujdi.jpg')
    cls = ['p-' + (cls_slug or slug).replace('/', '-')] + (['hdr-over'] if meta.get('hero') else [])
    pre = f'<link rel="preload" as="image" href="{meta["preload"]}">' if meta.get('preload') else ''
    hreflang = ''
    if alts and not meta.get('noindex'):
        hreflang = ''.join(f'<link rel="alternate" hreflang="{k}" href="{SITE_URL}{v}">' for k, v in sorted(alts.items()))
        hreflang += f'<link rel="alternate" hreflang="x-default" href="{SITE_URL}{alts.get("fr", alts.get("en"))}">'
    loc = ('fr_FR', 'en_GB') if lang == 'fr' else ('en_GB', 'fr_FR')
    return f'''<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">{robots}
<link rel="canonical" href="{url}">{hreflang}
<meta property="og:type" content="website"><meta property="og:locale" content="{loc[0]}"><meta property="og:locale:alternate" content="{loc[1]}"><meta property="og:site_name" content="{CONF['marque']}"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{img}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#26303B">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%2326303B'/%3E%3Ctext x='32' y='42' font-family='Arial' font-weight='700' font-size='28' fill='white' text-anchor='middle'%3EIO%3C/text%3E%3C/svg%3E">
<link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/io.css">{pre}
{meta.get('head', '')}
<script>window.IO_CONF={conf_js};document.documentElement.classList.add('js');setTimeout(function(){{if(!window.IO)document.documentElement.classList.remove('js')}},4000)</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>{meta.get('ld', '')}
</head>
<body class="{' '.join(cls)}">
{header(NAVMAP.get(meta.get('nav', ''), ''), lang, alt)}
<main id="main">
{body}
</main>
{footer(lang, alt)}
{tabbar(cls_slug or slug, lang)}
{mnav(lang, alt)}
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


def num(n, lang):
    return fr(n) if lang == 'fr' else f'{n:,}'


def m2price(v, lang):
    return f'{fr(v)} €/m²' if lang == 'fr' else f'€{v:,}/m²'


def by_slug(s):
    return next(c for c in COMMUNES if c['slug'] == s)


def town_card(c, cls='town reveal', lang='fr'):
    ph = PHOTOS.get(c['slug'])
    nom = ctext(c, 'titre', lang) or c['nom']
    if ph:
        im = f'<div class="im"><img src="{ph[0]}" alt="{html.escape(c["nom"])}" loading="lazy" width="800" height="600"></div>'
    else:
        aria = f'Situation de {c["nom"]} dans le Cotentin' if lang == 'fr' else f'Location of {c["nom"]} in the Cotentin'
        im = f'<div class="im loc" style="background-image:url(/assets/img/communes/{c["slug"]}.svg),url(/assets/img/communes/base.svg)" role="img" aria-label="{html.escape(aria)}"></div>'
    pm = CONF['prixM2'].get(c['prix'])
    data = f' data-communes="{html.escape("|".join(c["communes"]))}" data-quartiers="{html.escape("|".join(c["quartiers"]))}"'
    ind = 'indicatif' if lang == 'fr' else 'guide price'
    return (f'<a class="{cls}" href="{area_href(lang, c["slug"])}"{data}>{im}<div class="bd"><h3>{nom}</h3>'
            f'<p>{ctext(c, "sous", lang)}</p><div class="px">{f"<span><b>{m2price(pm, lang)}</b> {ind}</span>" if pm else ""}<span data-town-count></span></div></div></a>')


def communes_grid(slugs=None, cls='towns', lang='fr'):
    lst = [by_slug(s) for s in slugs] if slugs else COMMUNES
    return f'<div class="{cls}">' + ''.join(town_card(c, lang=lang) for c in lst) + '</div>'


def matches(a, c):
    q = str(a.get('quartier') or '')
    if c['quartiers'] and any(x.lower() in q.lower() for x in c['quartiers']):
        return True
    if c['quartiers']:
        return a.get('commune') in c['communes'] and not q
    return a.get('commune') in c['communes']


CT = {  # textes des pages communes
    'fr': dict(crumbs="Fil d'Ariane", home='Accueil', areas='Communes', est='Estimer mon bien', see='Voir les biens',
               avg='Prix moyen indicatif *', on_est='Sur estimation', soon='Bientôt',
               n_lbl=lambda n: 'bien' + ('s' if n > 1 else '') + ' en vente avec Ismaïl', none_lbl='de nouveaux biens : créez une alerte',
               first='<div><b>1<sup>re</sup> ville</b><small>de la Manche, tous services</small></div>',
               dist=lambda d: f'<div><b>{d} km</b><small>du centre de Cherbourg, à vol d\'oiseau</small></div>',
               sector='Le secteur', living=lambda l: f'Vivre {l}',
               outline=lambda one: 'Contour officiel ' + ('de la commune' if one else 'des communes du secteur'),
               delegated='Commune déléguée de Cherbourg-en-Cotentin', approx=' ; positions des biens approximatives.',
               buy='Acheter', biens=lambda l: f'Biens {l}', biens_sub='Biens en vente et dernières ventes du secteur.',
               search_area='Rechercher dans le secteur', sell='Vendre', selling=lambda l: f'Vous vendez {l} ?',
               sell_p="Une première fourchette en ligne en une minute, puis un avis de valeur écrit après visite, gratuit et sans engagement, fondé sur les ventes réelles du secteur.",
               rdv='Prendre rendez-vous', faq='Questions fréquentes',
               note='* Prix moyen au m² donné à titre indicatif : seule une estimation du bien, sur place, permet de fixer un prix de vente.',
               near='À proximité', voisins='Communes voisines', all12='Les 12 communes',
               credit=lambda a, l, s: f'Photo : {a}, {l} (<a href="{s}" rel="noopener" target="_blank">source</a>)',
               title=lambda l: f'Immobilier {l} : acheter, vendre, prix au m² | Ismaïl Oujdi',
               desc=' Biens à vendre, prix indicatif et estimation gratuite avec Ismaïl Oujdi.'),
    'en': dict(crumbs='Breadcrumb', home='Home', areas='Areas', est='Value my property', see='See properties',
               avg='Average guide price *', on_est='On valuation', soon='Soon',
               n_lbl=lambda n: ('property' if n == 1 else 'properties') + ' for sale with Ismaïl', none_lbl='new listings coming: set up an alert',
               first='<div><b>Largest town</b><small>in the Manche, all services</small></div>',
               dist=lambda d: f'<div><b>{d} km</b><small>({round(d * 0.621371)} miles) from Cherbourg centre, as the crow flies</small></div>',
               sector='The area', living=lambda l: f'Living {l}',
               outline=lambda one: 'Official boundary of ' + ('the commune' if one else 'the communes in this area'),
               delegated='Delegated commune of Cherbourg-en-Cotentin', approx='; property positions are approximate.',
               buy='Buy', biens=lambda l: f'Properties {l}', biens_sub='Properties for sale and recent sales in the area.',
               search_area='Search this area', sell='Sell', selling=lambda l: f'Selling {l}?',
               sell_p='A first price range online in one minute, then a written valuation after a visit, free and with no obligation, based on actual sales in the area. In English, by phone or video call if you live abroad.',
               rdv='Book an appointment', faq='Frequently asked questions',
               note='* Average price per m² given as a guide only: only an on-site valuation of the property can set a selling price.',
               near='Nearby', voisins='Neighbouring areas', all12='All 12 areas',
               credit=lambda a, l, s: f'Photo: {a}, {l} (<a href="{s}" rel="noopener" target="_blank">source</a>)',
               title=lambda l: f'Property {l}: buy, sell, price per m² | Ismaïl Oujdi',
               desc=' Properties for sale, guide prices and a free valuation with Ismaïl Oujdi, English-speaking estate agent.'),
}


def commune_page(c, annonces, lang='fr'):
    t = CT[lang]
    nom, titre, li = c['nom'], ctext(c, 'titre', lang) or c['nom'], lieu(c, lang)
    ph = PHOTOS.get(c['slug'])
    pm = CONF['prixM2'].get(c['prix'])
    dist = round(km(c['centre'], CHERBOURG))
    n_dispo = sum(1 for a in annonces if matches(a, c) and not re.search(r'vendu|compromis', str(a.get('statut', '')), re.I))
    est = L(lang, '/estimation/') + '?ville=' + c['prix'].replace(' ', '+')
    if ph:
        bg = f'<div class="bg" style="background-image:url(\'{ph[0]}\')"></div>'
        credit = f'<p class="credit">{t["credit"](html.escape(ph[1]), html.escape(ph[2]), ph[3])}</p>'
    else:
        bg = f'<div class="bg sat" data-hero-map="{c["centre"][0]},{c["centre"][1]},{c["zoom"]}"></div>'
        credit = ''
    mapdata = html.escape(json.dumps({'centre': c['centre'], 'zoom': c['zoom'], 'geo': c['geo'], 'communes': c['communes'],
                                      'quartiers': c['quartiers'], 'nom': nom}, ensure_ascii=False))
    f3 = t['first'] if c['slug'] == 'cherbourg-en-cotentin' else t['dist'](dist)
    faqs = ctext(c, 'faq', lang)
    faq = ''.join(f'<details><summary>{q}</summary><p>{r}</p></details>' for q, r in faqs)
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in faqs]}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": t['home'], "item": SITE_URL + href(lang, HOME[lang])},
        {"@type": "ListItem", "position": 2, "name": t['areas'], "item": SITE_URL + L(lang, '/secteurs/')},
        {"@type": "ListItem", "position": 3, "name": titre, "item": SITE_URL + area_href(lang, c['slug'])}]}
    voisins = ''.join(town_card(by_slug(s), lang=lang) for s in c['voisins'])
    fait = ctext(c, 'fait', lang)
    pm_txt = m2price(pm, lang) if pm else t['on_est']
    count = f'{n_dispo or t["soon"]}'
    count_lbl = t['n_lbl'](n_dispo) if n_dispo else t['none_lbl']
    geo_note = (t['outline'](len(c['geo']) == 1) if c['geo'] else t['delegated']) + t['approx']
    body = f'''<section class="hero chero">
  {bg}
  <div class="wrap">
    <nav class="crumbs" aria-label="{t['crumbs']}"><a href="{href(lang, HOME[lang])}">{t['home']}</a><span aria-hidden="true">/</span><a href="{L(lang, '/secteurs/')}">{t['areas']}</a><span aria-hidden="true">/</span><span>{titre}</span></nav>
    <p class="kick">{ico('pin')} {ctext(c, 'sous', lang)}</p>
    <h1>{titre}</h1>
    <p class="lead">{ctext(c, 'tagline', lang)}</p>
    <div class="hero-acts"><a class="btn acc lg" href="{est}">{t['est']}</a><a class="btn light lg" href="#biens">{t['see']}</a></div>
  </div>
  {credit}
</section>
<section><div class="wrap">
  <div class="cfacts reveal">
    <div><b>{pm_txt}</b><small>{t['avg']}</small></div>
    <div><b data-commune-count>{count}</b><small>{count_lbl}</small></div>
    {f3}
    <div><b>{fait[0]}</b><small>{fait[1]}</small></div>
  </div>
  <div class="split cintro">
    <div class="prose reveal"><span class="eyebrow">{t['sector']}</span><h2>{t['living'](li)}</h2>{''.join(f'<p>{p}</p>' for p in ctext(c, 'intro', lang))}
      <ul class="checks">{''.join(f'<li>{x}</li>' for x in ctext(c, 'atouts', lang))}</ul></div>
    <div class="reveal"><div class="cmap" data-commune-map="{mapdata}"></div><p class="small muted" style="margin-top:10px">{geo_note}</p></div>
  </div>
</div></section>
<section class="sec-alt" id="biens"><div class="wrap">
  <div class="sh"><div><span class="eyebrow">{t['buy']}</span><h2>{t['biens'](li)}</h2><p class="muted">{t['biens_sub']}</p></div><a class="btn ghost" href="{L(lang, '/acheter/')}?q={html.escape(c['court'])}">{t['search_area']}</a></div>
  <div class="cards" data-annonces="commune" data-communes="{html.escape('|'.join(c['communes']))}" data-quartiers="{html.escape('|'.join(c['quartiers']))}" data-lieu="{html.escape(li)}" data-ville="{html.escape(c['court'])}" data-limit="6"></div>
</div></section>
<section><div class="wrap"><div class="cta-band reveal"><div><span class="eyebrow">{t['sell']}</span><h2>{t['selling'](li)}</h2><p>{t['sell_p']}</p></div>
  <div class="acts"><a class="btn acc lg" href="{est}">{t['est']}</a><a class="btn ghost lg" href="{L(lang, '/contact/')}?sujet=estimation#rdv">{t['rdv']}</a></div></div></div></section>
<section class="sec-alt"><div class="narrow faq reveal"><h2>{t['faq']}</h2>{faq}
  <p class="small muted" style="margin-top:22px">{t['note']}</p></div></section>
<section><div class="wrap"><div class="sh"><div><span class="eyebrow">{t['near']}</span><h2>{t['voisins']}</h2></div><a class="go" href="{L(lang, '/secteurs/')}">{t['all12']}</a></div>
  <div class="towns four">{voisins}</div></div></section>'''
    meta = {'title': t['title'](li), 'desc': ctext(c, 'tagline', lang) + t['desc'], 'nav': 'secteurs', 'hero': True,
            'head': '<link rel="stylesheet" href="/assets/vendor/leaflet/leaflet.css"><script src="/assets/vendor/leaflet/leaflet.js" defer></script>',
            'ld': f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(crumbs, ensure_ascii=False)}</script>'}
    if ph:
        meta['image'] = ph[0]
    alts = {'fr': area_href('fr', c['slug']), 'en': area_href('en', c['slug'])}
    p = f'secteurs/{c["slug"]}' if lang == 'fr' else f'en/areas/{c["slug"]}'
    return page(meta, body, 'commune', p, lang=lang, alts=alts)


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


def dest_of(lang, slug):
    if slug == '404':
        return ROOT / ('404.html' if lang == 'fr' else 'en/404.html')
    p = path_of(lang, slug)
    return ROOT / (p + '/index.html' if p else 'index.html')


def build():
    out = []
    try:
        annonces = json.loads((ROOT / 'annonces.json').read_text(encoding='utf-8'))
    except Exception:
        annonces = []
    sold = [a for a in annonces if re.search(r'vendu|compromis', str(a.get('statut', '')), re.I)]
    home8 = ['cherbourg-en-cotentin', 'tourlaville', 'la-hague', 'les-pieux', 'valognes', 'saint-vaast-la-hougue', 'barneville-carteret',
             'bricquebec-en-cotentin']
    exists = {lang: {f.stem for f in SRC[lang].glob('*.html')} for lang in SRC}
    for lang in ('fr', 'en'):
        tokens = {'communes_grid': communes_grid(lang=lang), 'communes_grid_home': communes_grid(home8, 'towns four', lang),
                  'stat_vendus': str(len(sold)), 'stat_total': str(len(annonces)), 'stat_dispo': str(len(annonces) - len(sold))}
        conf = conf_for(lang)
        for f in sorted(SRC[lang].glob('*.html')):
            raw = f.read_text(encoding='utf-8')
            m = re.match(r'<!--(\{.*?\})-->\s*', raw, re.S)
            meta, body = json.loads(m.group(1)), raw[m.end():]
            for k, v in list(conf.items()) + list(tokens.items()):
                if isinstance(v, str):
                    body = body.replace('{{' + k + '}}', v)
            body = re.sub(r'\{\{ico:([a-z]+)\}\}', lambda mm: ico(mm.group(1)), body)
            slug = f.stem
            fr_slug = slug if lang == 'fr' else EN2FR.get(slug)
            en_slug = FR2EN.get(slug) if lang == 'fr' else slug
            alts = None
            if fr_slug and en_slug and fr_slug in exists['fr'] and en_slug in exists['en'] and slug != '404':
                alts = {'fr': href('fr', fr_slug), 'en': href('en', en_slug)}
            dest = dest_of(lang, slug)
            dest.parent.mkdir(parents=True, exist_ok=True)
            cls_slug = fr_slug or ('guide' if slug == 'buying-in-france' else slug)
            dest.write_text(page(meta, body, slug, lang=lang, alts=alts, cls_slug=cls_slug), encoding='utf-8')
            if not meta.get('noindex'):
                out.append(SITE_URL + href(lang, slug))
            print('✓', dest.relative_to(ROOT))
    for lang in ('fr', 'en'):
        for c in COMMUNES:
            dest = ROOT / ('secteurs' if lang == 'fr' else 'en/areas') / c['slug'] / 'index.html'
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(commune_page(c, annonces, lang), encoding='utf-8')
            out.append(SITE_URL + area_href(lang, c['slug']))
        print('✓', ('secteurs' if lang == 'fr' else 'en/areas') + '/<12 communes>/index.html')
    locator_svgs()
    print('✓ assets/img/communes/*.svg')
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in out) + '</urlset>\n', encoding='utf-8')
    (ROOT / 'robots.txt').write_text(f'User-agent: *\nDisallow: /crm/\nDisallow: /propositions/\nSitemap: {SITE_URL}/sitemap.xml\n', encoding='utf-8')
    print('✓ sitemap.xml, robots.txt')


if __name__ == '__main__':
    build()
