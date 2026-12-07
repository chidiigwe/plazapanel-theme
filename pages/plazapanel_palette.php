<?php
/*
 * PlazaPanel Colour Palette settings.
 *
 * Server-wide panel branding: an administrator picks one of the
 * shipped palettes or defines a custom one from eight colour
 * tokens. The choice is stored in the plazapanel_palette table
 * and delivered to every page (including the login page) by the
 * theme endpoint plazapanel-palette-css.php.
 *
 * Administrators only: the page refuses non-administrators on
 * both GET and POST, with the same care as the File Manager's
 * Django approval toggle. No stock ISPConfig file is edited.
 */

require_once '../../lib/config.inc.php';
require_once '../../lib/app.inc.php';

$app->auth->check_module_permissions('sites');

if (!$app->auth->is_admin()) {
	$app->error('Administrator permission required.');
}

$pp_is_ajax = (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') === 'XMLHttpRequest');

//* ISPConfig CSRF tokens are single-use: csrf_token_check()
//* deletes the token it has just accepted. Every AJAX answer from
//* this page therefore carries a freshly generated token, and the
//* page script copies it into all palette forms, so several saves
//* in a row work from a single page render.
function pp_pal_ajax_response($payload) {
	global $app;
	$pp_fresh = $app->auth->csrf_token_get('plazapanel_palette');
	$payload['csrf_id'] = $pp_fresh['csrf_id'];
	$payload['csrf_key'] = $pp_fresh['csrf_key'];
	header('Content-Type: application/json');
	echo json_encode($payload);
	exit;
}

function pp_pal_saved_response($ajax) {
	if ($ajax) {
		pp_pal_ajax_response(array('ok' => true));
	}
	//* Without AJAX the browser is left sitting on this page's
	//* fragment, which renders without the shell or any theme
	//* styles. Send it back to the shell instead: the shell loads
	//* fully themed, with the new palette already applied.
	header('Location: /index.php');
	exit;
}

//* This page is a shell fragment: the interface shell loads it by
//* AJAX into the content area. A direct (non-AJAX) request renders
//* the fragment on its own, without the shell or any theme styles,
//* so send the browser to the shell instead.
if ($_SERVER['REQUEST_METHOD'] === 'GET' && !$pp_is_ajax) {
	header('Location: /index.php');
	exit;
}

$pp_data = include __DIR__ . '/../themes/plazapanel/plazapanel-palette-presets.php';
$pp_token_keys = array_keys($pp_data['tokens']);
$pp_presets = $pp_data['presets'];

$pp_valid_hex = function ($v) {
	return is_string($v) && preg_match('/^#[0-9a-fA-F]{6}$/', $v);
};

//* Load the stored palette (table may not exist yet on a fresh
//* install; treat that as "no palette stored").
$pp_stored = null;
try {
	$pp_row = $app->db->queryOneRecord(
		"SELECT preset, tokens FROM plazapanel_palette WHERE id = 1"
	);
	if (is_array($pp_row) && isset($pp_row['preset'])) {
		if ($pp_row['preset'] === 'custom') {
			$pp_decoded = json_decode((string)$pp_row['tokens'], true);
			if (is_array($pp_decoded)) {
				$pp_ok = true;
				foreach ($pp_token_keys as $pp_key) {
					if (!isset($pp_decoded[$pp_key]) || !$pp_valid_hex($pp_decoded[$pp_key])) {
						$pp_ok = false;
						break;
					}
				}
				if ($pp_ok) {
					$pp_stored = array('preset' => 'custom', 'tokens' => $pp_decoded);
				}
			}
		} elseif (isset($pp_presets[$pp_row['preset']])) {
			$pp_stored = array(
				'preset' => $pp_row['preset'],
				'tokens' => $pp_presets[$pp_row['preset']]['tokens'],
			);
		}
	}
} catch (Exception $pp_e) {
	$pp_stored = null;
}

$pp_error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
	if (!$app->auth->is_admin()) {
		$app->error('Administrator permission required.');
	}

	$app->auth->csrf_token_check('POST');

	$pp_action = $_POST['pp_palette_action'] ?? '';

	if ($pp_action === 'preset') {
		$pp_name = $_POST['preset'] ?? '';
		if (!isset($pp_presets[$pp_name])) {
			$pp_error = 'Unknown palette.';
		} else {
			$app->db->query(
				"INSERT INTO plazapanel_palette (id, preset, tokens, updated_at)
				 VALUES (1, ?, NULL, ?)
				 ON DUPLICATE KEY UPDATE preset = VALUES(preset), tokens = NULL, updated_at = VALUES(updated_at)",
				$pp_name,
				time()
			);
			pp_pal_saved_response($pp_is_ajax);
		}
	} elseif ($pp_action === 'custom') {
		$pp_custom = array();
		$pp_bad = false;
		foreach ($pp_token_keys as $pp_key) {
			$pp_val = $_POST['tok_' . $pp_key] ?? '';
			if (!$pp_valid_hex($pp_val)) {
				$pp_bad = true;
				break;
			}
			$pp_custom[$pp_key] = strtolower($pp_val);
		}
		if ($pp_bad) {
			$pp_error = 'Every colour must be a six-digit hex value such as #0f766e.';
		} else {
			$app->db->query(
				"INSERT INTO plazapanel_palette (id, preset, tokens, updated_at)
				 VALUES (1, 'custom', ?, ?)
				 ON DUPLICATE KEY UPDATE preset = 'custom', tokens = VALUES(tokens), updated_at = VALUES(updated_at)",
				json_encode($pp_custom),
				time()
			);
			pp_pal_saved_response($pp_is_ajax);
		}
	} elseif ($pp_action === 'reset') {
		$app->db->query("DELETE FROM plazapanel_palette WHERE id = 1");
		pp_pal_saved_response($pp_is_ajax);
	} else {
		$pp_error = 'Unknown action.';
	}
	if ($pp_error !== '' && $pp_is_ajax) {
		pp_pal_ajax_response(array('ok' => false, 'error' => $pp_error));
	}
}

