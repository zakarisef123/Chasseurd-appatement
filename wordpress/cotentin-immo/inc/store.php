<?php
/*
 * Stockage du CRM : fichiers JSON dans wp-content/uploads/cotentin-immo-data-<clé>/ (dossier protégé),
 * photos dans wp-content/uploads/cotentin-immo-photos/ (publiques).
 * Les données restent en place si l'extension est mise à jour, désactivée ou supprimée.
 */

if (!defined('ABSPATH')) {
	exit;
}

function cci_uploads() {
	static $u = null;
	if ($u === null) {
		$u = wp_upload_dir(null, false);
	}
	return $u;
}

/* dossier privé des données ; retrouvé automatiquement après une réinstallation */
function cci_data_dir() {
	static $dir = null;
	if ($dir !== null) {
		return $dir;
	}
	$base = untrailingslashit(cci_uploads()['basedir']);
	$key = get_option('cci_data_key');
	if (!$key || !is_dir($base . '/cotentin-immo-data-' . $key)) {
		$found = glob($base . '/cotentin-immo-data-*', GLOB_ONLYDIR);
		if ($found) {
			sort($found);
			$key = substr(basename($found[0]), strlen('cotentin-immo-data-'));
		} elseif (!$key) {
			$key = bin2hex(random_bytes(12));
		}
		update_option('cci_data_key', $key, false);
	}
	$dir = $base . '/cotentin-immo-data-' . $key;
	if (!is_dir($dir . '/backups')) {
		wp_mkdir_p($dir . '/backups');
	}
	if (!file_exists($dir . '/.htaccess')) {
		@file_put_contents($dir . '/.htaccess', "# Données privées du CRM\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
		@file_put_contents($dir . '/index.php', "<?php\n// Silence.\n");
		@file_put_contents($dir . '/backups/index.php', "<?php\n// Silence.\n");
	}
	return $dir;
}

function cci_photos_dir() {
	$dir = untrailingslashit(cci_uploads()['basedir']) . '/cotentin-immo-photos';
	if (!is_dir($dir)) {
		wp_mkdir_p($dir);
		@file_put_contents($dir . '/index.php', "<?php\n// Silence.\n");
	}
	return $dir;
}

function cci_photos_url() {
	return wp_make_link_relative(untrailingslashit(cci_uploads()['baseurl']) . '/cotentin-immo-photos');
}

function cci_secret() {
	$s = get_option('cci_secret');
	if (!$s) {
		$s = bin2hex(random_bytes(32));
		update_option('cci_secret', $s, false);
	}
	return $s;
}

/* préfixe aléatoire des fichiers de données : même si le nom du dossier était connu, les fichiers resteraient introuvables */
function cci_file_key() {
	static $k = null;
	if ($k !== null) {
		return $k;
	}
	$k = (string) get_option('cci_file_key');
	if (!preg_match('/^[a-f0-9]{24}$/', $k)) {
		$a = glob(cci_data_dir() . '/*-inbox.json');
		$b = glob(cci_data_dir() . '/*-db.json');
		$found = array_merge($a ? $a : array(), $b ? $b : array());
		$k = ($found && preg_match('/^([a-f0-9]{24})-/', basename($found[0]), $m)) ? $m[1] : bin2hex(random_bytes(12));
		update_option('cci_file_key', $k, false);
	}
	return $k;
}

/* ---------- fichiers JSON ---------- */
function cci_file($name) {
	return cci_data_dir() . '/' . ($name === '.lock' ? $name : cci_file_key() . '-' . $name);
}

function cci_read_raw($name) {
	$f = cci_file($name);
	if (!is_file($f)) {
		return null;
	}
	$raw = file_get_contents($f);
	return ($raw === false || $raw === '') ? null : $raw;
}

/* lecture décodée (tableaux associatifs) : uniquement pour lire, jamais pour réécrire la base du CRM */
function cci_read_json($name, $default) {
	$raw = cci_read_raw($name);
	if ($raw === null) {
		return $default;
	}
	$d = json_decode($raw, true);
	return $d === null ? $default : $d;
}

function cci_write_raw($name, $raw) {
	$f = cci_file($name);
	$tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
	if (file_put_contents($tmp, $raw, LOCK_EX) === false) {
		throw new RuntimeException('Écriture impossible');
	}
	if (!@rename($tmp, $f)) {
		@unlink($tmp);
		if (file_put_contents($f, $raw, LOCK_EX) === false) {
			throw new RuntimeException('Écriture impossible');
		}
	}
}

function cci_encode($data) {
	if (function_exists('ini_set')) {
		@ini_set('serialize_precision', '-1');
	}
	return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);
}

