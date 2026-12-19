<?php
/*
 * Administration WordPress : menu « Site immobilier » (mot de passe du CRM, notifications, sauvegardes)
 * et avertissements de configuration.
 */

if (!defined('ABSPATH')) {
	exit;
}

add_action('admin_menu', 'cci_admin_menu');
add_action('admin_notices', 'cci_admin_notices');
add_action('admin_post_cci_save', 'cci_admin_save');
add_action('admin_post_cci_export', 'cci_admin_export');
add_action('admin_post_cci_test_mail', 'cci_admin_test_mail');
add_filter('plugin_action_links_' . plugin_basename(CCI_FILE), 'cci_plugin_links');

function cci_admin_menu() {
	add_menu_page('Site immobilier', 'Site immobilier', 'manage_options', 'cotentin-immo', 'cci_admin_page', 'dashicons-admin-home', 3);
}

function cci_plugin_links($links) {
	array_unshift($links, '<a href="' . esc_url(admin_url('admin.php?page=cotentin-immo')) . '">Réglages</a>');
	return $links;
}

function cci_admin_notices() {
	if (!current_user_can('manage_options')) {
		return;
	}
	$screen = function_exists('get_current_screen') ? get_current_screen() : null;
	$id = $screen ? $screen->id : '';
	if (cci_home_path() !== '/') {
		echo '<div class="notice notice-error"><p><strong>Site immobilier :</strong> le site s\'affiche à la racine du domaine. L\'adresse du site (Réglages &gt; Général &gt; Adresse web du site) doit être la racine, par exemple https://www.exemple.fr, et non un sous-dossier.</p></div>';
	}
	if (get_option('permalink_structure') === '') {
		echo '<div class="notice notice-error"><p><strong>Site immobilier :</strong> activez les permaliens pour que les pages du site s\'affichent : <a href="' . esc_url(admin_url('options-permalink.php')) . '">Réglages &gt; Permaliens</a>, puis choisissez par exemple « Titre de la publication ».</p></div>';
	}
	if (!cci_configured() && in_array($id, array('dashboard', 'plugins'), true)) {
		echo '<div class="notice notice-warning"><p><strong>Site immobilier :</strong> le site est en ligne. Définissez maintenant le mot de passe du CRM : <a href="' . esc_url(admin_url('admin.php?page=cotentin-immo')) . '">Site immobilier &gt; Réglages</a>.</p></div>';
	}
}

