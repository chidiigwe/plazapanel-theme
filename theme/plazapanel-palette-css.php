<?php
/*
 * PlazaPanel palette token delivery.
 *
 * Emits the saved palette as CSS custom properties on :root.
 * Linked from the theme's main and login templates after the
 * static defaults (plazapanel-palette.css), so the variables here
 * win whenever a palette is stored. With nothing stored, only a
 * comment is emitted and the Harbour defaults apply unchanged.
 *
 * Read-only and performs no session checks of its own: the login
 * page uses it before any user is authenticated. No stock
 * ISPConfig file is edited; the database credentials come from
 * the interface configuration.
 *
 * Header note: the response headers are sent only after the
 * interface configuration has been loaded. That configuration
 * starts the standard ISPConfig session handling, which emits
 * its own Content-Type and cache headers; headers set after the
 * load replace them, headers set before it do not.
 */

$pp_data = include __DIR__ . '/plazapanel-palette-presets.php';
$pp_presets = $pp_data['presets'];

$pp_preset = null;
$pp_tokens = null;
$pp_updated = 0;

try {
	require_once __DIR__ . '/../../../lib/config.inc.php';

	$pp_db = @new mysqli(
		$conf['db_host'],
		$conf['db_user'],
		$conf['db_password'],
		$conf['db_database'],
		isset($conf['db_port']) ? (int)$conf['db_port'] : 3306
	);

	if (!$pp_db->connect_errno) {
		$pp_res = $pp_db->query(
			"SELECT preset, tokens, updated_at FROM plazapanel_palette WHERE id = 1"
		);
		if ($pp_res && ($pp_row = $pp_res->fetch_assoc())) {
			$pp_name = (string)$pp_row['preset'];
			$pp_updated = (int)$pp_row['updated_at'];
			if ($pp_name === 'custom') {
				$pp_decoded = json_decode((string)$pp_row['tokens'], true);
				if (is_array($pp_decoded)) {
					$pp_tokens = array();
					foreach (array_keys($pp_data['tokens']) as $pp_key) {
						$pp_val = isset($pp_decoded[$pp_key]) ? (string)$pp_decoded[$pp_key] : '';
						if (!preg_match('/^#[0-9a-fA-F]{6}$/', $pp_val)) {
							$pp_tokens = null;
							break;
						}
						$pp_tokens[$pp_key] = strtolower($pp_val);
					}
					if ($pp_tokens !== null) $pp_preset = 'custom';
				}
			} elseif (isset($pp_presets[$pp_name])) {
				$pp_preset = $pp_name;
				$pp_tokens = $pp_presets[$pp_name]['tokens'];
			}
		}
		$pp_db->close();
	}
} catch (Throwable $pp_e) {
	$pp_preset = null;
	$pp_tokens = null;
}

header('Content-Type: text/css; charset=utf-8');
header('Cache-Control: private, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

if ($pp_tokens === null) {
	echo "/* PlazaPanel palette: no palette stored, Harbour defaults apply. */\n";
	exit;
}

$pp_etag = '"' . md5($pp_preset . '|' . $pp_updated . '|' . json_encode($pp_tokens)) . '"';
header('ETag: ' . $pp_etag);
if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim($_SERVER['HTTP_IF_NONE_MATCH']) === $pp_etag) {
	http_response_code(304);
	exit;
}

function pp_rgb($hex) {
	return array(
		hexdec(substr($hex, 1, 2)),
		hexdec(substr($hex, 3, 2)),
		hexdec(substr($hex, 5, 2))
	);
}

function pp_mix_white($hex, $pct_colour) {
	$rgb = pp_rgb($hex);
	$out = array();
	foreach ($rgb as $c) {
		$out[] = (int)round($c * $pct_colour / 100 + 255 * (100 - $pct_colour) / 100);
	}
	return $out;
}

function pp_var_name($key) {
	return '--ppal-' . str_replace('_', '-', $key);
}

echo "/* PlazaPanel palette: " . $pp_preset . " */\n";
echo ":root {\n";
foreach ($pp_tokens as $pp_key => $pp_val) {
	echo '    ' . pp_var_name($pp_key) . ': ' . $pp_val . ";\n";
	if (in_array($pp_key, array('sidebar_start', 'accent', 'brand'), true)) {
		$pp_c = pp_rgb($pp_val);
		echo '    ' . pp_var_name($pp_key) . '-rgb: ' . $pp_c[0] . ' ' . $pp_c[1] . ' ' . $pp_c[2] . ";\n";
	}
}

$pp_derived_literals = ($pp_preset !== 'custom' && !empty($pp_presets[$pp_preset]['derived']))
	? $pp_presets[$pp_preset]['derived']
	: null;

if ($pp_derived_literals !== null) {
	foreach ($pp_derived_literals as $pp_key => $pp_val) {
		echo '    ' . pp_var_name($pp_key) . ': ' . $pp_val . ";\n";
	}
	$pp_pale = pp_rgb($pp_derived_literals['accent_pale']);
	$pp_tile = pp_rgb($pp_derived_literals['tile']);
	echo '    --ppal-accent-pale-rgb: ' . $pp_pale[0] . ' ' . $pp_pale[1] . ' ' . $pp_pale[2] . ";\n";
	echo '    --ppal-tile-rgb: ' . $pp_tile[0] . ' ' . $pp_tile[1] . ' ' . $pp_tile[2] . ";\n";
} else {
	// Derived shades are computed from the core tokens, never
	// configured separately.
	echo "    --ppal-mid: color-mix(in srgb, var(--ppal-sidebar-end) 58%, var(--ppal-primary) 42%);\n";
	echo "    --ppal-mid2: color-mix(in srgb, var(--ppal-primary) 72%, var(--ppal-sidebar-end) 28%);\n";
	echo "    --ppal-sidebar-mid: color-mix(in srgb, var(--ppal-sidebar-start) 55%, var(--ppal-sidebar-end) 45%);\n";
	echo "    --ppal-deep: color-mix(in srgb, var(--ppal-sidebar-start) 86%, black 14%);\n";
	echo "    --ppal-card: color-mix(in srgb, var(--ppal-sidebar-end) 76%, var(--ppal-accent) 24%);\n";
	echo "    --ppal-accent-hover: color-mix(in srgb, var(--ppal-accent) 80%, white 20%);\n";
	echo "    --ppal-accent-bright: color-mix(in srgb, var(--ppal-accent) 62%, white 38%);\n";
	echo "    --ppal-accent-soft: color-mix(in srgb, var(--ppal-accent) 60%, white 40%);\n";
	echo "    --ppal-accent-pale: color-mix(in srgb, var(--ppal-accent) 42%, white 58%);\n";
	echo "    --ppal-tile: color-mix(in srgb, var(--ppal-accent) 20%, white 80%);\n";
	echo "    --ppal-tint-bg: color-mix(in srgb, var(--ppal-accent) 6%, var(--ppal-bg) 94%);\n";
	echo "    --ppal-brand-bright: color-mix(in srgb, var(--ppal-brand) 80%, white 20%);\n";
	$pp_pale = pp_mix_white($pp_tokens['accent'], 42);
	$pp_tile = pp_mix_white($pp_tokens['accent'], 20);
	echo '    --ppal-accent-pale-rgb: ' . $pp_pale[0] . ' ' . $pp_pale[1] . ' ' . $pp_pale[2] . ";\n";
	echo '    --ppal-tile-rgb: ' . $pp_tile[0] . ' ' . $pp_tile[1] . ' ' . $pp_tile[2] . ";\n";
}
echo "}\n";
