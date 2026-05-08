Toll Collection ESC/POS Printer with Preview

This is a small WordPress plugin that provides a toll collection admin form, stores records in custom tables, shows a print-preview and integrates (optionally) with the escpos-php library for thermal printing.

Installation
1. Copy the `toll-collection-escpos` folder into your WordPress `wp-content/plugins/` directory.
2. If you want hardware ESC/POS printing, install `mike42/escpos-php` via Composer and ensure `vendor/autoload.php` is present inside the plugin folder (or adjust the require path in the main PHP file).
3. Activate the plugin from the WordPress admin.

Notes
- The plugin attempts to use a remote HTTP Date header to get an IST timestamp for records. If that fails it falls back to server time.
- For production use, secure the form with nonces and capability checks and validate/escape any output further as needed.
