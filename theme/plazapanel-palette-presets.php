<?php
/*
 * PlazaPanel colour palette definitions.
 *
 * Single source of truth for the palette system: the five shipped
 * presets and the token names. Included by the token delivery
 * endpoint (plazapanel-palette-css.php, same directory) and by the
 * administration page (sites/plazapanel_palette.php).
 *
 * A palette is eight core tokens. Every other colour in the theme
 * (focus rings, icon tiles, card shades, pale accents) is derived
 * from these tokens and is never configured separately.
 *
 * Harbour carries its derived shades as literals so that the
 * default look is reproduced exactly; the other presets derive
 * their shades from the core tokens with colour mixing.
 */

return array(
	'tokens' => array(
		'sidebar_start' => 'Sidebar gradient start',
		'sidebar_end'   => 'Sidebar gradient end',
		'primary'       => 'Primary',
		'primary_hover' => 'Primary hover',
		'accent'        => 'Accent',
		'brand'         => 'Brand accent',
		'bg'            => 'Content background',
		'heading'       => 'Heading colour',
	),

	'presets' => array(
		'harbour' => array(
			'label' => 'Harbour',
			'tokens' => array(
				'sidebar_start' => '#07231f',
				'sidebar_end'   => '#0d3b36',
				'primary'       => '#0f766e',
				'primary_hover' => '#115e59',
				'accent'        => '#0d9488',
				'brand'         => '#d97706',
				'bg'            => '#f2f5f4',
				'heading'       => '#122e2a',
			),
			// Literal derived shades: the shipped v2.2.x look.
			'derived' => array(
				'mid'           => '#134e4a',
				'mid2'          => '#155e56',
				'sidebar_mid'   => '#162e2a',
				'deep'          => '#082420',
				'card'          => '#11463e',
				'accent_hover'  => '#14b8a6',
				'accent_bright' => '#2dd4bf',
				'accent_soft'   => '#5eead4',
				'accent_pale'   => '#99f6e4',
				'tile'          => '#ccfbf1',
				'tint_bg'       => '#f0fdfa',
				'brand_bright'  => '#f59e0b',
			),
		),
		'royal' => array(
			'label' => 'Royal',
			'tokens' => array(
				'sidebar_start' => '#0a1428',
				'sidebar_end'   => '#16295c',
				'primary'       => '#1d4ed8',
				'primary_hover' => '#1e40af',
				'accent'        => '#2f6fd0',
				'brand'         => '#f59e0b',
				'bg'            => '#f1f5f9',
				'heading'       => '#101f3c',
			),
			'derived' => null,
		),
		'slate' => array(
			'label' => 'Slate',
			'tokens' => array(
				'sidebar_start' => '#101214',
				'sidebar_end'   => '#26292e',
				'primary'       => '#46586e',
				'primary_hover' => '#37485c',
				'accent'        => '#54708c',
				'brand'         => '#c2a164',
				'bg'            => '#f4f4f5',
				'heading'       => '#16181b',
			),
			'derived' => null,
		),
		'burgundy' => array(
			'label' => 'Burgundy',
			'tokens' => array(
				'sidebar_start' => '#24060e',
				'sidebar_end'   => '#4a0e1e',
				'primary'       => '#8e1f38',
				'primary_hover' => '#721830',
				'accent'        => '#b03055',
				'brand'         => '#d9a441',
				'bg'            => '#f7f2f2',
				'heading'       => '#2b0d15',
			),
			'derived' => null,
		),
		'forest' => array(
			'label' => 'Forest',
			'tokens' => array(
				'sidebar_start' => '#0a2110',
				'sidebar_end'   => '#173d1f',
				'primary'       => '#2e7d32',
				'primary_hover' => '#256a29',
				'accent'        => '#2e8233',
				'brand'         => '#e0a526',
				'bg'            => '#f2f6f0',
				'heading'       => '#12290f',
			),
			'derived' => null,
		),
	),
);