function cci_admin_page() {
	if (!current_user_can('manage_options')) {
		return;
	}
	$home = untrailingslashit(home_url());
	$inbox = cci_read_json('inbox.json', array());
	$waiting = is_array($inbox) ? count($inbox) : 0;
	$last = '';
	if ($waiting) {
		$l = end($inbox);
		$t = is_array($l) && isset($l['recu']) ? strtotime($l['recu']) : false;
		$last = $t ? wp_date('j F Y à H:i', $t) : '';
	}
	$changed = (int) get_option('cci_password_changed');
	$backups = cci_backups();
	$msgs = array(
		'ok'          => array('success', 'Réglages enregistrés.'),
		'pw_ok'       => array('success', 'Mot de passe du CRM enregistré. Les appareils déjà connectés devront se reconnecter.'),
		'pw_short'    => array('error', 'Mot de passe non enregistré : 8 caractères minimum.'),
		'pw_mismatch' => array('error', 'Mot de passe non enregistré : les deux saisies sont différentes.'),
		'email_bad'   => array('error', 'Adresse e-mail de notification invalide.'),
		'mail_ok'     => array('success', 'E-mail de test envoyé. Vérifiez la boîte de réception (et les indésirables).'),
		'mail_fail'   => array('error', 'L\'e-mail de test n\'a pas pu partir. Votre hébergeur bloque peut-être l\'envoi : installez une extension d\'envoi SMTP (par exemple WP Mail SMTP).'),
	);
	$code = isset($_GET['cci']) ? sanitize_key(wp_unslash($_GET['cci'])) : '';
	?>
	<div class="wrap cci-admin">
		<h1>Site et CRM d'Ismaïl Oujdi</h1>
		<?php if (isset($msgs[$code])) : ?>
			<div class="notice notice-<?php echo esc_attr($msgs[$code][0]); ?> is-dismissible"><p><?php echo esc_html($msgs[$code][1]); ?></p></div>
		<?php endif; ?>
		<style>
			.cci-admin .cci-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin:18px 0;max-width:1100px}
			.cci-admin .cci-card{background:#fff;border:1px solid #dcdcde;border-radius:8px;padding:18px 20px}
			.cci-admin .cci-card h2{margin:0 0 8px;font-size:15px}
			.cci-admin .cci-big{font-size:28px;font-weight:600;margin:6px 0}
			.cci-admin .cci-card .button{margin:4px 6px 0 0}
			.cci-admin form.cci-form{max-width:1100px}
			.cci-admin .cci-muted{color:#646970}
		</style>
		<div class="cci-grid">
			<div class="cci-card">
				<h2>Le site</h2>
				<p>Le site public (français et anglais) s'affiche à l'adresse <a href="<?php echo esc_url($home . '/'); ?>" target="_blank" rel="noopener"><?php echo esc_html($home); ?></a>.</p>
				<a class="button button-primary" href="<?php echo esc_url($home . '/'); ?>" target="_blank" rel="noopener">Voir le site</a>
				<a class="button" href="<?php echo esc_url($home . '/en/'); ?>" target="_blank" rel="noopener">Version anglaise</a>
			</div>
			<div class="cci-card">
				<h2>Le CRM</h2>
				<p>Accessible à l'adresse <a href="<?php echo esc_url($home . '/crm/'); ?>" target="_blank" rel="noopener"><?php echo esc_html($home . '/crm/'); ?></a>, sur ordinateur comme sur téléphone.</p>
				<a class="button button-primary" href="<?php echo esc_url($home . '/crm/'); ?>" target="_blank" rel="noopener">Ouvrir le CRM</a>
			</div>
			<div class="cci-card">
				<h2>Demandes du site en attente</h2>
				<div class="cci-big"><?php echo (int) $waiting; ?></div>
				<p class="cci-muted"><?php echo $waiting ? esc_html('Dernière reçue le ' . $last . '. À traiter dans le CRM, rubrique « Demandes web ».') : 'Les formulaires du site arrivent dans le CRM, rubrique « Demandes web » ; les rendez-vous pris en ligne vont directement dans l\'agenda.'; ?></p>
			</div>
		</div>

		<form class="cci-form" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
			<input type="hidden" name="action" value="cci_save">
			<?php wp_nonce_field('cci_save'); ?>
			<h2>Réglages</h2>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="cci_pw">Mot de passe du CRM</label></th>
					<td>
						<p class="cci-muted" style="margin-top:0"><?php echo cci_configured() ? esc_html('Défini' . ($changed ? ' le ' . wp_date('j F Y', $changed) : '') . '. Pour le changer, saisissez-en un nouveau.') : 'Pas encore défini : choisissez le mot de passe qu\'Ismaïl utilisera pour ouvrir le CRM.'; ?></p>
						<input type="password" id="cci_pw" name="cci_pw" class="regular-text" autocomplete="new-password" minlength="8" placeholder="Nouveau mot de passe (8 caractères minimum)"><br>
						<input type="password" name="cci_pw2" class="regular-text" autocomplete="new-password" minlength="8" placeholder="Confirmer le mot de passe" style="margin-top:6px">
						<p class="description">Il peut aussi être changé depuis le CRM (Réglages). Le changer déconnecte les appareils déjà connectés.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">Accès des administrateurs</th>
					<td><label><input type="checkbox" name="cci_wp_admins" value="1" <?php checked(get_option('cci_wp_admins', '1'), '1'); ?>> Les administrateurs connectés à WordPress ouvrent le CRM sans mot de passe</label></td>
				</tr>
				<tr>
					<th scope="row"><label for="cci_notify_email">Notification par e-mail</label></th>
					<td>
						<label><input type="checkbox" name="cci_notify" value="1" <?php checked(get_option('cci_notify', '1'), '1'); ?>> Recevoir un e-mail à chaque demande ou rendez-vous pris sur le site</label><br>
						<input type="email" id="cci_notify_email" name="cci_notify_email" class="regular-text" style="margin-top:6px" value="<?php echo esc_attr(get_option('cci_notify_email', CCI_NOTIFY_DEFAULT)); ?>">
					</td>
				</tr>
			</table>
			<?php submit_button('Enregistrer'); ?>
		</form>

		<div class="cci-grid">
			<div class="cci-card">
				<h2>Tester les e-mails</h2>
				<p class="cci-muted">Envoie un message à l'adresse de notification pour vérifier que l'hébergement envoie bien les e-mails.</p>
				<a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=cci_test_mail'), 'cci_test_mail')); ?>">Envoyer un e-mail de test</a>
			</div>
			<div class="cci-card">
				<h2>Sauvegardes</h2>
				<p class="cci-muted">Le CRM est sauvegardé chaque jour sur le serveur (<?php echo (int) count($backups); ?> sauvegarde<?php echo count($backups) > 1 ? 's' : ''; ?>, 60 jours conservés). Vous pouvez aussi en garder une copie :</p>
				<a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=cci_export&what=db'), 'cci_export')); ?>">Télécharger la base du CRM</a>
				<a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=cci_export&what=inbox'), 'cci_export')); ?>">Télécharger les demandes en attente</a>
			</div>
			<div class="cci-card">
				<h2>Emplacement des données</h2>
				<p class="cci-muted">Base du CRM (dossier protégé) : <code><?php echo esc_html(str_replace(ABSPATH, '', cci_data_dir())); ?></code></p>
				<p class="cci-muted">Photos ajoutées depuis le CRM : <code><?php echo esc_html(str_replace(ABSPATH, '', cci_photos_dir())); ?></code></p>
				<p class="cci-muted">Ces données sont conservées si l'extension est mise à jour, désactivée ou supprimée.</p>
			</div>
		</div>
		<p class="cci-muted">Extension réalisée par <a href="https://nextvaluedigital.com/" target="_blank" rel="noopener">NextValueDigital</a> · version <?php echo esc_html(CCI_VERSION); ?> (<?php echo esc_html(CCI_BUILD); ?>)</p>
	</div>
	<?php
}

function cci_admin_save() {
	if (!current_user_can('manage_options')) {
		wp_die('Accès refusé.', '', array('response' => 403));
	}
	check_admin_referer('cci_save');
	$msg = 'ok';
	$pw = isset($_POST['cci_pw']) ? (string) wp_unslash($_POST['cci_pw']) : '';
	$pw2 = isset($_POST['cci_pw2']) ? (string) wp_unslash($_POST['cci_pw2']) : '';
	if ($pw !== '') {
		if ((function_exists('mb_strlen') ? mb_strlen($pw, 'UTF-8') : strlen($pw)) < 8) {
			$msg = 'pw_short';
		} elseif (!hash_equals($pw, $pw2)) {
			$msg = 'pw_mismatch';
		} else {
			cci_set_password($pw);
			$msg = 'pw_ok';
		}
	}
	update_option('cci_wp_admins', empty($_POST['cci_wp_admins']) ? '0' : '1');
	update_option('cci_notify', empty($_POST['cci_notify']) ? '0' : '1');
	$email = isset($_POST['cci_notify_email']) ? sanitize_email(wp_unslash($_POST['cci_notify_email'])) : '';
	if ($email !== '' && is_email($email)) {
		update_option('cci_notify_email', $email);
	} elseif (isset($_POST['cci_notify_email']) && trim((string) wp_unslash($_POST['cci_notify_email'])) !== '') {
		$msg = $msg === 'ok' ? 'email_bad' : $msg;
	}
	wp_safe_redirect(admin_url('admin.php?page=cotentin-immo&cci=' . $msg));
	exit;
}

function cci_admin_test_mail() {
	if (!current_user_can('manage_options')) {
		wp_die('Accès refusé.', '', array('response' => 403));
	}
	check_admin_referer('cci_test_mail');
	$to = get_option('cci_notify_email', CCI_NOTIFY_DEFAULT);
	$ok = is_email($to) && wp_mail($to, '[Site] E-mail de test', "Ceci est un e-mail de test envoyé depuis l'administration du site " . home_url('/') . ".\n\nLes demandes et rendez-vous du site arriveront de la même façon.\n", array('Content-Type: text/plain; charset=UTF-8'));
	wp_safe_redirect(admin_url('admin.php?page=cotentin-immo&cci=' . ($ok ? 'mail_ok' : 'mail_fail')));
	exit;
}

function cci_admin_export() {
	if (!current_user_can('manage_options')) {
		wp_die('Accès refusé.', '', array('response' => 403));
	}
	check_admin_referer('cci_export');
	$what = (isset($_GET['what']) && $_GET['what'] === 'inbox') ? 'inbox' : 'db';
	$raw = cci_read_raw($what . '.json');
	if ($raw === null) {
		$raw = $what === 'db' ? 'null' : '[]';
	}
	nocache_headers();
	header('Content-Type: application/json; charset=utf-8');
	header('Content-Disposition: attachment; filename="crm-' . ($what === 'db' ? 'base' : 'demandes') . '-' . gmdate('Y-m-d') . '.json"');
	echo $raw; // phpcs:ignore WordPress.Security.EscapeOutput
	exit;
}
