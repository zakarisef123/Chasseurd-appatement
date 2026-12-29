<?php
/**
 * Mesure d'audience du site et de son tunnel de conversion, anonyme et sans cookie.
 * Portage fidèle de netlify/stats.cjs : compteurs par jour (heure de Paris), un fichier par mois, 25 mois conservés.
 * Aucune adresse IP, aucun identifiant, aucune donnée personnelle n'est enregistré.
 *
 * @package CotentinImmo
 */

defined('ABSPATH') || exit;

function cci_stats_groups() {
	return array('accueil', 'acheter', 'annonce', 'carte', 'conseiller', 'contact', 'estimation', 'faq', 'honoraires', 'investir',
		'mentions-legales', 'recherche-sur-mesure', 'secteurs', 'commune', 'vendre', 'guide', '404');
}

/* événements acceptés et valeurs possibles de leur précision « k » (null : sans précision, 'libre' : [a-z0-9-]) */
function cci_stats_events() {
	$wz = array('vendre', 'acheter', 'investir');
	$nudge = array('vendre', 'acheter');
	return array(
		'view' => null, 'est_start' => null, 'est_result' => null, 'tel' => null, 'wa' => null, 'mail' => null, 'fav' => null,
		'wz_start' => $wz, 'wz_done' => $wz,
		'bk_slot' => array('estimation', 'visite', 'visio', 'appel'),
		'lead' => array('rdv-estimation', 'rdv-visite', 'rdv-visio', 'rdv-appel', 'alerte', 'estimation', 'vendeur', 'acheteur', 'investisseur', 'recherche', 'autre'),
		'nudge_show' => $nudge, 'nudge_click' => $nudge, 'nudge_close' => $nudge,
		'next' => 'libre',
	);
}

const CCI_STATS_MAX_KEYS = 300;
const CCI_STATS_KEEP_MONTHS = 25;
const CCI_STATS_MAX_DAYS = 800;

/* chaîne au sens de JavaScript String(v ?? '') pour les valeurs simples d'un JSON */
function cci_stats_str($v) {
	if ($v === null) {
		return '';
	}
	if (is_bool($v)) {
		return $v ? 'true' : 'false';
	}
	if (is_array($v)) {
		return '';
	}
	if (is_float($v) && floor($v) === $v && abs($v) < 1e15) {
		return (string) (int) $v;
	}
	return (string) $v;
}

function cci_stats_source($v) {
	$s = mb_substr(trim(preg_replace('/\s+/u', ' ', cci_stats_str($v))), 0, 48);
	return ($s !== '' && preg_match('/^[\p{L}\p{N} .\/:\'()+&-]+$/u', $s)) ? $s : '';
}

function cci_stats_host($v) {
	$s = mb_substr(strtolower(cci_stats_str($v)), 0, 80);
	return preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/', $s) ? $s : '';
}

function cci_stats_path($v) {
	$s = mb_substr(cci_stats_str($v), 0, 100);
	return preg_match('/^\/[a-z0-9\/_.-]*$/i', $s) ? strtolower($s) : '';
}

/* événement reçu du site -> événement propre, ou null (robot, format inconnu) */
function cci_stats_clean($b, $ua) {
	$bot = '/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python|httpclient|java\/|go-http|axios|node-fetch|scrapy/i';
	if (!is_array($b) || (count($b) && array_keys($b) === range(0, count($b) - 1)) || preg_match($bot, (string) $ua)) {
		return null;
	}
	$t = cci_stats_str(isset($b['t']) ? $b['t'] : null);
	$events = cci_stats_events();
	if (!array_key_exists($t, $events)) {
		return null;
	}
	$ev = array('t' => $t);
	$allowed = $events[$t];
	if ($allowed !== null) {
		$k = cci_stats_str(isset($b['k']) ? $b['k'] : null);
		if ($allowed === 'libre' ? !preg_match('/^[a-z0-9-]{1,24}$/', $k) : !in_array($k, $allowed, true)) {
			return null;
		}
		$ev['k'] = $k;
	}
	$g = cci_stats_str(isset($b['g']) ? $b['g'] : null);
	$ev['g'] = in_array($g, cci_stats_groups(), true) ? $g : 'autre';
	$ev['en'] = isset($b['l']) && $b['l'] === 'en';
	$ev['s'] = cci_stats_source(isset($b['s']) ? $b['s'] : null);
	$n = isset($b['n']) ? $b['n'] : null;
	if ($t === 'view' && ($n === 1 || $n === '1' || $n === true || $n === 1.0)) {
		$ev['n'] = true;
		$ev['p'] = cci_stats_path(isset($b['p']) ? $b['p'] : null);
		$ev['r'] = cci_stats_host(isset($b['r']) ? $b['r'] : null);
	}
	if ($t === 'lead' && isset($b['sg']) && in_array($b['sg'], array('v', 'a', 'o'), true)) {
		$ev['sg'] = $b['sg'];
	}
	return $ev;
}

