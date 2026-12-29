<?php
/*
 * API du site et du CRM (/api/…) : même contrat que netlify/functions/api.mjs et server.js.
 * Publique : status, annonces, slots, leads, events (mesure d'audience anonyme), login, logout.
 * Protégée (session du CRM ou administrateur WordPress connecté) : password, db, inbox, stats, upload, backups.
 */

if (!defined('ABSPATH')) {
	exit;
}

define('CCI_SESSION_DAYS', 30);

/* ---------- réponses ---------- */
function cci_api_headers($code, $cache, $extra = array()) {
	if (!defined('DONOTCACHEPAGE')) {
		define('DONOTCACHEPAGE', true);
	}
	while (ob_get_level() > 0) {
		if (!@ob_end_clean()) {
			break;
		}
	}
	status_header($code);
	header('Content-Type: application/json; charset=utf-8');
	header('X-Content-Type-Options: nosniff');
	header('X-Robots-Tag: noindex, nofollow');
	header('Cache-Control: ' . $cache);
	if ($cache === 'no-store') {
		header('Pragma: no-cache');
		header('X-LiteSpeed-Cache-Control: no-cache');
	}
	foreach ($extra as $k => $v) {
		header($k . ': ' . $v);
	}
}

function cci_api_send($code, $body, $cache = 'no-store', $raw = false) {
	cci_api_headers($code, $cache);
	$out = $raw ? (string) $body : cci_encode($body);
	if (!ini_get('zlib.output_compression')) {
		header('Content-Length: ' . strlen($out));
	}
	if (!isset($_SERVER['REQUEST_METHOD']) || $_SERVER['REQUEST_METHOD'] !== 'HEAD') {
		echo $out;
	}
	exit;
}

/* répond tout de suite puis continue (envoi de l'e-mail de notification) */
function cci_api_send_then($code, $body, $after) {
	cci_api_headers($code, 'no-store');
	$out = cci_encode($body);
	if (!ini_get('zlib.output_compression')) {
		header('Content-Length: ' . strlen($out));
	}
	echo $out;
	if (function_exists('fastcgi_finish_request')) {
		fastcgi_finish_request();
	} elseif (function_exists('litespeed_finish_request')) {
		litespeed_finish_request();
	} else {
		flush();
	}
	try {
		$after();
	} catch (Throwable $e) {
		error_log('cotentin-immo : ' . $e->getMessage());
	}
	exit;
}

/* ---------- requête ---------- */
function cci_api_body($limit) {
	$len = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
	if ($len > $limit) {
		cci_api_send(413, array('error' => 'Trop volumineux'));
	}
	$fp = fopen('php://input', 'rb');
	$raw = $fp ? stream_get_contents($fp, $limit + 1) : '';
	if ($fp) {
		fclose($fp);
	}
	if ($raw === false) {
		$raw = '';
	}
	if (strlen($raw) > $limit) {
		cci_api_send(413, array('error' => 'Trop volumineux'));
	}
	return $raw;
}

function cci_api_type() {
	foreach (array('CONTENT_TYPE', 'HTTP_CONTENT_TYPE') as $k) {
		if (!empty($_SERVER[$k])) {
			return (string) $_SERVER[$k];
		}
	}
	return '';
}

/* corps JSON ou formulaire → tableau ; JSON illisible → 400 */
function cci_api_parse($raw) {
	if (stripos(cci_api_type(), 'application/json') !== false) {
		if (trim($raw) === '') {
			return array();
		}
		$d = json_decode($raw, true);
		if (json_last_error() !== JSON_ERROR_NONE) {
			cci_api_send(400, array('error' => 'Requête invalide'));
		}
		return is_array($d) ? $d : array();
	}
	$out = array();
	parse_str($raw, $out);
	return $out;
}

function cci_str($b, $k) {
	return (isset($b[$k]) && is_scalar($b[$k])) ? (string) $b[$k] : '';
}

function cci_iso_now() {
	$t = microtime(true);
	return gmdate('Y-m-d\TH:i:s', (int) $t) . sprintf('.%03dZ', (int) (($t - floor($t)) * 1000));
}

/* ---------- connexion ---------- */
function cci_configured() {
	return (bool) get_option('cci_password');
}

