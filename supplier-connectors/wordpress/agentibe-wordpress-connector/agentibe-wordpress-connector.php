<?php
/**
 * Plugin Name: Agentibe Read-Only Connector
 * Description: No-code public WooCommerce catalogue and selected WordPress service/business-information access for Agentibe.
 * Version: 0.3.0
 * Update URI: https://connectors.agentibe.invalid/wordpress/agentibe-read-only-connector
 * Requires at least: 6.2
 * Requires PHP: 8.1
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) { exit; }
require_once __DIR__ . '/lifecycle.php';
require_once __DIR__ . '/attribution.php';

final class Agentibe_Read_Only_Connector {
    const OPTION = 'agentibe_read_only_settings';
    const PURPOSE_VERSION = 'api-use-2026-11-17-v1';

    public static function boot() {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_enqueue_scripts', [__CLASS__, 'assets']);
        add_action('rest_api_init', [__CLASS__, 'routes']);
        add_filter('rest_post_dispatch', [__CLASS__, 'no_cache'], 10, 3);
        add_filter('update_plugins_connectors.agentibe.invalid', ['Agentibe_Connector_Lifecycle', 'update_info'], 10, 4);
        add_filter('upgrader_pre_download', ['Agentibe_Connector_Lifecycle', 'verified_download'], 10, 4);
        Agentibe_Attribution::boot();
    }
    public static function assets($hook) { if ($hook === 'settings_page_agentibe-connection') { wp_enqueue_script('agentibe-connection-admin', plugins_url('admin.js', __FILE__), [], '0.2.0', true); } }
    public static function settings() { return get_option(self::OPTION, []); }
    public static function menu() { add_options_page('Agentibe connection', 'Agentibe connection', 'manage_options', 'agentibe-connection', [__CLASS__, 'admin']); }
    public static function public_page($id) { return $id && get_post_type($id) === 'page' && get_post_status($id) === 'publish' && !get_post_field('post_password', $id); }
    public static function clean($value, $limit = 4000) { $text = wp_check_invalid_utf8(trim(wp_strip_all_tags((string) $value)), true); if (function_exists('mb_strcut')) { return mb_strcut($text, 0, max(0, $limit), 'UTF-8'); } $text = substr($text, 0, max(0, $limit)); while ($text !== '' && !preg_match('//u', $text)) { $text = substr($text, 0, -1); } return $text; }

    public static function admin() {
        if (!current_user_can('manage_options')) { wp_die('Administrator access required.'); }
        nocache_headers(); $s = self::settings(); $created = ''; $message = '';
        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
            check_admin_referer('agentibe_connection_settings');
            if (isset($_POST['pair'])) {
                $result = Agentibe_Connector_Lifecycle::pair(wp_unslash($_POST['agentibe_origin'] ?? ''), trim(wp_unslash($_POST['installation_code'] ?? ''))); $s = self::settings(); $message = is_wp_error($result) ? $result->get_error_message() : 'Paired securely. Return to Agentibe to test a known product or service.';
            } elseif (isset($_POST['attr_save'])) {
                if (empty($_POST['attr_enabled'])) {
                    $s['attr_enabled'] = false; update_option(self::OPTION, $s, false);
                    $message = 'Order attribution reporting is disabled. Any queued reports are retained for review or a later re-enable.';
                } elseif (empty($_POST['attr_consent'])) {
                    $message = 'Please authorise the stated attribution purpose before enabling order reporting.';
                } else {
                    $id = trim(sanitize_text_field(wp_unslash($_POST['attr_integration_id'] ?? '')));
                    $secret = trim((string) wp_unslash($_POST['attr_secret'] ?? ''));
                    $days = absint($_POST['attr_window_days'] ?? 0);
                    if (!preg_match('/^[a-f0-9-]{36}$/', $id)) {
                        $message = 'Use the exact reporting integration identifier provisioned in Agentibe Sale confirmation.';
                    } elseif ($days < 1 || $days > 30) {
                        $message = 'Enter the accepted attribution window of 1–30 days.';
                    } elseif ($secret !== '' && strlen($secret) < 32) {
                        $message = 'The reporting signing secret is too short; use the full server-only secret shown once in Agentibe.';
                    } elseif (empty($s['agentibe_origin'])) {
                        $message = 'Pair the read-only connection first so the trusted Agentibe address is known.';
                    } else {
                        $s['attr_integration_id'] = $id; $s['attr_window_days'] = $days; $s['attr_origin'] = $s['agentibe_origin'];
                        if ($secret !== '') { $s['attr_secret'] = $secret; }
                        $s['attr_enabled'] = !empty($s['attr_secret']);
                        $s['attr_consent'] = ['version' => Agentibe_Attribution::CONSENT_VERSION, 'by' => get_current_user_id(), 'at' => gmdate('c')];
                        update_option(self::OPTION, $s, false);
                        $message = $s['attr_enabled'] ? 'Attribution saved. Only orders carrying an Agentibe referral reference are reported.' : 'Attribution saved but inactive until the signing secret is provided.';
                    }
                }
            } elseif (isset($_POST['revoke'])) {
                $confirmed = Agentibe_Connector_Lifecycle::disconnect(); $s = self::settings(); $message = $confirmed ? 'Disconnected locally and in Agentibe.' : 'Local access is disabled. If Agentibe was unreachable, also disconnect this website in its dashboard.';
            } elseif (empty($_POST['consent'])) {
                $message = 'Please authorise the stated read-only API purpose before enabling access.';
            } elseif (wp_parse_url(home_url(), PHP_URL_SCHEME) !== 'https' || !get_option('permalink_structure')) {
                $message = 'Use an HTTPS website and enable a non-Plain permalink structure in WordPress Settings → Permalinks before connecting.';
            } else {
                $pages = array_slice(array_values(array_unique(array_map('absint', (array) ($_POST['service_pages'] ?? [])))), 0, 20);
                $s['service_pages'] = array_values(array_filter($pages, [__CLASS__, 'public_page']));
                foreach (['terms', 'delivery', 'returns', 'warranty', 'faq'] as $kind) {
                    $id = absint($_POST['page_' . $kind] ?? 0); $s['page_' . $kind] = self::public_page($id) ? $id : 0;
                }
                $s['contact_email'] = sanitize_email(wp_unslash($_POST['contact_email'] ?? ''));
                $s['contact_phone'] = sanitize_text_field(wp_unslash($_POST['contact_phone'] ?? ''));
                $s['hours'] = sanitize_text_field(wp_unslash($_POST['hours'] ?? ''));
                $s['share_shop_address'] = !empty($_POST['share_shop_address']);
                $s['share_images'] = !empty($_POST['share_images']); $s['share_service_images'] = !empty($_POST['share_service_images']); $s['share_videos'] = !empty($_POST['share_videos']);
                $s['enabled'] = !empty($s['token_hash']); $s['consent'] = ['version' => self::PURPOSE_VERSION, 'by' => get_current_user_id(), 'at' => gmdate('c')];
                if (isset($_POST['rotate'])) {
                    $created = bin2hex(random_bytes(32)); $s['token_hash'] = hash('sha256', $created); $s['enabled'] = true; unset($s['connection_id'], $s['revocation_token']);
                }
                update_option(self::OPTION, $s, false); $message = 'Settings saved. Only approved public data is available through the read-only connector.';
            }
        }
        echo '<div class="wrap" style="max-width:940px"><h1>Connect your website to Agentibe</h1><p>No code editing is needed. Choose what your business shares, enable access, then pair securely with your Agentibe account.</p>';
        if ($message) { echo '<div class="notice notice-info"><p>' . esc_html($message) . '</p></div>'; }
        echo '<ol><li>Choose the public products, services and business information below, then save.</li><li>In Agentibe, open this website and choose WordPress connector. Approve its permissions and commission terms to create an installation code.</li><li>Paste that temporary code here and connect. Then test a known item in Agentibe.</li></ol>';
        echo '<h2>Secure connection</h2><p>Status: <strong>' . (!empty($s['enabled']) && !empty($s['connection_id']) ? 'Paired securely' : (!empty($s['enabled']) ? 'Legacy manual access' : 'Not connected')) . '</strong>. Plugin v' . esc_html(Agentibe_Connector_Lifecycle::VERSION) . '.</p>';
        echo '<form method="post">'; wp_nonce_field('agentibe_connection_settings');
        echo '<p><label>Agentibe HTTPS address<br><input class="regular-text" type="url" name="agentibe_origin" required value="' . esc_attr($s['agentibe_origin'] ?? '') . '" placeholder="https://your-agentibe-address"></label></p><p><label>Temporary installation code<br><input class="regular-text code" name="installation_code" required autocomplete="off" maxlength="32"></label></p>'; submit_button('Connect Agentibe', 'primary', 'pair'); echo '</form>';
        if ($created) { echo '<details open><summary>Advanced manual credential</summary><p>Shown once. Pairing is the recommended method.</p><input id="agentibe-secret" type="password" readonly value="' . esc_attr($created) . '"><button type="button" data-agentibe-copy="agentibe-secret">Copy private code</button></details>'; }
        echo '<p id="agentibe-copy-status" role="status" aria-live="polite"></p>';
        $pages = get_pages(['post_status' => 'publish', 'number' => 100, 'sort_column' => 'post_title']);
        echo '<form method="post">'; wp_nonce_field('agentibe_connection_settings');
        echo '<h2>Services you offer</h2><p>Select published pages that actually describe services customers can request. Leave this empty for a product-only store. Service prices and dates require quotation until provided through a richer service integration.</p><div style="max-height:220px;overflow:auto;border:1px solid #ddd;padding:12px">';
        foreach ($pages as $page) { if (self::public_page($page->ID)) { echo '<label style="display:block;padding:4px"><input type="checkbox" name="service_pages[]" value="' . esc_attr($page->ID) . '" ' . checked(in_array((int) $page->ID, $s['service_pages'] ?? [], true), true, false) . '> ' . esc_html($page->post_title) . '</label>'; } }
        echo '</div><h2>Public business information</h2><p>Only enter contact details you want buyers to receive. The administrator’s account email is never automatically shared.</p>';
        foreach (['contact_email' => 'Public contact email', 'contact_phone' => 'Public phone', 'hours' => 'Business hours'] as $name => $label) { echo '<p><label>' . esc_html($label) . '<br><input class="regular-text" name="' . esc_attr($name) . '" value="' . esc_attr($s[$name] ?? '') . '"></label></p>'; }
        echo '<p><label><input type="checkbox" name="share_shop_address" ' . checked(!empty($s['share_shop_address']), true, false) . '> Share the configured WooCommerce shop address with buyers.</label></p><p><label><input type="checkbox" name="share_images" ' . checked(!empty($s['share_images']), true, false) . '> I authorise Agentibe to display the public product images returned by this connector.</label></p>';
        echo '<p><label><input type="checkbox" name="share_service_images" ' . checked(!empty($s['share_service_images']), true, false) . '> I authorise sharing featured images from the service pages selected above.</label></p><p><label><input type="checkbox" name="share_videos" ' . checked(!empty($s['share_videos']), true, false) . '> I authorise public video attachments belonging to these products or selected services.</label></p>';
        foreach (['terms' => 'Buying/payment terms', 'delivery' => 'Delivery information', 'returns' => 'Returns policy', 'warranty' => 'Warranty information', 'faq' => 'FAQs'] as $kind => $label) {
            echo '<p><label>' . esc_html($label) . '<br><select name="page_' . esc_attr($kind) . '"><option value="0">Not provided</option>';
            foreach ($pages as $page) { if (self::public_page($page->ID)) { echo '<option value="' . esc_attr($page->ID) . '" ' . selected((int) ($s['page_' . $kind] ?? 0), (int) $page->ID, false) . '>' . esc_html($page->post_title) . '</option>'; } }
            echo '</select></label></p>';
        }
        echo '<h2>Read-only permission</h2><p>Agentibe uses the approved products, services and public business information for comparisons and buyer questions about your business and buying terms. This does not authorise payments, website edits, orders/customer-account access or unrelated private records.</p><p><label><input required type="checkbox" name="consent"> I am authorised to enable this read-only connection and approve sharing the selected information for those purposes.</label></p>';
        submit_button('Save public information');
        echo '</form><h2>Order attribution (optional)</h2>';
        $queue = is_array($s['attr_queue'] ?? null) ? $s['attr_queue'] : []; $queued = 0; $failed = 0;
        foreach ($queue as $pending) { if (($pending['status'] ?? '') === 'failed') { $failed++; } else { $queued++; } }
        echo '<p>Status: <strong>' . (Agentibe_Attribution::ready() ? 'Active' : 'Inactive') . '</strong>' . ($queue ? ' — ' . $queued . ' pending, ' . $failed . ' failed report(s)' : '') . '. When active, only orders carrying an Agentibe referral reference are reported to the provisioned integration for commission verification. Buyer personal details are never included and checkout stays on this website.</p>';
        echo '<form method="post">'; wp_nonce_field('agentibe_connection_settings');
        echo '<p><label>Reporting integration ID<br><input class="regular-text code" name="attr_integration_id" maxlength="36" value="' . esc_attr($s['attr_integration_id'] ?? '') . '" placeholder="Provisioned in Agentibe Sale confirmation"></label></p>';
        echo '<p><label>Reporting signing secret<br><input class="regular-text code" type="password" name="attr_secret" autocomplete="new-password" value="" placeholder="' . (!empty($s['attr_secret']) ? 'Saved — enter a value to replace' : 'Shown once when the integration is created') . '"></label></p>';
        echo '<p><label>Accepted attribution window (days)<br><input type="number" min="1" max="30" name="attr_window_days" value="' . esc_attr($s['attr_window_days'] ?? 30) . '"></label></p>';
        echo '<p><label><input type="checkbox" name="attr_enabled" ' . checked(!empty($s['attr_enabled']), true, false) . '> Enable signed order reporting for attributed sales</label></p>';
        echo '<p><label><input required type="checkbox" name="attr_consent"> I am authorised to report attributed order references, amounts and product identifiers to Agentibe for commission verification.</label></p>';
        submit_button('Save attribution settings', 'secondary', 'attr_save'); echo '</form>';
        echo '<hr><form method="post">'; wp_nonce_field('agentibe_connection_settings'); submit_button('Revoke Agentibe access', 'delete', 'revoke'); echo '</form></div>';
    }
    public static function routes() {
        foreach (['search' => 'POST', 'offer-lookup' => 'POST', 'policies' => 'GET', 'knowledge' => 'GET'] as $route => $method) {
            register_rest_route('agentibe/v2', '/' . $route, ['methods' => $method, 'callback' => [__CLASS__, str_replace('-', '_', $route)], 'permission_callback' => [__CLASS__, 'permission']]);
        }
    }
    public static function permission($request) {
        $s = self::settings(); if (empty($s['enabled']) || empty($s['token_hash']) || empty($s['consent']) || wp_parse_url(home_url(), PHP_URL_SCHEME) !== 'https') { return new WP_Error('not_enabled', 'Connector access is not enabled.', ['status' => 403]); }
        if (strlen($request->get_body()) > 16000) { return new WP_Error('too_large', 'Request exceeds the connector limit.', ['status' => 413]); }
        $auth = (string) $request->get_header('authorization'); $token = strpos($auth, 'Bearer ') === 0 ? substr($auth, 7) : '';
        if (!$token || strlen($token) > 4096 || !hash_equals($s['token_hash'], hash('sha256', $token))) { return new WP_Error('not_authorised', 'A valid dedicated connection code is required.', ['status' => 401]); }
        $id = $request->get_header('x-agentibe-connection-id'); if (!is_string($id) || !preg_match('/^[-a-zA-Z0-9_]{1,80}$/', $id)) { return new WP_Error('connection_id_required', 'Agentibe connection identity is required.', ['status' => 400]); }
        if (!empty($s['connection_id']) && !hash_equals($s['connection_id'], $id)) { return new WP_Error('wrong_website', 'Connection identity does not match this website.', ['status' => 403]); }
        $key = 'agentibe_rate_' . substr($s['token_hash'], 0, 20) . '_' . (string) floor(time() / 60); $count = (int) get_transient($key); if ($count >= 120) { return new WP_Error('rate_limited', 'Connector request limit reached. Retry shortly.', ['status' => 429]); } set_transient($key, $count + 1, 60);
        return true;
    }
    public static function no_cache($response, $server, $request) { if (strpos($request->get_route(), '/agentibe/v2/') === 0 && method_exists($response, 'header')) { $response->header('Cache-Control', 'no-store'); $response->header('X-Agentibe-Plugin-Version', Agentibe_Connector_Lifecycle::VERSION); } return $response; }
    public static function source($url) { return ['url' => $url, 'source_type' => 'live_api', 'retrieved_at' => gmdate('c'), 'observed_at' => null]; }
    public static function connection_id($request) { return $request->get_header('x-agentibe-connection-id'); }
    public static function decimal($minor, $places) { if (!is_string($minor) || !preg_match('/^\d+$/', $minor) || !is_int($places) || $places < 0 || $places > 6) { return null; } if (!$places) { return $minor; } $value = str_pad($minor, $places + 1, '0', STR_PAD_LEFT); return substr($value, 0, -$places) . '.' . substr($value, -$places); }
    public static function videos($id) {
        if (empty(self::settings()['share_videos']) || !function_exists('get_posts')) { return []; } $media = [];
        $ids = get_posts(['post_type' => 'attachment', 'post_mime_type' => 'video', 'post_parent' => $id, 'post_status' => 'inherit', 'posts_per_page' => 2, 'fields' => 'ids', 'no_found_rows' => true, 'has_password' => false]);
        foreach ($ids as $attachment) { if (!in_array(get_post_status($attachment), ['publish', 'inherit'], true) || get_post_field('post_password', $attachment)) { continue; } $url = wp_get_attachment_url($attachment); if ($url && wp_parse_url($url, PHP_URL_SCHEME) === 'https') { $media[] = ['type' => 'video', 'url' => $url, 'display_permission' => 'supplier_authorised']; } } return $media;
    }
    public static function service_images($id) {
        if (empty(self::settings()['share_service_images']) || !function_exists('get_post_thumbnail_id')) { return []; } $thumbnail = get_post_thumbnail_id($id); if (!$thumbnail || !in_array(get_post_status($thumbnail), ['publish', 'inherit'], true) || get_post_field('post_password', $thumbnail)) { return []; } $url = wp_get_attachment_image_url($thumbnail, 'large'); return $url && wp_parse_url($url, PHP_URL_SCHEME) === 'https' ? [['type' => 'image', 'url' => $url, 'display_permission' => 'supplier_authorised']] : [];
    }
    public static function product_offer($product, $request) {
        // Internal REST responses can contain stdClass values before JSON serialization.
        $product = json_decode(wp_json_encode($product), true); if (!is_array($product)) { return null; }
        $id = (int) ($product['id'] ?? 0); if (!$id || get_post_status($id) !== 'publish' || get_post_field('post_password', $id)) { return null; }
        if (!in_array($product['type'] ?? '', ['simple', 'variable'], true)) { return null; }
        $url = $product['permalink'] ?? ''; if (wp_parse_url($url, PHP_URL_SCHEME) !== 'https') { return null; }
        $variable = ($product['type'] ?? '') === 'variable' || !empty($product['has_options']); $prices = $product['prices'] ?? []; $price = $variable ? null : self::decimal($prices['price'] ?? null, $prices['currency_minor_unit'] ?? null);
        $media = []; if (!empty(self::settings()['share_images'])) { foreach (array_slice($product['images'] ?? [], 0, 4) as $image) { if (wp_parse_url($image['src'] ?? '', PHP_URL_SCHEME) === 'https') { $media[] = ['type' => 'image', 'url' => $image['src'], 'caption' => self::clean($image['alt'] ?? '', 200), 'display_permission' => 'supplier_authorised']; } } }
        $specs = []; if (!empty($product['sku'])) { $specs['sku'] = ['value' => self::clean($product['sku'], 200), 'status' => 'supplier_claim', 'source_url' => $url]; }
        foreach (array_slice($product['attributes'] ?? [], 0, 30) as $attribute) { $name = self::clean($attribute['name'] ?? '', 80); $terms = array_map(function($term) { return Agentibe_Read_Only_Connector::clean($term['name'] ?? '', 200); }, array_slice($attribute['terms'] ?? [], 0, 10)); if ($name && $terms) { $specs[$name] = ['value' => implode(', ', $terms), 'status' => 'supplier_claim', 'source_url' => $url]; } }
        return ['contract_version' => '2.0-draft', 'connection_id' => self::connection_id($request), 'offer_id' => 'product-' . $id, 'offering_type' => 'product', 'title' => self::clean($product['name'] ?? '', 300), 'description' => self::clean($product['description'] ?? $product['short_description'] ?? '', 6000), 'specifications' => $specs ?: (object) [], 'pricing' => ['model' => $price === null ? 'quote_based' : 'fixed', 'amount' => $price, 'currency' => $prices['currency_code'] ?? null, 'unit' => 'per_unit', 'additional_costs' => 'unknown'], 'source' => self::source($url), 'product' => ['product_id' => (string) $id, 'variant_id' => null], 'availability' => ['kind' => 'product', 'status' => $variable ? 'unknown' : (isset($product['is_in_stock']) ? ($product['is_in_stock'] ? 'in_stock' : 'out_of_stock') : 'unknown'), 'reservation' => 'not_reserved'], 'media' => array_merge($media, self::videos($id)), 'actions' => [['type' => 'checkout_handoff', 'url' => $url, 'requires_buyer_confirmation' => true]], 'unsupported_filters' => ['delivery_quote', 'quantity_reservation', 'wholesale_pricing'], 'missing_fields' => $variable ? ['variant_selection', 'exact_variant_price'] : []];
    }
    public static function service_offer($id, $request) {
        if (!in_array($id, self::settings()['service_pages'] ?? [], true) || !self::public_page($id)) { return null; }
        $page = get_post($id); return ['contract_version' => '2.0-draft', 'connection_id' => self::connection_id($request), 'offer_id' => 'service-' . $id, 'offering_type' => 'service', 'title' => self::clean($page->post_title, 300), 'description' => self::clean($page->post_content, 6000), 'specifications' => (object) [], 'pricing' => ['model' => 'quote_based', 'amount' => null, 'currency' => null, 'unit' => 'unknown', 'additional_costs' => 'unknown'], 'source' => self::source(get_permalink($id)), 'service' => ['service_mode' => 'unknown', 'duration_minutes' => null, 'service_area' => ['mode' => 'unknown'], 'deliverables' => null], 'availability' => ['kind' => 'service', 'status' => 'request_required', 'slots' => []], 'media' => array_merge(self::service_images($id), self::videos($id)), 'actions' => [['type' => 'quote_request_handoff', 'url' => get_permalink($id), 'requires_buyer_confirmation' => true]], 'unsupported_filters' => ['confirmed_total', 'delivery_deadline', 'service_slot_reservation'], 'missing_fields' => ['price', 'duration', 'service_mode']];
    }
    public static function search($request) {
        $body = $request->get_json_params(); if (!is_array($body)) { return new WP_Error('invalid_search', 'JSON object required.', ['status' => 400]); } $query = $body['query'] ?? null; $type = $body['offering_type'] ?? null;
        if (($body['contract_version'] ?? '') !== '2.0-draft' || !is_string($query) || !trim($query) || strlen($query) > 800 || !in_array($type, ['product', 'service'], true)) { return new WP_Error('invalid_search', 'Provide a valid bounded product/service search.', ['status' => 400]); }
        if (isset($body['page']) && !is_array($body['page']) || isset($body['constraints']) && (!is_array($body['constraints']) || count($body['constraints']) > 30)) { return new WP_Error('invalid_search', 'Invalid search page or constraints.', ['status' => 400]); }
        $requested = []; foreach ($body['constraints'] ?? [] as $constraint) { if (!is_array($constraint) || !is_string($constraint['name'] ?? null)) { return new WP_Error('invalid_search', 'Invalid search constraint.', ['status' => 400]); } $requested[] = self::clean($constraint['name'], 100); }
        $limit = min(10, max(1, (int) ($body['page']['limit'] ?? 10))); $offers = [];
        if ($type === 'product' && function_exists('WC')) {
            $inner = new WP_REST_Request('GET', '/wc/store/v1/products'); $inner->set_query_params(['search' => $query, 'per_page' => $limit, 'page' => 1, 'catalog_visibility' => 'search']); $response = rest_do_request($inner);
            if ($response->get_status() !== 200) { return new WP_Error('catalogue_unavailable', 'The public WooCommerce Store API is unavailable.', ['status' => 503]); }
            foreach (array_slice((array) $response->get_data(), 0, $limit) as $product) { $offer = self::product_offer($product, $request); if ($offer) { $offers[] = $offer; } }
        } elseif ($type === 'service' && !empty(self::settings()['service_pages'])) {
            $query_result = new WP_Query(['post_type' => 'page', 'post_status' => 'publish', 'post__in' => self::settings()['service_pages'], 's' => $query, 'posts_per_page' => $limit, 'fields' => 'ids', 'no_found_rows' => true, 'has_password' => false]);
            foreach ($query_result->posts as $id) { $offer = self::service_offer((int) $id, $request); if ($offer) { $offers[] = $offer; } }
        }
        foreach ($offers as &$offer) { $offer['unsupported_filters'] = array_values(array_unique(array_merge($offer['unsupported_filters'], $requested))); } unset($offer);
        return ['contract_version' => '2.0-draft', 'offers' => $offers, 'connector' => ['version' => Agentibe_Connector_Lifecycle::VERSION, 'protocol' => '2.0-draft'], 'coverage' => ['has_more' => count($offers) >= $limit, 'exhaustive' => false], 'unsupported_filters' => array_values(array_unique(array_merge(['unmapped_constraints', 'destination_delivery_quote', 'quantity_reservation'], $requested)))];
    }
    public static function offer_lookup($request) {
        $body = $request->get_json_params(); if (!is_array($body) || !is_string($body['offer_id'] ?? null) || strlen($body['offer_id']) > 200) { return new WP_Error('invalid_lookup', 'Offer identity required.', ['status' => 400]); } if (!empty($body['variant_id'])) { return new WP_Error('variant_unconfirmed', 'Exact variation lookup is not supported by this connector.', ['status' => 409]); } $id = $body['offer_id']; $offer = null;
        if (preg_match('/^service-(\d+)$/', $id, $matches)) { $offer = self::service_offer((int) $matches[1], $request); }
        elseif (preg_match('/^product-(\d+)$/', $id, $matches) && function_exists('WC')) { $inner = new WP_REST_Request('GET', '/wc/store/v1/products/' . (int) $matches[1]); $response = rest_do_request($inner); if ($response->get_status() === 200) { $offer = self::product_offer($response->get_data(), $request); } }
        return $offer ?: new WP_Error('offer_missing', 'Public offer not found or no longer shared.', ['status' => 404]);
    }
    public static function policies($request) {
        $policies = []; $s = self::settings(); foreach (['terms', 'delivery', 'returns', 'warranty'] as $kind) { $id = (int) ($s['page_' . $kind] ?? 0); if (self::public_page($id)) { $page = get_post($id); $policies[] = ['id' => $kind, 'text' => self::clean($page->post_content, 5000), 'source' => self::source(get_permalink($id))]; } }
        return ['connection_id' => self::connection_id($request), 'policies' => $policies];
    }
    public static function knowledge($request) {
        $s = self::settings(); $information = []; $budget = 0; $source = rest_url('agentibe/v2/knowledge');
        $add = function($id, $topic, $label, $text, $url) use (&$information, &$budget) { $text = Agentibe_Read_Only_Connector::clean($text, min(4000, 16000 - $budget)); if (!$text || $budget >= 16000 || count($information) >= 40) { return; } $budget += strlen($text); $information[] = ['id' => $id, 'topic' => $topic, 'label' => $label, 'text' => $text, 'source' => Agentibe_Read_Only_Connector::source($url), 'valid_until' => null]; };
        $add('company-name', 'company', 'Business name', get_bloginfo('name'), home_url('/'));
        foreach (['contact_email' => ['contact', 'Public contact email'], 'contact_phone' => ['contact', 'Public phone'], 'hours' => ['opening_hours', 'Business hours']] as $key => $labels) { $add($key, $labels[0], $labels[1], $s[$key] ?? '', $source); }
        if (!empty($s['share_shop_address']) && function_exists('WC')) { $address = []; foreach (['woocommerce_store_address', 'woocommerce_store_address_2', 'woocommerce_store_city', 'woocommerce_store_postcode', 'woocommerce_default_country'] as $key) { $value = get_option($key, ''); if ($value) { $address[] = $value; } } $add('shop-address', 'address', 'Shop address supplied by the owner', implode(', ', $address), $source); }
        foreach (['terms' => 'buying_conditions', 'delivery' => 'delivery', 'returns' => 'returns', 'warranty' => 'warranty', 'faq' => 'faq'] as $kind => $topic) { $id = (int) ($s['page_' . $kind] ?? 0); if (self::public_page($id)) { $page = get_post($id); $add('page-' . $kind, $topic, self::clean($page->post_title, 120), $page->post_content, get_permalink($id)); } }
        return ['contract_version' => '2.0-draft', 'connection_id' => self::connection_id($request), 'information' => $information];
    }
}
Agentibe_Read_Only_Connector::boot();

register_deactivation_hook(__FILE__, ['Agentibe_Connector_Lifecycle', 'disconnect']);
