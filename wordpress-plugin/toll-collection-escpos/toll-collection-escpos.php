<?php
/**
 * Plugin Name: Toll Collection ESC/POS Printer with Preview
 * Description: Collects toll data and prints receipts using ESC/POS printers with a print preview.
 * Version: 1.0.8
 * Author: Your Name
 */

// Prevent direct access
if (!defined('ABSPATH')) {
    exit;
}

// Try to include autoload if present (escpos-php) — optional
$vendor_autoload = plugin_dir_path(__FILE__) . 'vendor/autoload.php';
if (file_exists($vendor_autoload)) {
    require_once $vendor_autoload;
}

// If escpos classes exist, import them for type hints (not required)
if (class_exists('Mike42\Escpos\Printer')) {
    // noop — library available
}

// Helper: Get remote IST time (falls back to local time)
function get_remote_ist_time($format = 'mysql') {
    $remote_time = @file_get_contents('https://google.com/', false, stream_context_create(['http' => ['ignore_errors' => true]]));
    $timestamp = time();
    if ($remote_time !== false) {
        $headers = $http_response_header ?? [];
        $date_header = null;
        foreach ($headers as $header) {
            if (stripos($header, 'Date:') === 0) {
                $date_header = trim(substr($header, 6));
                break;
            }
        }
        $timestamp = $date_header ? strtotime($date_header) : $timestamp;
    }
    $dt = new DateTime("@$timestamp");
    $dt->setTimezone(new DateTimeZone('Asia/Kolkata'));
    $php_format = ($format === 'mysql') ? 'Y-m-d H:i:s' : $format;
    return $dt->format($php_format);
}

// Activation hook to create DB tables
register_activation_hook(__FILE__, 'create_toll_collection_tables');
function create_toll_collection_tables() {
    global $wpdb;
    $charset_collate = $wpdb->get_charset_collate();
    $main_table_name = $wpdb->prefix . 'toll_collection';
    $main_sql = "CREATE TABLE IF NOT EXISTS `$main_table_name` (
        id mediumint(9) NOT NULL AUTO_INCREMENT,
        vehicle_no varchar(20) NOT NULL,
        toll_amount decimal(10, 2) NOT NULL,
        payment_mode varchar(50) NOT NULL,
        booth_no varchar(20) NOT NULL,
        overload_fee decimal(10, 2) NOT NULL DEFAULT '0.00',
        created_at datetime DEFAULT CURRENT_TIMESTAMP NOT NULL,
        PRIMARY KEY  (id)
    ) $charset_collate;";

    $cash_table_name = $wpdb->prefix . 'toll_collection_cash_reports';
    $cash_sql = "CREATE TABLE IF NOT EXISTS `$cash_table_name` (
        id mediumint(9) NOT NULL AUTO_INCREMENT,
        vehicle_no varchar(20) NOT NULL,
        toll_amount decimal(10, 2) NOT NULL,
        overload_fee decimal(10, 2) NOT NULL DEFAULT '0.00',
        booth_no varchar(20) NOT NULL,
        created_at datetime DEFAULT CURRENT_TIMESTAMP NOT NULL,
        PRIMARY KEY  (id)
    ) $charset_collate;";

    $online_table_name = $wpdb->prefix . 'toll_collection_online_reports';
    $online_sql = "CREATE TABLE IF NOT EXISTS `$online_table_name` (
        id mediumint(9) NOT NULL AUTO_INCREMENT,
        vehicle_no varchar(20) NOT NULL,
        toll_amount decimal(10, 2) NOT NULL,
        overload_fee decimal(10, 2) NOT NULL DEFAULT '0.00',
        booth_no varchar(20) NOT NULL,
        created_at datetime DEFAULT CURRENT_TIMESTAMP NOT NULL,
        PRIMARY KEY  (id)
    ) $charset_collate;";

    require_once(ABSPATH . 'wp-admin/includes/upgrade.php');
    dbDelta($main_sql);
    dbDelta($cash_sql);
    dbDelta($online_sql);

    // Dynamic column checks
    $main_columns = $wpdb->get_col("DESC $main_table_name", 0);
    if (!in_array('payment_mode', $main_columns)) {
        $wpdb->query("ALTER TABLE `$main_table_name` ADD `payment_mode` VARCHAR(50) NOT NULL AFTER `toll_amount`");
    }
    if (!in_array('overload_fee', $main_columns)) {
        $wpdb->query("ALTER TABLE `$main_table_name` ADD `overload_fee` DECIMAL(10, 2) NOT NULL DEFAULT '0.00' AFTER `payment_mode`");
    }
    if (!in_array('booth_no', $main_columns)) {
        $wpdb->query("ALTER TABLE `$main_table_name` ADD `booth_no` VARCHAR(20) NOT NULL AFTER `payment_mode`");
    }

    $cash_columns = $wpdb->get_col("DESC $cash_table_name", 0);
    if (!in_array('overload_fee', $cash_columns)) {
        $wpdb->query("ALTER TABLE `$cash_table_name` ADD `overload_fee` DECIMAL(10, 2) NOT NULL DEFAULT '0.00' AFTER `toll_amount`");
    }
    if (!in_array('booth_no', $cash_columns)) {
        $wpdb->query("ALTER TABLE `$cash_table_name` ADD `booth_no` VARCHAR(20) NOT NULL AFTER `overload_fee`");
    }

    $online_columns = $wpdb->get_col("DESC $online_table_name", 0);
    if (!in_array('overload_fee', $online_columns)) {
        $wpdb->query("ALTER TABLE `$online_table_name` ADD `overload_fee` DECIMAL(10, 2) NOT NULL DEFAULT '0.00' AFTER `toll_amount`");
    }
    if (!in_array('booth_no', $online_columns)) {
        $wpdb->query("ALTER TABLE `$online_table_name` ADD `booth_no` VARCHAR(20) NOT NULL AFTER `overload_fee`");
    }
}

