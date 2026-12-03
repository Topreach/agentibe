<?php
if (!defined('ABSPATH')) { exit; }
final class Agentibe_Connector_Lifecycle {
    const VERSION = '0.2.1';
    const UPDATE_ID = 'https://connectors.agentibe.invalid/wordpress/agentibe-read-only-connector';
    public static function origin($value) {
        $u = wp_parse_url(trim((string) $value));
        if (!is_array($u) || empty($u['host']) || isset($u['user']) || isset($u['pass']) || isset($u['query']) || isset($u['fragment']) || !in_array($u['path'] ?? '', ['', '/'], true)) { return false; }
        $local = defined('AGENTIBE_ALLOW_LOOPBACK_PAIRING') && AGENTIBE_ALLOW_LOOPBACK_PAIRING && function_exists('wp_get_environment_type') && wp_get_environment_type() === 'local' && in_array($u['host'], ['localhost', '127.0.0.1', '[::1]'], true);
        if (($u['scheme'] ?? '') !== 'https' && !($local && ($u['scheme'] ?? '') === 'http')) { return false; }
        $origin = $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
        return $local || wp_http_validate_url($origin) ? $origin : false;
    }
    public static function http($origin, $path, $body = null, $extra = []) {
        $args = array_merge(['timeout' => 12, 'redirection' => 0, 'limit_response_size' => 20000, 'headers' => ['Accept' => 'application/json']], $extra);
        if ($body !== null) { $args['method'] = 'POST'; $args['headers']['Content-Type'] = 'application/json'; $args['body'] = wp_json_encode($body); }
        // Unsafe loopback access is permitted only by an explicit local-test constant.
        $u = wp_parse_url($origin);
        $local = defined('AGENTIBE_ALLOW_LOOPBACK_PAIRING') && AGENTIBE_ALLOW_LOOPBACK_PAIRING && function_exists('wp_get_environment_type') && wp_get_environment_type() === 'local' && in_array($u['host'] ?? '', ['localhost', '127.0.0.1', '[::1]'], true);
        return $local ? wp_remote_request($origin . $path, $args) : wp_safe_remote_request($origin . $path, $args);
    }
    public static function pair($server, $code) {
        if (!current_user_can('manage_options')) { return new WP_Error('forbidden', 'Administrator access required.'); }
        $s = Agentibe_Read_Only_Connector::settings();
        if (($s['consent']['version'] ?? '') !== Agentibe_Read_Only_Connector::PURPOSE_VERSION || wp_parse_url(home_url(), PHP_URL_SCHEME) !== 'https' || !get_option('permalink_structure')) { return new WP_Error('permission_required', 'Save the public-data permission on an HTTPS website with pretty permalinks first.'); }
        $origin = self::origin($server);
        if (!$origin || !preg_match('/^[a-zA-Z0-9_-]{32}$/', $code)) { return new WP_Error('invalid_pairing', 'Use the trusted Agentibe HTTPS address and its temporary installation code.'); }
        $key = bin2hex(random_bytes(32));
        $reply = self::http($origin, '/api/supplier-wordpress-pair', ['code' => $code, 'apiKey' => $key, 'website' => home_url('/'), 'endpoint' => rest_url('agentibe/v2/search')]);
        if (is_wp_error($reply)) {
            self::http($origin, '/api/supplier-wordpress-pair', ['action' => 'disconnect', 'apiKey' => $key]);
            return new WP_Error('pairing_unavailable', 'Agentibe could not confirm pairing. Check its connection page before creating a new code. Existing local access was preserved.');
        }
        $data = json_decode(wp_remote_retrieve_body($reply), true);
        if (wp_remote_retrieve_response_code($reply) !== 200 || !is_array($data) || !preg_match('/^[-a-zA-Z0-9_]{1,80}$/', $data['siteId'] ?? '') || !preg_match('/^[a-zA-Z0-9_-]{43}$/', $data['revocationToken'] ?? '') || rtrim($data['website'] ?? '', '/') !== rtrim(home_url('/'), '/') || ($data['endpoint'] ?? '') !== rest_url('agentibe/v2/search')) {
            self::http($origin, '/api/supplier-wordpress-pair', ['action' => 'disconnect', 'apiKey' => $key]);
            return new WP_Error('pairing_rejected', 'Pairing was rejected or belongs to a different website. Review the exact website in Agentibe and create a new code.');
        }
        $s['token_hash'] = hash('sha256', $key); $s['connection_id'] = $data['siteId']; $s['agentibe_origin'] = $origin;
        $s['revocation_token'] = $data['revocationToken']; $s['paired_at'] = gmdate('c'); $s['enabled'] = true;
        if (!update_option(Agentibe_Read_Only_Connector::OPTION, $s, false)) { self::http($origin, '/api/supplier-wordpress-pair', ['action' => 'disconnect', 'siteId' => $data['siteId'], 'revocationToken' => $data['revocationToken']]); return new WP_Error('save_failed', 'Local pairing could not be saved; remote access was revoked where reachable.'); }
        return ['paired' => true];
    }
    public static function disconnect() {
        $s = Agentibe_Read_Only_Connector::settings(); $confirmed = false; $site_id = $s['connection_id'] ?? $s['revocation_site_id'] ?? '';
        $pending_token = $s['revocation_token'] ?? null;
        // Commit local revocation before any network request can block.
        $disabled = $s; $disabled['enabled'] = false; unset($disabled['token_hash'], $disabled['connection_id']);
        if ($site_id) { $disabled['revocation_site_id'] = $site_id; }
        $disabled['remote_revoke_pending'] = !empty($pending_token); update_option(Agentibe_Read_Only_Connector::OPTION, $disabled, false);
        if (!empty($s['agentibe_origin']) && !empty($s['revocation_token']) && $site_id) {
            $origin = self::origin($s['agentibe_origin']);
            if ($origin) { $reply = self::http($origin, '/api/supplier-wordpress-pair', ['action' => 'disconnect', 'siteId' => $site_id, 'revocationToken' => $s['revocation_token']], ['timeout' => 3]); $confirmed = !is_wp_error($reply) && wp_remote_retrieve_response_code($reply) === 200; }
        }
        // Do not overwrite a new pairing that completed during the network request.
        $latest = Agentibe_Read_Only_Connector::settings(); if (!empty($latest['enabled']) || ($latest['revocation_token'] ?? null) !== $pending_token) { return $confirmed; } $s = $latest;
        if ($confirmed) { unset($s['revocation_token'], $s['revocation_site_id']); } elseif ($site_id) { $s['revocation_site_id'] = $site_id; }
        $s['remote_revoke_pending'] = !$confirmed && !empty($s['revocation_token']);
        update_option(Agentibe_Read_Only_Connector::OPTION, $s, false); return $confirmed;
    }
    public static function release() {
        $s = Agentibe_Read_Only_Connector::settings(); $origin = self::origin($s['agentibe_origin'] ?? ''); if (!$origin) { return false; }
        $cache = get_transient('agentibe_release_' . substr(hash('sha256', $origin), 0, 16)); if (is_array($cache)) { return $cache; }
        $reply = self::http($origin, '/api/wordpress-connector-release'); if (is_wp_error($reply) || wp_remote_retrieve_response_code($reply) !== 200) { return false; }
        $data = json_decode(wp_remote_retrieve_body($reply), true);
        if (!is_array($data) || !preg_match('/^\d{1,3}\.\d{1,3}\.\d{1,3}$/', $data['version'] ?? '') || !preg_match('/^[a-f0-9]{64}$/', $data['sha256'] ?? '') || ($data['package'] ?? '') !== $origin . '/downloads/agentibe-wordpress-connector-' . $data['version'] . '.zip') { return false; }
        set_transient('agentibe_release_' . substr(hash('sha256', $origin), 0, 16), $data, 1800); return $data;
    }
    public static function update_info($update, $plugin_data, $plugin_file, $locales) {
        if ($plugin_file !== 'agentibe-wordpress-connector/agentibe-wordpress-connector.php') { return $update; }
        $data = self::release(); if (!$data || !version_compare($data['version'], self::VERSION, '>')) { return false; }
        return ['id' => self::UPDATE_ID, 'slug' => 'agentibe-wordpress-connector', 'version' => $data['version'], 'url' => (Agentibe_Read_Only_Connector::settings()['agentibe_origin'] ?? '') . '/supplier/connect-wordpress', 'package' => $data['package'], 'requires' => '6.2', 'requires_php' => '8.1', 'autoupdate' => false];
    }
    public static function verified_download($reply, $package, $upgrader, $extra) {
        $ours = 'agentibe-wordpress-connector/agentibe-wordpress-connector.php';
        // Core supplies the current plugin here, including during a bulk upgrade.
        if (($extra['plugin'] ?? '') !== $ours) { return $reply; }
        if (is_wp_error($reply) || (strpos($package, '://') === false && is_file($package))) { return $reply; }
        $data = self::release(); if (!$data || $package !== $data['package']) { return new WP_Error('untrusted_update', 'Agentibe update is not from the approved release channel.'); }
        $s = Agentibe_Read_Only_Connector::settings(); $origin = self::origin($s['agentibe_origin'] ?? ''); $tmp = wp_tempnam('agentibe-connector.zip'); if (!$tmp) { return new WP_Error('temp_failed', 'Cannot prepare the plugin update.'); }
        $response = self::http($origin, substr($package, strlen($origin)), null, ['timeout' => 20, 'stream' => true, 'filename' => $tmp, 'limit_response_size' => 2000000]);
        if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200 || !is_file($tmp) || !hash_equals($data['sha256'], hash_file('sha256', $tmp))) { wp_delete_file($tmp); return new WP_Error('update_integrity', 'Agentibe update failed its integrity check. The installed plugin was not changed.'); }
        return $tmp;
    }
}
