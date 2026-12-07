<?php
/*
 * PlazaPanel Colour Palette menu entry (Sites module).
 *
 * Registered through ISPConfig's menu.d extension mechanism, the
 * same mechanism as the File Manager entry: no stock file is
 * edited, and an upstream update cannot remove it.
 *
 * The entry is added for administrators only. The navigation is
 * built at login and stored in the session, so the entry appears
 * after the next login. The settings page itself also enforces
 * administrator access on every request, so the menu guard is a
 * presentation detail, not the security boundary.
 */

if (isset($_SESSION['s']['user']['typ']) && $_SESSION['s']['user']['typ'] === 'admin') {
	$pp_palette_items = array();

	$pp_palette_items[] = array(
		'title'   => 'Colour Palette',
		'target'  => 'content',
		'link'    => 'sites/plazapanel_palette.php',
		'html_id' => 'plazapanel_palette'
	);

	$module['nav'][] = array(
		'title' => 'Panel Branding',
		'open'  => 1,
		'items' => $pp_palette_items
	);

	unset($pp_palette_items);
}

?>
