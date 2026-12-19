<?php
/*
 * Affichage du site : chaque adresse publique (/, /acheter/, /en/buy/, /assets/…, /crm/…) est servie
 * depuis le dossier site/ de l'extension, avant que WordPress ne cherche une page.
 * Les adresses propres à WordPress (/wp-admin, /wp-json, /wp-login.php…) ne sont pas touchées.
 */

if (!defined('ABSPATH')) {
	exit;
}

/* chemin demandé, encore encodé (ex. /api/inbox/abc%20d) */
function cci_raw_path() {
	$uri = isset($_SERVER['REQUEST_URI']) ? (string) wp_unslash($_SERVER['REQUEST_URI']) : '/';
	if (preg_match('#^https?://[^/]+(/.*)?$#i', $uri, $m)) {
		$uri = isset($m[1]) ? $m[1] : '/';
	}
	$path = explode('?', $uri, 2)[0];
	$path = explode('#', $path, 2)[0];
	return $path === '' ? '/' : $path;
}

function cci_qs() {
	$q = isset($_SERVER['QUERY_STRING']) ? (string) wp_unslash($_SERVER['QUERY_STRING']) : '';
	return $q === '' ? '' : '?' . $q;
}

function cci_home_path() {
	$h = wp_parse_url(home_url('/'), PHP_URL_PATH);
	return $h ? $h : '/';
}

/* adresses réservées à WordPress */
function cci_wp_path($path) {
	foreach (array('/wp-admin', '/wp-login.php', '/wp-json', '/wp-content/', '/wp-includes/', '/wp-cron.php', '/xmlrpc.php', '/wp-signup.php', '/wp-activate.php', '/wp-comments-post.php', '/wp-trackback.php', '/wp-sitemap', '/feed', '/comments/feed') as $p) {
		if (cci_starts($path, $p)) {
			return true;
		}
	}
	return false;
}

/* paramètres qui demandent une page WordPress (aperçu d'article, API REST sans permaliens…) */
function cci_wp_query() {
	foreach (array('rest_route', 'p', 'page_id', 'preview', 'preview_id', 'attachment_id', 'feed', 's', 'author', 'cat', 'post_type', 'customize_changeset_uuid') as $k) {
		if (isset($_GET[$k])) {
			return true;
		}
	}
	return false;
}

function cci_handle_request($do, $wp = null, $extra = null) {
	if (cci_home_path() !== '/') {
		return $do; // le site doit être à la racine du domaine (voir l'avertissement dans l'administration)
	}
	$raw = cci_raw_path();

	if (cci_starts($raw, '/api/')) {
		cci_api($raw); // répond et s'arrête
	}
	if (cci_wp_path($raw) || ($raw === '/' && cci_wp_query())) {
		return $do;
	}
	$m = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';
	if ($m !== 'GET' && $m !== 'HEAD') {
		return $do;
	}
	$path = rawurldecode($raw);

	/* anciennes adresses */
	$legacy = array('/annonces.html' => '/acheter/', '/annonce.html' => '/annonce/');
	if (isset($legacy[$path])) {
		cci_redirect($legacy[$path] . cci_qs());
	}

	/* photos envoyées depuis le CRM, adressées comme sur Netlify (/uploads/nom.jpg) */
	if (cci_starts($path, '/uploads/')) {
		$name = substr($path, 9);
		if (preg_match('/^[\w-]+\.(jpg|jpeg|png|webp)$/i', $name) && is_file(cci_photos_dir() . '/' . $name)) {
			cci_send_file(cci_photos_dir() . '/' . $name, 200);
		}
		return $do;
	}

	$file = cci_site_file($path);
	if ($file === 'dir') {
		cci_redirect($raw . '/' . cci_qs());
	}
	if ($file) {
		cci_send_file($file, 200);
	}
	return $do;
}

/* fichier du site correspondant au chemin ; 'dir' si un « / » final manque */
function cci_site_file($path) {
	if (strpos($path, "\0") !== false || strpos($path, '\\') !== false) {
		return null;
	}
	foreach (explode('/', $path) as $seg) {
		if ($seg !== '' && $seg[0] === '.') {
			return null; // fichiers cachés, « .. »
		}
	}
	$rel = ltrim($path, '/');
	if ($rel === '' || substr($rel, -1) === '/') {
		$f = CCI_SITE . '/' . $rel . 'index.html';
	} else {
		$f = CCI_SITE . '/' . $rel;
		if (is_dir($f)) {
			return is_file($f . '/index.html') ? 'dir' : null;
		}
	}
	if (!is_file($f)) {
		return null;
	}
	$real = realpath($f);
	$base = realpath(CCI_SITE);
	if ($real === false || $base === false || strpos($real, $base . DIRECTORY_SEPARATOR) !== 0) {
		return null;
	}
	return $real;
}

function cci_redirect($to) {
	while (ob_get_level() > 0) {
		if (!@ob_end_clean()) {
			break;
		}
	}
	status_header(301);
	header('Location: ' . $to);
	header('Cache-Control: public, max-age=3600');
	exit;
}

/* adresse du site WordPress dans les pages ; versions des feuilles de style et scripts (cache navigateur) */
function cci_localize($s, $is_html) {
	$home = untrailingslashit(home_url());
	if ($home !== CCI_SOURCE_URL) {
		$s = str_replace(CCI_SOURCE_URL, $home, $s);
	}
	if ($is_html) {
		$v = CCI_BUILD;
		$s = preg_replace_callback('/\b(href|src)=("|\')([^"\'?#\s]+\.(?:css|js))\2/i', function ($m) use ($v) {
			if (preg_match('#^(?:[a-z][a-z0-9+.-]*:)?//#i', $m[3])) {
				return $m[0];
			}
			return $m[1] . '=' . $m[2] . $m[3] . '?v=' . $v . $m[2];
		}, $s);
	}
	return $s;
}