function cci_check_password($pw) {
	$h = get_option('cci_password');
	return is_string($pw) && $pw !== '' && $h && password_verify($pw, $h);
}

function cci_set_password($pw) {
	update_option('cci_password', password_hash($pw, PASSWORD_DEFAULT), false);
	update_option('cci_password_changed', time(), false);
	update_option('cci_secret', bin2hex(random_bytes(32)), false); // déconnecte les autres appareils
}

function cci_cookie($value, $expires) {
	setcookie('cci_session', $value, array(
		'expires'  => $expires,
		'path'     => '/',
		'secure'   => is_ssl(),
		'httponly' => true,
		'samesite' => 'Strict',
	));
}

function cci_set_session() {
	$exp = (string) (time() + CCI_SESSION_DAYS * 86400);
	cci_cookie($exp . '.' . hash_hmac('sha256', $exp, cci_secret()), (int) $exp);
}

/* la requête vient-elle bien du site lui-même ? (protège l'accès par la session WordPress) */
function cci_same_origin() {
	$sfs = isset($_SERVER['HTTP_SEC_FETCH_SITE']) ? strtolower((string) wp_unslash($_SERVER['HTTP_SEC_FETCH_SITE'])) : '';
	if ($sfs !== '' && $sfs !== 'same-origin' && $sfs !== 'none') {
		return false;
	}
	$origin = isset($_SERVER['HTTP_ORIGIN']) ? (string) wp_unslash($_SERVER['HTTP_ORIGIN']) : '';
	if ($origin !== '' && $origin !== 'null') {
		$h = wp_parse_url($origin, PHP_URL_HOST);
		$home = wp_parse_url(home_url(), PHP_URL_HOST);
		if (!$h || strtolower($h) !== strtolower((string) $home)) {
			return false;
		}
	}
	return true;
}

function cci_wp_admin_access() {
	return get_option('cci_wp_admins', '1') === '1' && cci_same_origin() && is_user_logged_in() && current_user_can('manage_options');
}

function cci_authed() {
	$t = isset($_COOKIE['cci_session']) ? (string) wp_unslash($_COOKIE['cci_session']) : '';
	if ($t !== '' && strpos($t, '.') !== false) {
		list($exp, $sig) = explode('.', $t, 2);
		if (ctype_digit($exp) && (int) $exp > time() && hash_equals(hash_hmac('sha256', $exp, cci_secret()), $sig)) {
			return true;
		}
	}
	return cci_wp_admin_access();
}

/* ---------- annonces publiques ---------- */
function cci_public_annonces($db) {
	if (!is_array($db) || !isset($db['biens']) || !is_array($db['biens'])) {
		return array();
	}
	$extra = array('video', 'visite', 'quartier', 'cp', 'chambres', 'sdb', 'salleEau', 'wc', 'garages', 'parkings', 'cuisine', 'etat', 'environnement', 'taxeFonciere', 'disponibilite', 'consoEnergie', 'emissionsGES', 'depensesEnergie', 'refReseau', 'urlReseau', 'lat', 'lng', 'chauffage', 'annee');
	$out = array();
	foreach ($db['biens'] as $i => $b) {
		if (!is_array($b) || !isset($b['publie']) || $b['publie'] !== 'Oui') {
			continue;
		}
		$g = function ($k) use ($b) {
			return isset($b[$k]) ? $b[$k] : null;
		};
		$ph = $g('photos');
		$ph = is_array($ph) ? implode(',', $ph) : (string) cci_or($ph, '');
		$photos = array_values(array_filter(array_map('trim', preg_split('/\n+/', $ph)), 'strlen'));
		$a = array(
			'id' => $g('id'), 'ref' => cci_or($g('ref'), ''), 'titre' => cci_or($g('annonceTitre'), $g('titre'), ''), 'type' => cci_or($g('type'), ''), 'commune' => cci_or($g('commune'), ''),
			'surface' => cci_or($g('surface'), ''), 'pieces' => cci_or($g('pieces'), ''), 'chambres' => cci_or($g('chambres'), ''), 'terrain' => cci_or($g('terrain'), ''), 'dpe' => cci_or($g('dpe'), ''), 'ges' => cci_or($g('ges'), ''),
			'prix' => cci_or($g('prixVente'), $g('prix'), ''), 'honoraires' => cci_or($g('honorairesAnnonce'), ''), 'statut' => cci_or($g('statutAnnonce'), 'À vendre'), 'description' => cci_or($g('annonceDescription'), ''),
			'atouts' => cci_or($g('pointsForts'), ''), 'photos' => $photos, 'exclusivite' => cci_or($g('exclusiviteAnnonce'), ''),
			'datePublication' => cci_or($g('datePublication'), ''), 'annee' => cci_or($g('annee'), ''), 'chauffage' => cci_or($g('chauffage'), ''), 'etage' => cci_or($g('etage'), ''), 'charges' => cci_or($g('chargesCopro'), ''), 'lots' => cci_or($g('lotsCopro'), ''),
			'lat' => cci_or($g('lat'), ''), 'lng' => cci_or($g('lng'), ''),
		);
		foreach ($extra as $k) {
			if (array_key_exists($k, $b) && $b[$k] !== '') {
				$a[$k] = $b[$k];
			}
		}
		$out[] = array($a, $i);
	}
	/* plus récentes d'abord ; ordre d'origine conservé à date égale */
	usort($out, function ($x, $y) {
		$c = strcmp((string) $y[0]['datePublication'], (string) $x[0]['datePublication']);
		return $c !== 0 ? $c : $x[1] - $y[1];
	});
	return array_map(function ($x) {
		return $x[0];
	}, $out);
}