// Admin menu
add_action('admin_menu', 'toll_collection_menu');
function toll_collection_menu() {
    add_menu_page('Toll Collection', 'Toll Collection', 'manage_options', 'toll-collection', 'toll_collection_page');
    add_submenu_page('toll-collection', 'Reports', 'Reports', 'manage_options', 'toll-reports', 'toll_reports_page');
    add_submenu_page('toll-collection', 'Printer Settings', 'Printer Settings', 'manage_options', 'toll-printer-settings', 'toll_printer_settings_page');
}

function toll_printer_settings_page() {
    if (!current_user_can('manage_options')) {
        wp_die(__('Unauthorized', 'toll-collection'));
    }
    if (isset($_POST['save_printer_settings'])) {
        if (!isset($_POST['_toll_printer_nonce']) || !wp_verify_nonce($_POST['_toll_printer_nonce'], 'save_printer')) {
            echo '<div class="error">Security check failed.</div>';
        } else {
            $path = sanitize_text_field($_POST['printer_path'] ?? '');
            update_option('toll_escpos_printer_path', $path);
            echo '<div class="notice notice-success is-dismissible"><p>Printer settings saved.</p></div>';
        }
    }
    $current = esc_attr(get_option('toll_escpos_printer_path', '/dev/usb/lp0'));
    echo '<h2>Printer Settings</h2>';
    echo '<form method="post" action="">';
    echo wp_nonce_field('save_printer', '_toll_printer_nonce', true, false);
    echo '<label for="printer_path">ESC/POS Printer Device Path (e.g. /dev/usb/lp0):</label>';
    echo '<input type="text" name="printer_path" value="' . $current . '" style="width:400px">';
    echo '<p><input type="submit" name="save_printer_settings" value="Save Settings"></p>';
    echo '</form>';
}