//* Effective state for display: stored palette, or Harbour when
//* nothing is stored.
if ($pp_stored !== null) {
	$pp_current_preset = $pp_stored['preset'];
	$pp_current_tokens = $pp_stored['tokens'];
} else {
	$pp_current_preset = 'harbour';
	$pp_current_tokens = $pp_presets['harbour']['tokens'];
}
$pp_current_label = $pp_current_preset === 'custom'
	? 'Custom'
	: $pp_presets[$pp_current_preset]['label'];

$app->uses('tpl');
$app->tpl->newTemplate('templates/plazapanel_palette.htm');
$app->tpl_defaults();

$pp_token = $app->auth->csrf_token_get('plazapanel_palette');
$app->tpl->setVar('pp_csrf_id', $pp_token['csrf_id']);
$app->tpl->setVar('pp_csrf_key', $pp_token['csrf_key']);
$app->tpl->setVar('pp_saved', (($_GET['saved'] ?? '') === '1') ? 1 : 0);
$app->tpl->setVar('pp_error', htmlspecialchars($pp_error, ENT_QUOTES, 'UTF-8'));
$app->tpl->setVar('pp_has_error', $pp_error !== '' ? 1 : 0);
$app->tpl->setVar('pp_current_preset', $pp_current_preset);
$app->tpl->setVar('pp_current_label', $pp_current_label);
$app->tpl->setVar('pp_is_stored', $pp_stored !== null ? 1 : 0);

$pp_rows = array();
foreach ($pp_presets as $pp_name => $pp_preset) {
	$pp_t = $pp_preset['tokens'];
	$pp_rows[] = array(
		'name' => $pp_name,
		'label' => $pp_preset['label'],
		't_sidebar_start' => $pp_t['sidebar_start'],
		't_sidebar_end' => $pp_t['sidebar_end'],
		't_primary' => $pp_t['primary'],
		't_primary_hover' => $pp_t['primary_hover'],
		't_accent' => $pp_t['accent'],
		't_brand' => $pp_t['brand'],
		't_bg' => $pp_t['bg'],
		't_heading' => $pp_t['heading'],
		'selected' => ($pp_current_preset === $pp_name) ? 1 : 0,
	);
}
$app->tpl->setloop('pp_presets', $pp_rows);

$pp_fields = array();
foreach ($pp_data['tokens'] as $pp_key => $pp_label) {
	$pp_fields[] = array(
		'key' => $pp_key,
		'label' => $pp_label,
		'value' => $pp_current_tokens[$pp_key],
	);
}
$app->tpl->setloop('pp_fields', $pp_fields);

// JSON for the live preview / contrast script (hex values and
// labels only, safe to embed).
$pp_json = array(
	'tokenLabels' => $pp_data['tokens'],
	'presets' => array(),
);
foreach ($pp_presets as $pp_name => $pp_preset) {
	$pp_json['presets'][$pp_name] = array(
		'label' => $pp_preset['label'],
		'tokens' => $pp_preset['tokens'],
		'derived' => $pp_preset['derived'],
	);
}
$app->tpl->setVar(
	'pp_presets_json',
	json_encode($pp_json, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)
);

$app->tpl->pparse();