/* ---------- e-mail de notification d'une demande ---------- */
function cci_notify_lead($lead) {
	if (get_option('cci_notify', '1') !== '1') {
		return;
	}
	$to = get_option('cci_notify_email', CCI_NOTIFY_DEFAULT);
	if (!is_email($to)) {
		return;
	}
	$one = function ($v) {
		return trim(preg_replace('/[\r\n\t]+/', ' ', (string) $v));
	};
	$v = function ($k) use ($lead) {
		return isset($lead[$k]) ? (string) $lead[$k] : '';
	};
	$name = $one(trim($v('prenom') . ' ' . $v('nom')));
	$who = $name !== '' ? $name : ($v('email') !== '' ? $v('email') : $v('telephone'));
	$rdv = array('estimation' => 'Estimation', 'visite' => 'Visite', 'visio' => 'Visite en visio', 'appel' => 'Appel');
	$fr = function ($d) {
		return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m) ? $m[3] . '/' . $m[2] . '/' . $m[1] : $d;
	};
	if ($v('kind') === 'rdv') {
		$subject = 'Rendez-vous en ligne : ' . (isset($rdv[$v('rdv_type')]) ? $rdv[$v('rdv_type')] : $v('rdv_type')) . ' le ' . $fr($v('rdv_date')) . ' à ' . $v('rdv_heure');
	} elseif ($v('kind') === 'alerte') {
		$subject = 'Nouvelle alerte e-mail';
	} else {
		$subject = 'Nouvelle demande' . ($v('type') !== '' ? ' (' . $one($v('type')) . ')' : '');
	}
	$subject = '[Site] ' . $subject . ' — ' . $one($who);
	$labels = array(
		'prenom' => 'Prénom', 'nom' => 'Nom', 'email' => 'E-mail', 'telephone' => 'Téléphone', 'type' => 'Demande',
		'rdv_type' => 'Rendez-vous', 'rdv_date' => 'Date', 'rdv_heure' => 'Heure (Paris)', 'rdv_duree' => 'Durée (min)',
		'projet' => 'Projet', 'budget' => 'Budget', 'financement' => 'Financement', 'type_bien' => 'Type de bien', 'secteurs' => 'Secteurs',
		'commune_bien' => 'Commune du bien', 'adresse' => 'Adresse', 'surface' => 'Surface', 'pieces' => 'Pièces', 'etat' => 'État', 'atouts' => 'Atouts',
		'delai' => 'Délai', 'estimation_basse' => 'Estimation basse', 'estimation_haute' => 'Estimation haute', 'creneau' => 'Créneau souhaité',
		'annonce_ref' => 'Annonce (réf.)', 'message' => 'Message', 'langue' => 'Langue du site',
	);
	$lines = array();
	foreach ($labels as $k => $label) {
		$x = $v($k);
		if ($x === '') {
			continue;
		}
		if ($k === 'rdv_type' && isset($rdv[$x])) {
			$x = $rdv[$x];
		} elseif ($k === 'rdv_date') {
			$x = $fr($x);
		} elseif ($k === 'langue') {
			$x = $x === 'en' ? 'anglais (version anglaise du site)' : 'français';
		}
		$lines[] = $label . ' : ' . ($k === 'message' ? "\n" . $x : $x);
	}
	$body = "Nouvelle demande reçue depuis le site.\n\n" . implode("\n", $lines) . "\n\nElle vous attend dans le CRM : " . home_url('/crm/') . "\n";
	$headers = array('Content-Type: text/plain; charset=UTF-8');
	$mail = sanitize_email($v('email'));
	if ($mail && is_email($mail)) {
		$n = trim(preg_replace('/[^\p{L}\p{N} .\'-]+/u', '', $name));
		$headers[] = 'Reply-To: ' . ($n !== '' ? $n . ' <' . $mail . '>' : $mail);
	}
	wp_mail($to, $subject, $body, $headers);
}

