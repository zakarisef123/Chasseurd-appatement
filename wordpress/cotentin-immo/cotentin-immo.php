<?php
/**
 * Plugin Name:       Ismaïl Oujdi Immobilier — Site et CRM
 * Plugin URI:        https://nextvaluedigital.com/
 * Description:       Site multipage (français et anglais) et CRM d'Ismaïl Oujdi, conseiller immobilier dans le Cotentin. Le site remplace l'affichage public de WordPress, les demandes et rendez-vous arrivent dans le CRM (adresse /crm/) et par e-mail.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            NextValueDigital
 * Author URI:        https://nextvaluedigital.com/
 * License:           Propriétaire
 * Text Domain:       cotentin-immo
 */

if (!defined('ABSPATH')) {
	exit;
}

define('CCI_VERSION', '1.0.0');
define('CCI_BUILD', '@BUILD@'); // remplacé à la fabrication du zip (wordpress/build.py)
define('CCI_FILE', __FILE__);
define('CCI_DIR', __DIR__);
define('CCI_SITE', __DIR__ . '/site');
/* adresse inscrite dans les pages fabriquées (canonical, sitemap, données structurées) : remplacée à l'envoi par l'adresse du site WordPress */
define('CCI_SOURCE_URL', 'https://cotentin-chasse-immo.netlify.app');
define('CCI_NOTIFY_DEFAULT', 'ismail.oujdi@immobilier.email');

require_once __DIR__ . '/inc/store.php';
require_once __DIR__ . '/inc/rdv.php';
require_once __DIR__ . '/inc/stats.php';
require_once __DIR__ . '/inc/api.php';
require_once __DIR__ . '/inc/router.php';
if (is_admin()) {
	require_once __DIR__ . '/inc/admin.php';
}

register_activation_hook(__FILE__, 'cci_activate');

/* le site sert son propre plan du site (/sitemap.xml) : celui de WordPress listerait des pages sans rapport */
add_filter('wp_sitemaps_enabled', '__return_false');

/* pages du site, API du CRM et fichiers : avant que WordPress n'analyse l'adresse */
add_filter('do_parse_request', 'cci_handle_request', 1, 3);
/* adresse inconnue de WordPress comme du site : page 404 du site */
add_action('template_redirect', 'cci_handle_404', 0);
/* lien « CRM » dans la barre d'administration */
add_action('admin_bar_menu', 'cci_admin_bar', 80);

function cci_activate() {
	cci_data_dir();
	cci_photos_dir();
	cci_secret();
	add_option('cci_notify', '1');
	add_option('cci_notify_email', CCI_NOTIFY_DEFAULT);
	add_option('cci_wp_admins', '1');
	/* sans permaliens, le serveur n'envoie pas les adresses du site à WordPress */
	if (get_option('permalink_structure') === '') {
		global $wp_rewrite;
		$wp_rewrite->set_permalink_structure('/%postname%/');
		flush_rewrite_rules(true);
	}
}

function cci_admin_bar($bar) {
	if (!current_user_can('manage_options')) {
		return;
	}
	$bar->add_node(array(
		'id'    => 'cci-crm',
		'title' => 'CRM immobilier',
		'href'  => home_url('/crm/'),
		'meta'  => array('target' => '_blank'),
	));
}
