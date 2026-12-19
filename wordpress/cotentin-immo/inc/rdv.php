<?php
/*
 * Rendez-vous en ligne : créneaux libres calculés depuis l'agenda du CRM.
 * Traduction fidèle de netlify/rdv.cjs (même résultat que sur Netlify et le serveur Node).
 * Heures de Paris manipulées comme des « heures murales » (gmmktime sur les chiffres de l'heure de Paris).
 */

if (!defined('ABSPATH')) {
	exit;
}

function cci_rdv_types() {
	return array('estimation' => 60, 'visite' => 45, 'visio' => 30, 'appel' => 30);
}

function cci_rdv_defaults() {
	$sem = array(array('09:00', '12:00'), array('14:00', '19:00'));
	return array(
		'jours'    => array(1 => $sem, 2 => $sem, 3 => $sem, 4 => $sem, 5 => $sem, 6 => array(array('09:00', '12:00'))),
		'types'    => array(
			'estimation' => array('actif' => true, 'duree' => 60),
			'visite'     => array('actif' => true, 'duree' => 45),
			'visio'      => array('actif' => true, 'duree' => 30),
			'appel'      => array('actif' => true, 'duree' => 30),
		),
		'delaiMin' => 24,
		'horizon'  => 21,
		'pas'      => 30,
		'pause'    => 15,
		'maxJours' => 14,
	);
}

/* durée par défaut d'une tâche de l'agenda selon son type (minutes) */
function cci_rdv_task_dur($type) {
	$d = array('Visite' => 45, 'Estimation' => 60, 'RDV vendeur' => 60, 'RDV acquéreur' => 45, 'Signature' => 90, 'Appel' => 30);
	return isset($d[$type]) ? $d[$type] : 0;
}

function cci_rdv_min($s) {
	if (is_array($s) || $s === null) {
		return null;
	}
	return preg_match('/^(\d{1,2}):(\d{2})/', (string) $s, $m) ? (int) $m[1] * 60 + (int) $m[2] : null;
}

function cci_rdv_hm($t) {
	return sprintf('%02d:%02d', intdiv((int) $t, 60), (int) $t % 60);
}

function cci_rdv_is_date($s) {
	return is_string($s) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $s);
}

/* jours fériés en France métropolitaine (fêtes fixes + lundi de Pâques, Ascension, lundi de Pentecôte) */
function cci_rdv_ferie($ds) {
	static $cache = array();
	$y = (int) substr($ds, 0, 4);
	if (!isset($cache[$y])) {
		$a = $y % 19; $b = intdiv($y, 100); $c = $y % 100; $d = intdiv($b, 4); $e = $b % 4; $f = intdiv($b + 8, 25); $g = intdiv($b - $f + 1, 3);
		$h = (19 * $a + $b - $d - $g + 15) % 30; $i = intdiv($c, 4); $k = $c % 4; $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7; $m = intdiv($a + 11 * $h + 22 * $l, 451);
		$mo = intdiv($h + $l - 7 * $m + 114, 31); $da = (($h + $l - 7 * $m + 114) % 31) + 1;
		$paques = gmmktime(0, 0, 0, $mo, $da, $y);
		$set = array();
		foreach (array('01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25') as $x) {
			$set[$y . '-' . $x] = true;
		}
		foreach (array(1, 39, 50) as $n) {
			$set[gmdate('Y-m-d', $paques + $n * 86400)] = true;
		}
		$cache[$y] = $set;
	}
	return isset($cache[$y][$ds]);
}

/* « heure murale » en secondes : date + minutes */
function cci_rdv_wall($d, $t) {
	$p = explode('-', $d);
	return gmmktime(0, 0, 0, (int) $p[1], (int) $p[2], (int) $p[0]) + (int) round($t * 60);
}

function cci_rdv_num($v, $def, $lo, $hi) {
	if (is_bool($v)) {
		$v = $v ? 1 : 0;
	}
	if (!is_numeric($v)) {
		return $def;
	}
	$v = $v + 0;
	return min($hi, max($lo, $v));
}

function cci_rdv_settings($db) {
	$D = cci_rdv_defaults();
	$d = (is_array($db) && isset($db['settings']['dispo']) && is_array($db['settings']['dispo'])) ? $db['settings']['dispo'] : array();
	$types = array();
	foreach (cci_rdv_types() as $k => $dur) {
		$own = (isset($d['types'][$k]) && is_array($d['types'][$k])) ? $d['types'][$k] : array();
		$types[$k] = array_merge($D['types'][$k], $own);
	}
	return array(
		'actif'    => !array_key_exists('actif', $d) || $d['actif'] !== false,
		'jours'    => (isset($d['jours']) && is_array($d['jours'])) ? $d['jours'] : $D['jours'],
		'types'    => $types,
		'delaiMin' => cci_rdv_num(isset($d['delaiMin']) ? $d['delaiMin'] : null, $D['delaiMin'], 0, 24 * 14),
		'horizon'  => cci_rdv_num(isset($d['horizon']) ? $d['horizon'] : null, $D['horizon'], 1, 90),
		'pas'      => cci_rdv_num(isset($d['pas']) ? $d['pas'] : null, $D['pas'], 10, 120),
		'pause'    => cci_rdv_num(isset($d['pause']) ? $d['pause'] : null, $D['pause'], 0, 120),
		'feries'   => !array_key_exists('feries', $d) || $d['feries'] !== false,
		'maxJours' => $D['maxJours'],
	);
}

/* « maintenant » à Paris, en heure murale */
function cci_rdv_paris_now($now = null) {
	$dt = new DateTime('@' . ($now === null ? time() : (int) $now));
	$dt->setTimezone(new DateTimeZone('Europe/Paris'));
	return array(
		'date' => $dt->format('Y-m-d'),
		'wall' => gmmktime((int) $dt->format('G'), (int) $dt->format('i'), 0, (int) $dt->format('n'), (int) $dt->format('j'), (int) $dt->format('Y')),
	);
}