/* ---------- routes ---------- */
function cci_api($raw_path) {
	$m = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';
	if ($m === 'HEAD') {
		$m = 'GET';
	}
	$p = $raw_path;
	try {
		cci_api_route($p, $m);
	} catch (Throwable $e) {
		error_log('cotentin-immo : ' . $e->getMessage());
		cci_api_send(500, array('error' => 'Erreur serveur'));
	}
}

function cci_api_route($p, $m) {
	if ($p === '/api/status' && $m === 'GET') {
		$conf = cci_configured();
		$auth = cci_authed();
		$out = array('server' => true, 'authed' => $auth, 'configured' => $conf);
		if (!$conf && !$auth) {
			$out['hint'] = 'Le mot de passe du CRM n\'est pas encore défini : dans l\'administration WordPress, menu « Site immobilier ».';
		}
		cci_api_send(200, $out);
	}

	if ($p === '/api/annonces' && $m === 'GET') {
		$db = cci_read_json('db.json', null);
		/* CRM pas encore ouvert : liste vide, le site affiche alors les annonces de annonces.json */
		cci_api_send(200, is_array($db) ? cci_public_annonces($db) : array(), 'public, max-age=60');
	}

	/* créneaux libres pour la prise de rendez-vous en ligne (calculés depuis l'agenda du CRM) */
	if ($p === '/api/slots' && $m === 'GET') {
		$type = (isset($_GET['type']) && is_string($_GET['type'])) ? (string) wp_unslash($_GET['type']) : '';
		if ($type === '') {
			$type = 'estimation';
		}
		$types = cci_rdv_types();
		if (!isset($types[$type])) {
			cci_api_send(400, array('error' => 'Type de rendez-vous inconnu'));
		}
		cci_api_send(200, cci_rdv_slots(cci_read_json('db.json', null), cci_read_json('inbox.json', array()), $type));
	}

	/* mesure d'audience anonyme : réponse vide dans tous les cas */
	if ($p === '/api/events' && $m === 'POST') {
		$len = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
		$raw = '';
		if ($len <= 4000) {
			$fp = fopen('php://input', 'rb');
			$raw = $fp ? (string) stream_get_contents($fp, 4001) : '';
			if ($fp) {
				fclose($fp);
			}
		}
		$b = strlen($raw) <= 4000 ? json_decode($raw, true) : null;
		$ev = cci_stats_clean($b, isset($_SERVER['HTTP_USER_AGENT']) ? wp_unslash($_SERVER['HTTP_USER_AGENT']) : '');
		if ($ev !== null) {
			cci_stats_record($ev);
		}
		cci_api_headers(204, 'no-store');
		exit;
	}

	if ($p === '/api/leads' && $m === 'POST') {
		$b = cci_api_parse(cci_api_body(50000));
		if (isset($b['bot-field']) && cci_truthy($b['bot-field'])) {
			cci_api_send(200, array('ok' => true));
		}
		if (!cci_truthy(isset($b['email']) ? $b['email'] : '') && !cci_truthy(isset($b['telephone']) ? $b['telephone'] : '')) {
			cci_api_send(400, array('error' => 'Coordonnées manquantes'));
		}
		$ip = cci_ip(true);
		if (count(cci_hits('lead' . $ip, 900)) >= (int) apply_filters('cci_lead_limit', 8)) {
			cci_api_send(429, array('error' => 'Trop de demandes, merci de réessayer plus tard'));
		}
		cci_hit('lead' . $ip, 900);
		$keep = array('kind', 'type', 'prenom', 'nom', 'email', 'telephone', 'budget', 'type_bien', 'secteurs', 'commune_bien', 'surface', 'message', 'annonce_ref', 'annonce_id', 'adresse', 'delai', 'pieces', 'etat', 'atouts', 'estimation_basse', 'estimation_haute', 'creneau', 'projet', 'financement', 'langue', 'demande', 'canal', 'page');
		$lead = array('id' => wp_generate_uuid4(), 'recu' => cci_iso_now(), 'source' => 'Site web');
		foreach ($keep as $k) {
			if (isset($b[$k]) && cci_truthy($b[$k])) {
				$lead[$k] = cci_clip($b[$k]);
			}
		}
		if (isset($lead['kind']) && !in_array($lead['kind'], array('rdv', 'alerte'), true)) {
			unset($lead['kind']);
		}
		if (isset($lead['langue']) && !in_array($lead['langue'], array('fr', 'en'), true)) {
			unset($lead['langue']); // langue du site d'où vient la demande
		}
		if (isset($lead['kind']) && $lead['kind'] === 'alerte' && isset($b['criteres']) && cci_truthy($b['criteres'])) {
			$c = json_decode(cci_clip($b['criteres'], 4000));
			if (json_last_error() === JSON_ERROR_NONE) {
				$lead['criteres'] = cci_encode($c);
			}
		}
		$res = cci_locked(function () use (&$lead, $b) {
			$inbox = cci_read_json('inbox.json', array());
			if (!is_array($inbox)) {
				$inbox = array();
			}
			if (isset($lead['kind']) && $lead['kind'] === 'rdv') {
				$type = cci_str($b, 'rdv_type');
				$date = cci_str($b, 'rdv_date');
				$heure = cci_str($b, 'rdv_heure');
				$types = cci_rdv_types();
				if (!isset($types[$type]) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !preg_match('/^\d{2}:\d{2}$/', $heure)) {
					return array(400, 'Rendez-vous invalide');
				}
				$db = cci_read_json('db.json', null);
				if (!cci_rdv_is_free($db, $inbox, $type, $date, $heure)) {
					return array(409, 'Ce créneau n\'est plus disponible');
				}
				$s = cci_rdv_settings($db);
				$lead['rdv_type'] = $type;
				$lead['rdv_date'] = $date;
				$lead['rdv_heure'] = $heure;
				$lead['rdv_duree'] = (string) $s['types'][$type]['duree'];
			}
			$inbox[] = $lead;
			cci_write_raw('inbox.json', cci_encode(array_values(array_slice($inbox, -2000))));
			return array(200, '');
		});
		if ($res[0] !== 200) {
			cci_api_send($res[0], array('error' => $res[1]));
		}
		cci_api_send_then(200, array('ok' => true), function () use ($lead) {
			cci_notify_lead($lead);
		});
	}

	if ($p === '/api/login' && $m === 'POST') {
		if (!cci_configured()) {
			cci_api_send(503, array('error' => 'Mot de passe du CRM non défini : dans l\'administration WordPress, menu « Site immobilier ».'));
		}
		$ip = cci_ip(false);
		if (count(cci_hits('login' . $ip, 900)) >= 8) {
			cci_api_send(429, array('error' => 'Trop de tentatives, réessayez dans 15 minutes'));
		}
		$b = cci_api_parse(cci_api_body(5000));
		if (!cci_check_password(isset($b['password']) ? $b['password'] : '')) {
			cci_hit('login' . $ip, 900);
			cci_api_send(401, array('error' => 'Mot de passe incorrect'));
		}
		cci_set_session();
		cci_api_send(200, array('ok' => true));
	}
	if ($p === '/api/logout' && $m === 'POST') {
		cci_cookie('', time() - 3600);
		cci_api_send(200, array('ok' => true));
	}

	/* --- routes protégées --- */
	if (!cci_authed()) {
		cci_api_send(401, array('error' => 'Non connecté'));
	}

	if ($p === '/api/password' && $m === 'POST') {
		$b = cci_api_parse(cci_api_body(5000));
		if (cci_configured() && !cci_check_password(isset($b['current']) ? $b['current'] : '')) {
			cci_api_send(401, array('error' => 'Mot de passe actuel incorrect'));
		}
		$next = isset($b['next']) && is_string($b['next']) ? $b['next'] : '';
		if ((function_exists('mb_strlen') ? mb_strlen($next, 'UTF-8') : strlen($next)) < 8) {
			cci_api_send(400, array('error' => '8 caractères minimum'));
		}
		cci_set_password($next);
		cci_set_session();
		cci_api_send(200, array('ok' => true));
	}
	if ($p === '/api/db' && $m === 'GET') {
		$raw = cci_read_raw('db.json');
		cci_api_send(200, $raw === null ? 'null' : $raw, 'no-store', true);
	}
	if ($p === '/api/db' && $m === 'PUT') {
		$raw = cci_api_body(30000000);
		$d = json_decode($raw);
		if (!is_object($d) || !isset($d->contacts) || !is_array($d->contacts)) {
			cci_api_send(400, array('error' => 'Format invalide'));
		}
		unset($d);
		cci_locked(function () use ($raw) {
			cci_backup();
			cci_write_raw('db.json', $raw); // enregistré tel quel : la structure du CRM est conservée à l'identique
		});
		cci_api_send(200, array('ok' => true, 'saved' => cci_iso_now()));
	}
	if ($p === '/api/inbox' && $m === 'GET') {
		$raw = cci_read_raw('inbox.json');
		cci_api_send(200, $raw === null ? '[]' : $raw, 'no-store', true);
	}
	if ($p === '/api/stats' && $m === 'GET') {
		cci_api_send(200, cci_stats_read(isset($_GET['days']) && is_string($_GET['days']) ? wp_unslash($_GET['days']) : '30'));
	}
	if (cci_starts($p, '/api/inbox/') && $m === 'DELETE') {
		$id = rawurldecode(substr($p, 11));
		cci_locked(function () use ($id) {
			$inbox = cci_read_json('inbox.json', array());
			$inbox = array_values(array_filter(is_array($inbox) ? $inbox : array(), function ($l) use ($id) {
				return !is_array($l) || !isset($l['id']) || (string) $l['id'] !== $id;
			}));
			cci_write_raw('inbox.json', cci_encode($inbox));
		});
		cci_api_send(200, array('ok' => true));
	}
	if ($p === '/api/upload' && $m === 'POST') {
		$b = json_decode(cci_api_body(15000000), true);
		$data = (is_array($b) && isset($b['data']) && is_string($b['data'])) ? $b['data'] : '';
		if (!preg_match('/^data:image\/(jpeg|png|webp);base64,(.+)$/', $data, $mt)) {
			cci_api_send(400, array('error' => 'Image JPEG, PNG ou WebP attendue'));
		}
		$bin = base64_decode($mt[2], true);
		if ($bin === false || $bin === '' || @getimagesizefromstring($bin) === false) {
			cci_api_send(400, array('error' => 'Image JPEG, PNG ou WebP attendue'));
		}
		$name = wp_generate_uuid4() . '.' . ($mt[1] === 'jpeg' ? 'jpg' : $mt[1]);
		if (file_put_contents(cci_photos_dir() . '/' . $name, $bin) === false) {
			cci_api_send(500, array('error' => 'Enregistrement de la photo impossible'));
		}
		cci_api_send(200, array('url' => cci_photos_url() . '/' . $name));
	}
	if ($p === '/api/backups' && $m === 'GET') {
		cci_api_send(200, cci_backups());
	}
	if (cci_starts($p, '/api/backups/') && $m === 'GET') {
		$name = preg_replace('/[^\w.-]/', '', rawurldecode(substr($p, 13)));
		$f = cci_backup_file($name);
		if ($name === '' || $name[0] === '.' || !is_file($f)) {
			cci_api_send(404, array('error' => 'Introuvable'));
		}
		cci_api_send(200, file_get_contents($f), 'no-store', true);
	}
	cci_api_send(404, array('error' => 'Introuvable'));
}