function cci_stats_inc(&$map, $key) {
	if ($key === '' || $key === null) {
		return;
	}
	if (!array_key_exists($key, $map) && count($map) >= CCI_STATS_MAX_KEYS) {
		$key = '(autres)';
	}
	$map[$key] = (isset($map[$key]) ? $map[$key] : 0) + 1;
}

/* ajoute un événement au mois array('JJ' => jour) ; $date au format AAAA-MM-JJ */
function cci_stats_add($month, $ev, $date) {
	if (!is_array($month)) {
		$month = array();
	}
	$dd = substr($date, 8, 2);
	$d = (isset($month[$dd]) && is_array($month[$dd])) ? $month[$dd] : array();
	foreach (array('v', 'e', 'lp', 'rf', 'f', 'c', 'dc') as $k) {
		if (isset($d[$k]) && !is_array($d[$k])) {
			unset($d[$k]);
		}
	}
	$m = function ($k) use (&$d) {
		if (!isset($d[$k])) {
			$d[$k] = array();
		}
	};
	if ($ev['t'] === 'view') {
		$d['pv'] = (isset($d['pv']) ? $d['pv'] : 0) + 1;
		if ($ev['en']) {
			$d['en'] = (isset($d['en']) ? $d['en'] : 0) + 1;
		}
		$m('v');
		cci_stats_inc($d['v'], $ev['g']);
		if (!empty($ev['n'])) {
			$m('e');
			cci_stats_inc($d['e'], $ev['s'] !== '' ? $ev['s'] : 'Direct');
			if ($ev['p'] !== '') {
				$m('lp');
				cci_stats_inc($d['lp'], $ev['p']);
			}
			if ($ev['r'] !== '') {
				$m('rf');
				cci_stats_inc($d['rf'], $ev['r']);
			}
		}
	} else {
		$m('f');
		cci_stats_inc($d['f'], isset($ev['k']) ? $ev['t'] . ':' . $ev['k'] : $ev['t']);
		if ($ev['t'] === 'lead') {
			if (isset($ev['sg'])) {
				cci_stats_inc($d['f'], 'seg:' . $ev['sg']);
			}
			$m('c');
			cci_stats_inc($d['c'], $ev['s'] !== '' ? $ev['s'] : 'Direct');
		}
		if (in_array($ev['t'], array('tel', 'wa', 'mail'), true)) {
			$m('dc');
			cci_stats_inc($d['dc'], $ev['s'] !== '' ? $ev['s'] : 'Direct');
		}
	}
	$month[$dd] = $d;
	return $month;
}

function cci_stats_today($now = null) {
	$p = cci_rdv_paris_now($now);
	return $p['date'];
}

function cci_stats_shift($date, $n) {
	return gmdate('Y-m-d', gmmktime(12, 0, 0, (int) substr($date, 5, 2), (int) substr($date, 8, 2) + $n, (int) substr($date, 0, 4)));
}

