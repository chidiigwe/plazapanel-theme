# PlazaPanel Theme

An installable user-interface theme for ISPConfig 3.

## Contents

- theme/       PlazaPanel theme files
- pages/       Colour Palette administration page, its template
               and its menu.d registration
- palette/     Colour Palette storage SQL (install and rollback)
- install.sh   Fresh installation
- uninstall.sh Remove package-managed installation

## Requirements

- Compatible ISPConfig 3 installation
- Root access to the ISPConfig interface server
- Bash, tar and standard GNU/Linux utilities

## Installation

Extract the archive on the ISPConfig server.

As root, enter the plazapanel-theme directory:

    ./install.sh

The installer copies the theme to:

    /usr/local/ispconfig/interface/web/themes/plazapanel

It does not change the active ISPConfig theme.

## Colour Palette

Version 2.3.0 adds a server-wide colour palette system: five
presets (Harbour, Royal, Slate, Burgundy, Forest) and custom
palettes built from eight colour tokens, applied to every page
including the login page. The installer places the palette
administration page next to the theme; applying
`palette/install.sql` to the ISPConfig database (as a privileged
MySQL user) completes the setup. Administrators then find the
settings under Sites > Panel Branding > Colour Palette after
logging in again.

## Activation

Sign in to ISPConfig.

Navigate to Tools > User Settings > Design,
select the PlazaPanel theme and save.

Log out and back in if necessary.

## Uninstallation

First switch users to the default theme.

Then run:

    ./uninstall.sh

## Compatibility

The theme was extracted from the PlazaPanel ISPConfig
development installation.

Compatibility with other ISPConfig releases must be
tested before production deployment.

The installer does not overwrite an existing theme.

## Scope

This package includes the visual theme only.

It does not install the PlazaPanel File Manager,
Django Hosting, Python workers or systemd services.