function toll_collection_page() {
    // Use capabilities check
    if (!current_user_can('manage_options')) {
        wp_die(__('Unauthorized', 'toll-collection'));
    }

    // Process form
    if (isset($_POST['print_receipt'])) {
        // Verify nonce for security
        if (!isset($_POST['_toll_nonce']) || !wp_verify_nonce($_POST['_toll_nonce'], 'submit_toll')) {
            echo '<div class="error">Security check failed.</div>';
            return;
        }
        $vehicle_type = sanitize_text_field($_POST['vehicle_type'] ?? '');
        $vehicle_no = sanitize_text_field($_POST['vehicle_no'] ?? '');
        $toll_amount = floatval($_POST['toll_amount'] ?? 0);
        $actual_weight = floatval($_POST['actual_weight'] ?? 0);
        $standard_weight = floatval($_POST['standard_weight'] ?? 0);
        $overload_fee = 0.00;
        $payment_mode_selected_from_form = sanitize_text_field($_POST['payment_mode'] ?? '');
        $booth_no = sanitize_text_field($_POST['booth_no'] ?? '');
        $current_date_time = get_remote_ist_time('mysql');

        // Ticket number handling
        $last_ticket_number = get_option('last_ticket_number', 3457568);
    $ticket_number = $last_ticket_number;
        update_option('last_ticket_number', $last_ticket_number + 1);

        global $wpdb;
        $main_table_name = $wpdb->prefix . 'toll_collection';
        $inserted_main = $wpdb->insert($main_table_name, [
            'vehicle_no' => $vehicle_no,
            'toll_amount' => $toll_amount,
            'payment_mode' => $payment_mode_selected_from_form,
            'booth_no' => $booth_no,
            'overload_fee' => $overload_fee,
            'created_at' => $current_date_time
        ]);

        if ($payment_mode_selected_from_form === 'Cash') {
            $cash_table_name = $wpdb->prefix . 'toll_collection_cash_reports';
            $wpdb->insert($cash_table_name, [
                'vehicle_no' => $vehicle_no,
                'toll_amount' => $toll_amount,
                'overload_fee' => $overload_fee,
                'booth_no' => $booth_no,
                'created_at' => $current_date_time
            ]);
        } elseif ($payment_mode_selected_from_form === 'Online') {
            $online_table_name = $wpdb->prefix . 'toll_collection_online_reports';
            $wpdb->insert($online_table_name, [
                'vehicle_no' => $vehicle_no,
                'toll_amount' => $toll_amount,
                'overload_fee' => $overload_fee,
                'booth_no' => $booth_no,
                'created_at' => $current_date_time
            ]);
        }

        if ($inserted_main === false) {
            echo '<div class="error">Error inserting data: ' . esc_html($wpdb->last_error) . '</div>';
        } else {
            echo '<div class="notice notice-success is-dismissible"><p>Toll data recorded successfully!</p></div>';
        }

        $receipt_date_time = get_remote_ist_time('d-m-Y H:i:s');
        $payment_mode_for_print = '';
        if ($payment_mode_selected_from_form === 'Online') {
            $payment_mode_for_print = 'FASTag 2x';
        } elseif ($payment_mode_selected_from_form === 'Cash') {
            $payment_mode_for_print = 'CASH';
        }

        $total_fare = $toll_amount;
        $pos_operator_name = "RAKESH KUMAR CHOUDHARY";
        $pos_toll_plaza = "MANDAVA TOLL PLAZA";
        $pos_user_code = "b003";
        $pos_tran_id = "t0320250701095430633";
        $pos_journey_type = "FASTag 2x";

    // Print preview via JS
        echo '<script type="text/javascript">window.onload = function() {';
        ob_start();
        ?>
        var receiptContent = `
            <html>
            <head>
                <title>Print Preview</title>
                <style>body{font-family:Arial,sans-serif;font-size:12px;margin:0;padding:0;text-align:center}.header-text{font-size:16px;margin:5px 0;font-weight:normal}p{margin:2px 0}.flex{display:flex;justify-content:space-between;padding:1px}.container{width:90%;margin:0 auto;text-align:left}.footer{text-align:center;margin-top:10px}</style>
            </head>
            <body>
                <p class="header-text">National Highways Authority of India</p>
                <p class="header-text"><?php echo htmlspecialchars($pos_toll_plaza); ?></p>
                <div class="container">
                    <div class="flex"><span>User Code</span><span><?php echo htmlspecialchars($pos_user_code); ?></span></div>
                    <div class="flex"><span>Tran Id</span><span><?php echo htmlspecialchars($pos_tran_id); ?></span></div>
                    <div class="flex"><span>Booth</span><span><?php echo htmlspecialchars($booth_no); ?></span></div>
                    <div class="flex"><p>Vehicle Type:</p><span><?php echo htmlspecialchars($vehicle_type); ?></span></div>
                    <div class="flex"><span>Journey Type:</span><span><?php echo htmlspecialchars($pos_journey_type); ?></span></div>
                    <div class="flex"><span>Payment Mode:</span><span><?php echo htmlspecialchars($payment_mode_for_print); ?></span></div>
                    <div class="flex"><span>Toll Fare</span><span><?php echo htmlspecialchars(number_format($toll_amount, 2)); ?> (Rs)</span></div>
                    <div class="flex"><span>Total Fare</span><span><?php echo htmlspecialchars(number_format($total_fare, 2)); ?> (Rs)</span></div>
                    <div class="flex"><span>Veh. Reg No.</span><span><?php echo htmlspecialchars($vehicle_no); ?></span></div>
                    <div class="flex"><span>Tran Date Time</span><span><?php echo htmlspecialchars($receipt_date_time); ?></span></div>
                    <p>Only for Overloaded Vehicle</p>
                    <div class="flex"><span>Standard Wt. of Vehicle:</span><span><?php echo htmlspecialchars($standard_weight); ?> kg</span></div>
                    <div class="flex"><span>Actual Wt of Vehicle</span><span><?php echo htmlspecialchars($actual_weight); ?> kg</span></div>
                    <div class="footer"><p>WISH YOU SAFE & HAPPY JOURNEY</p><p>Toll Free No - 8130006440</p><p>Helpline No. - 1033</p></div>
                </div>
            </body>
            </html>
        `;
        var printWindow = window.open('', 'Print Preview', 'width=600,height=400');
        printWindow.document.write(receiptContent);
        printWindow.document.close();
        printWindow.print();
        <?php
        $js = ob_get_clean();
        echo $js . '};</script>';

        // Optional: hardware ESC/POS print if requested and library available
        if (!empty($_POST['send_hardware_print']) && class_exists('Mike42\\Escpos\\Printer')) {
            $printer_path = get_option('toll_escpos_printer_path', '/dev/usb/lp0');
            try {
                $connector = new Mike42\Escpos\PrintConnectors\FilePrintConnector($printer_path);
                $printer = new Mike42\Escpos\Printer($connector);
                $printer->text("National Highways Authority of India\n");
                $printer->text($pos_toll_plaza . "\n");
                $printer->text("User: " . $pos_user_code . "\n");
                $printer->text("Tran ID: " . $pos_tran_id . "\n");
                $printer->text("Booth: " . $booth_no . "\n");
                $printer->text("Vehicle: " . $vehicle_type . "\n");
                $printer->text("Reg No: " . $vehicle_no . "\n");
                $printer->text("Toll: Rs " . number_format($toll_amount, 2) . "\n");
                $printer->text("Total: Rs " . number_format($total_fare, 2) . "\n");
                $printer->text("Date: " . $receipt_date_time . "\n\n");
                $printer->cut();
                $printer->close();
            } catch (Exception $e) {
                echo '<div class="error">Hardware print failed: ' . esc_html($e->getMessage()) . '</div>';
            }
        } elseif (!empty($_POST['send_hardware_print'])) {
            echo '<div class="notice notice-warning is-dismissible"><p>ESC/POS library not available; cannot send to hardware printer.</p></div>';
        }
    }

    // Form HTML/CSS
    echo '<style>body{font-family:Arial,Helvetica,sans-serif;background:#f4f4f4;margin:0;padding:20px}h2{color:#333}form{background:#fff;padding:20px;border-radius:5px;box-shadow:0 2px 10px rgba(0,0,0,0.1);max-width:400px;margin:auto}label{display:block;margin-bottom:5px;font-weight:bold}input[type=text],input[type=number],select{width:100%;padding:10px;margin-bottom:15px;border:1px solid #ccc;border-radius:4px;box-sizing:border-box}input[type=submit]{background:#28a745;color:#fff;padding:10px;border:none;border-radius:4px;cursor:pointer;font-size:16px}input[type=submit]:hover{background:#218838}.vehicle-type img{width:60px;height:auto;cursor:pointer;border:2px solid transparent;transition:border-color 0.3s}.vehicle-type input[type=radio]{display:none}.vehicle-type input[type=radio]:checked + img{border:2px solid #28a745}</style>';

    echo '<h2>Toll Collection</h2>';
    echo '<form method="post" action="">';
    // Add nonce field
    echo wp_nonce_field('submit_toll', '_toll_nonce', true, false);
    echo '<label for="booth_no">Booth/Lane Number:</label>';
    echo '<select name="booth_no" required>';
    $lanes = [9, 10];
    foreach ($lanes as $lane_num) {
        $lane_val = "LANE-" . $lane_num;
        echo '<option value="' . $lane_val . '">Lane-' . $lane_num . '</option>';
    }
    echo '<option value="SWS/000SWS">SWS/000SWS</option>';
    echo '<option value="SWN/000SWN">SWN/000SWN</option>';
    echo '</select>';

    echo '<label for="vehicle_type">Vehicle Type:</label>';
    echo '<div class="vehicle-type">';
    echo '<label><input type="radio" name="vehicle_type" value="CAR/JEEP" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/Business2024091915934.jpg" alt="Car/jeep"></label>';
    echo '<label><input type="radio" name="vehicle_type" value="TRUCK/BUS" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/Business2024091910804.jpg" alt="Truck/bus"></label>';
    echo '<label><input type="radio" name="vehicle_type" value="4-6 AXEL" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/Business2024091949295.jpg" alt="4-6 AXEL"></label>';
    echo '<label><input type="radio" name="vehicle_type" value="LCV" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/Logo2025011966141.jpg" alt="LCV"></label>';
    echo '<label><input type="radio" name="vehicle_type" value="3 AXEL Truck/Bus" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/3-axel-truck.jpg" alt="3 AXEL Truck/Bus"></label>';
    echo '<label><input type="radio" name="vehicle_type" value="7 AXEL" required><img src="' . plugin_dir_url(__FILE__) . 'uploads/7-axel.jpg" alt="7 AXEL"></label>';
    echo '</div>';
    echo '<label for="vehicle_no">Vehicle Number:</label>';
    echo '<input type="text" name="vehicle_no" value="MH04EY6436" required>';
    echo '<label for="toll_amount">Toll Amount:</label>';
    echo '<input type="number" step="0.01" name="toll_amount" value="130.00" required min="0">';
    echo '<label for="payment_mode">Payment Mode:</label>';
    echo '<select name="payment_mode" required>';
    echo '<option value="Cash" selected>Cash</option>';
    echo '<option value="Online">Online</option>';
    echo '</select>';
    // Optional hardware print checkbox
    echo '<p><label><input type="checkbox" name="send_hardware_print" value="1"> Send to ESC/POS printer (if configured)</label></p>';
    echo '<label for="standard_weight">Standard Wt. of Vehicle (kg):</label>';
    echo '<input type="number" step="0.01" name="standard_weight" value="0" required min="0">';
    echo '<label for="actual_weight">Actual Wt of Vehicle (kg):</label>';
    echo '<input type="number" step="0.01" name="actual_weight" value="0" required min="0">';
    echo '<input type="submit" name="print_receipt" value="Print Receipt">';
    echo '</form>';
}