/* exécute $fn en exclusivité (deux demandes simultanées ne s'écrasent pas) */
function cci_locked($fn) {
	$fp = @fopen(cci_file('.lock'), 'c');
	if ($fp) {
		flock($fp, LOCK_EX);
	}
	try {
		return $fn();
	} finally {
		if ($fp) {
			flock($fp, LOCK_UN);
			fclose($fp);
		}
	}
}

/* sauvegarde quotidienne de la base avant écrasement ; 60 jours conservés */
function cci_backup() {
	$src = cci_file('db.json');
	if (!is_file($src)) {
		return;
	}
	$dir = cci_data_dir() . '/backups';
	$f = $dir . '/' . cci_file_key() . '-db-' . gmdate('Y-m-d') . '.json';
	if (is_file($f)) {
		return;
	}
	@copy($src, $f);
	$all = glob($dir . '/' . cci_file_key() . '-db-*.json');
	if ($all) {
		sort($all);
		while (count($all) > 60) {
			@unlink(array_shift($all));
		}
	}
}

/* noms présentés sans le préfixe aléatoire (db-AAAA-MM-JJ.json), comme sur Netlify */
function cci_backups() {
	$all = glob(cci_data_dir() . '/backups/' . cci_file_key() . '-db-*.json');
	$names = $all ? array_map(function ($f) {
		return substr(basename($f), 25);
	}, $all) : array();
	rsort($names);
	return array_values($names);
}

function cci_backup_file($name) {
	return cci_data_dir() . '/backups/' . cci_file_key() . '-' . $name;
}

/* ---------- limites anti-abus (transients) ---------- */
function cci_hits($key, $window) {
	$t = get_transient('cci_rl_' . md5($key));
	$now = time();
	$t = is_array($t) ? array_values(array_filter($t, function ($x) use ($now, $window) {
		return $now - (int) $x < $window;
	})) : array();
	return $t;
}

function cci_hit($key, $window) {
	$t = cci_hits($key, $window);
	$t[] = time();
	set_transient('cci_rl_' . md5($key), $t, $window);
	return count($t);
}

/* ---------- divers ---------- */
function cci_ip($trust_proxy) {
	if ($trust_proxy) {
		foreach (array('HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP') as $h) {
			if (!empty($_SERVER[$h])) {
				$v = trim(explode(',', wp_unslash($_SERVER[$h]))[0]);
				if ($v !== '') {
					return $v;
				}
			}
		}
	}
	return isset($_SERVER['REMOTE_ADDR']) ? wp_unslash($_SERVER['REMOTE_ADDR']) : '';
}

/* valeur « vraie » au sens de JavaScript (utile pour reproduire exactement le CRM) */
function cci_truthy($v) {
	if (is_string($v)) {
		return $v !== '';
	}
	if (is_float($v) && is_nan($v)) {
		return false;
	}
	return (bool) $v || is_array($v);
}

function cci_or() {
	foreach (func_get_args() as $v) {
		if (cci_truthy($v)) {
			return $v;
		}
	}
	return '';
}

function cci_starts($s, $p) {
	return strncmp($s, $p, strlen($p)) === 0;
}

function cci_clip($v, $n = 2000) {
	if (is_array($v)) {
		$v = cci_encode($v);
	}
	$v = (string) $v;
	return function_exists('mb_substr') ? mb_substr($v, 0, $n, 'UTF-8') : substr($v, 0, $n);
}