function cci_fresh($etag, $mtime) {
	$inm = isset($_SERVER['HTTP_IF_NONE_MATCH']) ? (string) wp_unslash($_SERVER['HTTP_IF_NONE_MATCH']) : '';
	if ($inm !== '') {
		if (trim($inm) === '*') {
			return true;
		}
		$norm = function ($t) {
			$t = trim($t);
			if (stripos($t, 'W/') === 0) {
				$t = substr($t, 2);
			}
			return preg_replace('/-(gzip|br|deflate|zstd)"$/', '"', $t); // étiquettes modifiées par la compression du serveur
		};
		foreach (explode(',', $inm) as $t) {
			if ($norm($t) === $etag) {
				return true;
			}
		}
		return false;
	}
	$ims = isset($_SERVER['HTTP_IF_MODIFIED_SINCE']) ? strtotime((string) wp_unslash($_SERVER['HTTP_IF_MODIFIED_SINCE'])) : false;
	return $ims !== false && $ims >= $mtime;
}

function cci_send_file($file, $status) {
	$types = array(
		'html' => 'text/html; charset=utf-8', 'css' => 'text/css; charset=utf-8', 'js' => 'text/javascript; charset=utf-8',
		'json' => 'application/json; charset=utf-8', 'geojson' => 'application/geo+json', 'xml' => 'application/xml; charset=utf-8',
		'txt' => 'text/plain; charset=utf-8', 'webmanifest' => 'application/manifest+json', 'map' => 'application/json',
		'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'webp' => 'image/webp',
		'avif' => 'image/avif', 'gif' => 'image/gif', 'ico' => 'image/x-icon', 'woff2' => 'font/woff2', 'woff' => 'font/woff',
		'ttf' => 'font/ttf', 'otf' => 'font/otf', 'pdf' => 'application/pdf', 'mp4' => 'video/mp4', 'webm' => 'video/webm',
	);
	$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
	$type = isset($types[$ext]) ? $types[$ext] : 'application/octet-stream';
	$path = rawurldecode(cci_raw_path());
	$private = get_option('blog_public') === '0'; // « Demander aux moteurs de recherche de ne pas indexer ce site »
	$mtime = (int) filemtime($file);
	$body = null;
	if ($ext === 'html' || $ext === 'xml' || $ext === 'txt') {
		$body = (string) file_get_contents($file);
		if ($private && $path === '/robots.txt') {
			$body = "User-agent: *\nDisallow: /\n";
		} else {
			$body = cci_localize($body, $ext === 'html');
		}
		$etag = '"' . substr(md5($body), 0, 20) . '"';
		$len = strlen($body);
	} else {
		$len = (int) filesize($file);
		$etag = '"' . dechex($mtime) . '-' . dechex($len) . '"';
	}

	if (!defined('DONOTCACHEPAGE') && cci_starts($path, '/crm/')) {
		define('DONOTCACHEPAGE', true);
	}
	while (ob_get_level() > 0) {
		if (!@ob_end_clean()) {
			break;
		}
	}
	status_header($status);
	if (function_exists('header_remove')) {
		header_remove('Expires');
		header_remove('Pragma');
		header_remove('X-Pingback');
		header_remove('Link');
	}
	header('Content-Type: ' . $type);
	header('X-Content-Type-Options: nosniff');
	header('Referrer-Policy: strict-origin-when-cross-origin');
	if (cci_starts($path, '/crm/')) {
		header('X-Robots-Tag: noindex, nofollow');
		header('X-Frame-Options: SAMEORIGIN');
	} elseif ($private && $ext === 'html') {
		header('X-Robots-Tag: noindex, nofollow');
	}
	if ($status !== 200 || $ext === 'html') {
		$cache = 'no-cache';
	} elseif ($ext === 'css' || $ext === 'js') {
		$cache = isset($_GET['v']) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
	} elseif (in_array($ext, array('json', 'geojson', 'xml', 'txt', 'webmanifest', 'map'), true)) {
		$cache = 'public, max-age=300';
	} else {
		$cache = 'public, max-age=2592000';
	}
	header('Cache-Control: ' . $cache);
	header('ETag: ' . $etag);
	header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
	if ($status === 200 && cci_fresh($etag, $mtime)) {
		status_header(304);
		exit;
	}
	if (!ini_get('zlib.output_compression')) {
		header('Content-Length: ' . $len);
	}
	if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'HEAD') {
		exit;
	}
	if ($body !== null) {
		echo $body;
	} else {
		readfile($file);
	}
	exit;
}

/* adresse inconnue du site comme de WordPress : page 404 du site (anglaise sous /en/) */
function cci_handle_404() {
	if (!is_404() || cci_home_path() !== '/') {
		return;
	}
	$raw = cci_raw_path();
	if (cci_wp_path($raw)) {
		return;
	}
	$en = preg_match('#^/en(/|$)#', $raw) && is_file(CCI_SITE . '/en/404.html');
	$f = $en ? CCI_SITE . '/en/404.html' : CCI_SITE . '/404.html';
	if (is_file($f)) {
		cci_send_file($f, 404);
	}
}