function toll_reports_page() {
    if (!current_user_can('manage_options')) {
        wp_die(__('Unauthorized', 'toll-collection'));
    }

    if (isset($_POST['generate_report'])) {
        $report_type = sanitize_text_field($_POST['report_type']);
        $date_from = sanitize_text_field($_POST['date_from']);
        $date_to = sanitize_text_field($_POST['date_to']);
        $payment_mode_filter = sanitize_text_field($_POST['payment_mode_filter']);
        $lane_filter = sanitize_text_field($_POST['lane_filter']);
        $report_data = fetch_report_data($report_type, $date_from, $date_to, $payment_mode_filter, $lane_filter);

        if ($report_data) {
            echo '<h2>Toll Collection Reports</h2>';
            echo '<table style="width:100%;border-collapse:collapse;margin-top:20px">';
            echo '<thead><tr style="background:#f2f2f2"><th style="border:1px solid #ddd;padding:8px">S.No.</th><th style="border:1px solid #ddd;padding:8px">Date & Time</th><th style="border:1px solid #ddd;padding:8px">Vehicle No</th><th style="border:1px solid #ddd;padding:8px">Booth No</th><th style="border:1px solid #ddd;padding:8px">Toll Amount</th><th style="border:1px solid #ddd;padding:8px">Payment Mode</th></tr></thead>';
            echo '<tbody>';
            $total_toll_amount = 0;
            $s_no = 1;
            foreach ($report_data as $row) {
                $current_toll_amount = floatval($row['toll_amount']);
                $display_time = date('d-m-Y H:i:s', strtotime($row['created_at']));
                echo '<tr>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . $s_no++ . '</td>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . htmlspecialchars($display_time) . '</td>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . htmlspecialchars($row['vehicle_no']) . '</td>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . htmlspecialchars($row['booth_no']) . '</td>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . htmlspecialchars(number_format($current_toll_amount, 2)) . '</td>';
                echo '<td style="border:1px solid #ddd;padding:8px">' . htmlspecialchars($row['payment_mode']) . '</td>';
                echo '</tr>';
                $total_toll_amount += $current_toll_amount;
            }
            echo '</tbody>';
            echo '<tfoot><tr style="background:#f2f2f2"><td colspan="4" style="border:1px solid #ddd;padding:8px;text-align:right"><strong>Total:</strong></td><td style="border:1px solid #ddd;padding:8px"><strong>' . htmlspecialchars(number_format($total_toll_amount, 2)) . '</strong></td><td style="border:1px solid #ddd;padding:8px"></td></tr></tfoot>';
            echo '</table>';
        } else {
            echo '<p>No data found for the selected date range, payment mode, and booth/lane.</p>';
        }
    }

    echo '<h2>Toll Collection Reports</h2>';
    echo '<form method="post" action="">';
    echo '<label for="report_type">Report Type:</label>';
    echo '<select name="report_type" required><option value="daily">Daily</option><option value="monthly">Monthly</option></select>';
    echo '<label for="date_from">From Date:</label><input type="date" name="date_from" required>';
    echo '<label for="date_to">To Date:</label><input type="date" name="date_to" required>';
    echo '<label for="payment_mode_filter">Filter by Payment Mode:</label><select name="payment_mode_filter" required><option value="All">All</option><option value="Cash">Cash</option><option value="Online">Online</option></select>';
    echo '<label for="lane_filter">Filter by Booth/Lane:</label><select name="lane_filter" required><option value="All">All Lanes</option>';
    $lanes = [9,10];
    foreach ($lanes as $lane_num) {
        $lane_val = 'LANE-' . $lane_num;
        echo '<option value="' . $lane_val . '">Lane-' . $lane_num . '</option>';
    }
    echo '<option value="SWS/000SWS">SWS/000SWS</option>';
    echo '<option value="SWN/000SWN">SWN/000SWN</option>';
    echo '</select>';
    echo '<input type="submit" name="generate_report" value="Generate Report">';
    echo '</form>';
}