/* plages occupées de l'agenda ; une tâche « Indisponible » sans heure bloque la journée ; la démonstration du CRM est ignorée */
function cci_rdv_busy($db, $inbox) {
	$out = array();
	$add = function ($d, $h, $dur) use (&$out) {
		if (!cci_rdv_is_date($d)) {
			return;
		}
		$t = cci_rdv_min($h);
		if ($t === null) {
			return;
		}
		$a = cci_rdv_wall($d, $t);
		$n = is_numeric($dur) ? $dur + 0 : 0;
		$out[] = array($a, $a + ($n ? $n : 45) * 60);
	};
	$list = function ($k) use ($db) {
		return (is_array($db) && isset($db[$k]) && is_array($db[$k])) ? $db[$k] : array();
	};
	$g = function ($x, $k) {
		return isset($x[$k]) ? $x[$k] : null;
	};
	foreach ($list('taches') as $t) {
		if (!is_array($t) || $g($t, 'fait') === 'Fait' || cci_truthy($g($t, 'demo')) || !cci_rdv_is_date($g($t, 'date'))) {
			continue;
		}
		if (!cci_truthy($g($t, 'heure'))) {
			if ($g($t, 'type') === 'Indisponible') {
				$out[] = array(cci_rdv_wall($t['date'], 0), cci_rdv_wall($t['date'], 24 * 60));
			}
			continue;
		}
		$add($t['date'], $t['heure'], cci_or($g($t, 'duree'), cci_rdv_task_dur((string) $g($t, 'type')), 30));
	}
	foreach ($list('visites') as $v) {
		if (is_array($v) && $g($v, 'statut') === 'Planifiée' && !cci_truthy($g($v, 'demo'))) {
			$add($g($v, 'date'), $g($v, 'heure'), cci_or($g($v, 'duree'), 45));
		}
	}
	foreach ($list('estimations') as $e) {
		if (is_array($e) && cci_truthy($g($e, 'dateRdv')) && cci_truthy($g($e, 'heure')) && !cci_truthy($g($e, 'demo')) && !in_array($g($e, 'statut'), array('Perdu', 'Avis remis', 'Mandat signé'), true)) {
			$add($e['dateRdv'], $e['heure'], cci_or($g($e, 'duree'), 60));
		}
	}
	foreach ((is_array($inbox) ? $inbox : array()) as $l) {
		if (is_array($l) && $g($l, 'kind') === 'rdv') {
			$add($g($l, 'rdv_date'), $g($l, 'rdv_heure'), $g($l, 'rdv_duree'));
		}
	}
	return $out;
}

function cci_rdv_slots($db, $inbox, $type, $now = null) {
	$TYPES = cci_rdv_types();
	if (!isset($TYPES[$type])) {
		return array('type' => $type, 'jours' => array(), 'error' => 'type');
	}
	$S = cci_rdv_settings($db);
	$T = $S['types'][$type];
	$dur = (isset($T['duree']) && is_numeric($T['duree']) && $T['duree'] + 0) ? $T['duree'] + 0 : $TYPES[$type];
	$res = array('type' => $type, 'duree' => $dur, 'tz' => 'Europe/Paris', 'jours' => array());
	if (!$S['actif'] || !cci_truthy(array_key_exists('actif', $T) ? $T['actif'] : true)) {
		return $res;
	}
	$P = cci_rdv_paris_now($now);
	$min = $P['wall'] + $S['delaiMin'] * 3600;
	$occ = cci_rdv_busy($db, $inbox);
	$gap = $S['pause'] * 60;
	$p = explode('-', $P['date']);
	$base = gmmktime(0, 0, 0, (int) $p[1], (int) $p[2], (int) $p[0]);
	for ($i = 0; $i <= $S['horizon'] && count($res['jours']) < $S['maxJours']; $i++) {
		$day = $base + $i * 86400;
		$ds = gmdate('Y-m-d', $day);
		$dow = (int) gmdate('w', $day);
		if ($S['feries'] && cci_rdv_ferie($ds)) {
			continue;
		}
		$ranges = isset($S['jours'][$dow]) ? $S['jours'][$dow] : (isset($S['jours'][(string) $dow]) ? $S['jours'][(string) $dow] : array());
		$h = array();
		foreach ((is_array($ranges) ? $ranges : array()) as $r) {
			if (!is_array($r) || count($r) < 2) {
				continue;
			}
			$r = array_values($r);
			$a = cci_rdv_min($r[0]);
			$b = cci_rdv_min($r[1]);
			if ($a === null || $b === null) {
				continue;
			}
			for ($t = $a; $t + $dur <= $b; $t += $S['pas']) {
				$s = cci_rdv_wall($ds, $t);
				$e = $s + $dur * 60;
				if ($s < $min) {
					continue;
				}
				foreach ($occ as $o) {
					if ($s < $o[1] + $gap && $o[0] < $e + $gap) {
						continue 2;
					}
				}
				$label = cci_rdv_hm($t);
				if (!in_array($label, $h, true)) {
					$h[] = $label;
				}
			}
		}
		sort($h);
		if ($h) {
			$res['jours'][] = array('d' => $ds, 'h' => $h);
		}
	}
	return $res;
}

function cci_rdv_is_free($db, $inbox, $type, $date, $heure, $now = null) {
	$r = cci_rdv_slots($db, $inbox, $type, $now);
	foreach ($r['jours'] as $j) {
		if ($j['d'] === $date && in_array($heure, $j['h'], true)) {
			return true;
		}
	}
	return false;
}