/* mois AAAA-MM couverts par la période */
function cci_stats_months_between($from, $to) {
	$out = array();
	$y = (int) substr($from, 0, 4);
	$mo = (int) substr($from, 5, 2);
	$y2 = (int) substr($to, 0, 4);
	$m2 = (int) substr($to, 5, 2);
	while ($y < $y2 || ($y === $y2 && $mo <= $m2)) {
		$out[] = sprintf('%04d-%02d', $y, $mo);
		if (++$mo > 12) {
			$mo = 1;
			$y++;
		}
	}
	return $out;
}

/* période demandée : les N derniers jours, aujourd'hui compris */
function cci_stats_period($days, $now = null) {
	$n = (int) $days;
	if ($n < 1) {
		$n = 30;
	}
	$n = min(CCI_STATS_MAX_DAYS, $n);
	$to = cci_stats_today($now);
	return array('from' => cci_stats_shift($to, -($n - 1)), 'to' => $to);
}

/* jours de la période, chacun array('day' => …) + compteurs */
function cci_stats_days($months, $from, $to) {
	$out = array();
	for ($d = $from; $d <= $to; $d = cci_stats_shift($d, 1)) {
		$mo = isset($months[substr($d, 0, 7)]) ? $months[substr($d, 0, 7)] : null;
		$x = (is_array($mo) && isset($mo[substr($d, 8, 2)]) && is_array($mo[substr($d, 8, 2)])) ? $mo[substr($d, 8, 2)] : array();
		$out[] = array('day' => $d) + $x;
	}
	return $out;
}

/* mois trop anciens (conservation : 25 mois) */
function cci_stats_expired($keys, $now = null) {
	$t = cci_stats_today($now);
	$limit = (int) substr($t, 0, 4) * 12 + (int) substr($t, 5, 2) - CCI_STATS_KEEP_MONTHS;
	return array_values(array_filter($keys, function ($k) use ($limit) {
		return preg_match('/^(\d{4})-(\d{2})$/', $k, $r) && (int) $r[1] * 12 + (int) $r[2] <= $limit;
	}));
}

/* JSON : les compteurs restent des objets, même vides ou à clés numériques (« 404 », jours « 10 » à « 31 ») */
function cci_stats_day_object($d) {
	foreach (array('v', 'e', 'lp', 'rf', 'f', 'c', 'dc') as $k) {
		if (isset($d[$k]) && is_array($d[$k])) {
			$d[$k] = (object) $d[$k];
		}
	}
	return (object) $d;
}

function cci_stats_month_object($month) {
	$out = array();
	foreach ($month as $dd => $d) {
		$out[(string) $dd] = is_array($d) ? cci_stats_day_object($d) : $d;
	}
	return (object) $out;
}

/* ---------- stockage : un fichier JSON par mois dans le dossier privé des données ---------- */
function cci_stats_file($ym) {
	return 'stats-' . $ym . '.json';
}

function cci_stats_record($ev) {
	cci_locked(function () use ($ev) {
		$date = cci_stats_today();
		$ym = substr($date, 0, 7);
		$fresh = cci_read_raw(cci_stats_file($ym)) === null;
		$month = cci_read_json(cci_stats_file($ym), array());
		cci_write_raw(cci_stats_file($ym), cci_encode(cci_stats_month_object(cci_stats_add(is_array($month) ? $month : array(), $ev, $date))));
		if ($fresh) {
			$prefix = cci_data_dir() . '/' . cci_file_key() . '-stats-';
			$files = glob($prefix . '*.json');
			$keys = array();
			foreach (is_array($files) ? $files : array() as $f) {
				$keys[] = substr($f, strlen($prefix), 7);
			}
			foreach (cci_stats_expired($keys) as $k) {
				@unlink(cci_file(cci_stats_file($k)));
			}
		}
	});
}

function cci_stats_read($days) {
	$p = cci_stats_period($days);
	$months = array();
	foreach (cci_stats_months_between($p['from'], $p['to']) as $k) {
		$months[$k] = cci_read_json(cci_stats_file($k), array());
	}
	return array('from' => $p['from'], 'to' => $p['to'], 'days' => array_map('cci_stats_day_object', cci_stats_days($months, $p['from'], $p['to'])));
}