function fetch_report_data($report_type, $date_from, $date_to, $payment_mode_filter, $lane_filter) {
    global $wpdb;
    $table_name = $wpdb->prefix . 'toll_collection';
    $where_clause = "DATE(created_at) BETWEEN %s AND %s";
    $params = [$date_from, $date_to];
    if ($payment_mode_filter !== 'All') {
        $where_clause .= " AND payment_mode = %s";
        $params[] = $payment_mode_filter;
    }
    if ($lane_filter !== 'All') {
        $where_clause .= " AND booth_no = %s";
        $params[] = $lane_filter;
    }
    if ($report_type == 'daily') {
        $query = $wpdb->prepare("SELECT vehicle_no, toll_amount, payment_mode, booth_no, created_at FROM `$table_name` WHERE $where_clause ORDER BY created_at ASC", ...$params);
    } else {
        $select_fields = "DATE_FORMAT(created_at, '%Y-%m') as created_at, 'N/A' as vehicle_no, SUM(toll_amount) as toll_amount, 'Mixed' as payment_mode";
        $group_by_clause = "DATE_FORMAT(created_at, '%Y-%m')";
        if ($lane_filter !== 'All') {
            $select_fields .= ", booth_no";
            $group_by_clause .= ", booth_no";
        } else {
            $select_fields .= ", 'All Lanes' as booth_no";
        }
        $query = $wpdb->prepare("SELECT $select_fields FROM `$table_name` WHERE $where_clause GROUP BY $group_by_clause ORDER BY created_at ASC", ...$params);
    }
    return $wpdb->get_results($query, ARRAY_A);
}

add_action('init', 'initialize_toll_collection');
function initialize_toll_collection() {
    if (get_option('last_ticket_number') === false) {
        add_option('last_ticket_number', 3457568);
    }
}

add_shortcode('toll_collection_form', 'render_toll_collection_form');
function render_toll_collection_form() {
    ob_start();
    toll_collection_page();
    return ob_get_clean();
}
