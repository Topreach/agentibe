<?php
if (!defined('ABSPATH')) { exit; }
/**
 * Optional supplier-site order attribution for attributed WooCommerce sales.
 *
 * Enabled only after the administrator explicitly configures the reporting
 * integration provisioned by an Agentibe operator: the connection uses its own
 * dedicated signing secret — never the read-only catalogue credential. Order
 * payloads contain order/product identifiers and amounts only; buyer personal
 * data is never sent. WooCommerce 'completed' status is a supplier claim, not
 * verified fulfilment evidence, so no order.fulfilled report is emitted.
 */
if (!function_exists('agentibe_issue_referral_cookie')) {
    // Pluggable indirection so conformance harnesses can observe cookie writes
    // without redeclaring the built-in setcookie() (a fatal error in PHP).
    function agentibe_issue_referral_cookie($name, $value, $options) { return setcookie($name, $value, $options); }
}
final class Agentibe_Report_Exception extends Exception { public $permanent = false; }
final class Agentibe_Attribution {
    const COOKIE = '__Host-agentibe_ref';
    const QUEUE_LIMIT = 50;
    const ATTEMPT_LIMIT = 8;
    const CONSENT_VERSION = 'attribution-2026-12-17-v1';

    public static function settings() { return Agentibe_Read_Only_Connector::settings(); }
    public static function ready() {
        $s = self::settings();
        return !empty($s['attr_enabled']) && ($s['attr_consent']['version'] ?? '') === self::CONSENT_VERSION
            && !empty($s['attr_integration_id']) && preg_match('/^[a-f0-9-]{36}$/', $s['attr_integration_id'])
            && !empty($s['attr_secret']) && strlen($s['attr_secret']) >= 32
            && !empty($s['attr_origin']) && Agentibe_Connector_Lifecycle::origin($s['attr_origin'])
            && is_int($s['attr_window_days'] ?? null) && $s['attr_window_days'] >= 1 && $s['attr_window_days'] <= 30;
    }

    public static function boot() {
        add_action('init', [__CLASS__, 'capture']);
        add_action('woocommerce_checkout_order_created', [__CLASS__, 'attach']);
        add_action('woocommerce_payment_complete', [__CLASS__, 'report_paid']);
        add_action('woocommerce_order_refunded', [__CLASS__, 'report_refunded'], 10, 2);
        add_action('agentibe_attribution_queue', [__CLASS__, 'process_queue']);
        add_action('init', [__CLASS__, 'schedule'], 20);
    }

    // Persist a verified landing reference in a host-only cookie. Consent and the
    // operator-accepted window come from the saved integration settings.
    public static function capture() {
        if (!self::ready()) { return; }
        $token = sanitize_text_field(wp_unslash($_GET['agentibe_ref'] ?? ''));
        if ($token === '') { return; }
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) { return; }
        $days = self::settings()['attr_window_days'];
        agentibe_issue_referral_cookie(self::COOKIE, $token, ['expires' => time() + $days * 86400, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
        $_COOKIE[self::COOKIE] = $token;
    }
    public static function reference() {
        $token = sanitize_text_field(wp_unslash($_COOKIE[self::COOKIE] ?? ''));
        return preg_match('/^[a-f0-9]{64}$/', $token) ? $token : null;
    }

    // Attach the surviving reference to immutable order metadata. A different
    // existing reference wins; the conflict is noted instead of silently merged.
    public static function attach($order) {
        if (!self::ready()) { return; }
        $reference = self::reference(); if (!$reference || !is_object($order)) { return; }
        $existing = $order->get_meta('agentibe_ref', true);
        if ($existing && $existing !== $reference) {
            $order->add_order_note('Agentibe: a different referral reference already exists on this order; the earlier attribution was preserved.');
            return;
        }
        if ($existing === $reference) { return; }
        $order->update_meta_data('agentibe_ref', $reference); $order->save();
        self::enqueue(['eventId' => 'captured:' . $order->get_id() . ':' . substr($reference, 0, 16), 'type' => 'referral.captured', 'reference' => $reference, 'orderId' => (string) $order->get_order_number()]);
    }

    public static function report_paid($order_id) {
        if (!self::ready() || !function_exists('wc_get_order')) { return; }
        $order = wc_get_order($order_id); if (!$order) { return; }
        $reference = $order->get_meta('agentibe_ref', true);
        if (!preg_match('/^[a-f0-9]{64}$/', (string) $reference)) { return; }
        $transaction = (string) $order->get_transaction_id();
        if ($transaction === '') { $order->add_order_note('Agentibe: order is paid but has no gateway transaction ID; the sale could not be reported for verification.'); return; }
        $lines = [];
        foreach ($order->get_items('line_item') as $item) {
            $lines[] = ['productId' => (string) $item->get_product_id(), 'variantId' => $item->get_variation_id() ? (string) $item->get_variation_id() : null, 'quantity' => (int) $item->get_quantity()];
        }
        self::enqueue([
            'eventId' => 'paid:' . $order_id . ':' . $transaction,
            'type' => 'sale.paid',
            'reference' => $reference,
            'orderId' => (string) $order->get_order_number(),
            'transactionId' => $transaction,
            'currency' => (string) $order->get_currency(),
            'totalMinor' => self::minor($order->get_total()),
            'eligibleMinor' => self::eligible($order),
            'lines' => $lines,
        ], $order);
    }

    public static function report_refunded($order_id, $refund_id) {
        if (!self::ready() || !function_exists('wc_get_order')) { return; }
        $order = wc_get_order($order_id); $refund = wc_get_order($refund_id);
        if (!$order || !$refund) { return; }
        $reference = $order->get_meta('agentibe_ref', true);
        if (!preg_match('/^[a-f0-9]{64}$/', (string) $reference)) { return; }
        $transaction = (string) ($refund->get_transaction_id() ?: ('refund-' . $refund_id));
        $lines = [];
        foreach ($refund->get_items('line_item') as $item) {
            $lines[] = ['productId' => (string) $item->get_product_id(), 'variantId' => $item->get_variation_id() ? (string) $item->get_variation_id() : null, 'quantity' => abs((int) $item->get_quantity()), 'eligibleRefundMinor' => self::minor(abs((float) $item->get_total()))];
        }
        self::enqueue([
            'eventId' => 'refunded:' . $order_id . ':' . $refund_id,
            'type' => 'sale.refunded',
            'reference' => $reference,
            'orderId' => (string) $order->get_order_number(),
            'transactionId' => $transaction,
            'eligibleRefundMinor' => self::minor(abs((float) $refund->get_amount())),
            'lineRefunds' => $lines,
        ], $order);
    }

    // Whole amounts use the store's own price-decimal convention; tax, shipping
    // and other fees stay outside the eligible subtotal.
    public static function minor($amount) {
        $places = function_exists('wc_get_price_decimals') ? wc_get_price_decimals() : 2;
        return (int) round(((float) $amount) * pow(10, $places));
    }
    public static function eligible($order) {
        $minor = 0;
        foreach ($order->get_items('line_item') as $item) { $minor += self::minor($item->get_total()); }
        return $minor;
    }

    public static function enqueue($event, $order = null) {
        $s = self::settings();
        $queue = is_array($s['attr_queue'] ?? null) ? $s['attr_queue'] : [];
        foreach ($queue as $pending) { if (($pending['event']['eventId'] ?? '') === $event['eventId']) { return; } }
        if (count($queue) >= self::QUEUE_LIMIT) {
            if ($order && method_exists($order, 'add_order_note')) { $order->add_order_note('Agentibe: reporting queue is full; this event requires manual reconciliation in the Agentibe dashboard.'); }
            return;
        }
        $queue[] = ['event' => $event, 'attempts' => 0, 'nextAt' => 0, 'status' => 'queued'];
        $s['attr_queue'] = $queue; update_option(Agentibe_Read_Only_Connector::OPTION, $s, false);
        wp_schedule_single_event(time(), 'agentibe_attribution_queue');
    }
    public static function schedule() {
        $s = self::settings(); $queue = is_array($s['attr_queue'] ?? null) ? $s['attr_queue'] : [];
        $due = false; foreach ($queue as $pending) { if (($pending['status'] ?? '') === 'queued' && (int) ($pending['nextAt'] ?? 0) <= time()) { $due = true; } }
        if ($due && !wp_next_scheduled('agentibe_attribution_queue')) { wp_schedule_single_event(time(), 'agentibe_attribution_queue'); }
    }
    public static function process_queue() {
        if (!self::ready()) { return; }
        $s = self::settings(); $queue = is_array($s['attr_queue'] ?? null) ? $s['attr_queue'] : []; $sent = 0;
        foreach ($queue as $index => $pending) {
            if ($sent >= 3 || ($pending['status'] ?? '') !== 'queued' || (int) ($pending['nextAt'] ?? 0) > time()) { continue; }
            try {
                self::send($pending['event']); unset($queue[$index]); $sent++;
            } catch (Throwable $e) {
                $pending['attempts'] = (int) $pending['attempts'] + 1;
                if ($pending['attempts'] >= self::ATTEMPT_LIMIT || ($e instanceof Agentibe_Report_Exception && $e->permanent)) { $pending['status'] = 'failed'; }
                else { $pending['nextAt'] = time() + min(3600, 300 * $pending['attempts']); }
                $queue[$index] = $pending;
            }
        }
        $s['attr_queue'] = array_values($queue); update_option(Agentibe_Read_Only_Connector::OPTION, $s, false);
    }

    // HMAC-SHA256 over "<unix-seconds>.<exact-body>" per the merchant reporting
    // contract; at most three bounded attempts, retrying only transient statuses.
    public static function send($event) {
        $s = self::settings();
        $body = wp_json_encode($event);
        if (strlen($body) > 65536) { $e = new Agentibe_Report_Exception('Merchant event exceeds 64 KB'); $e->permanent = true; throw $e; }
        $last = null;
        for ($attempt = 0; $attempt < 3; $attempt++) {
            $timestamp = (string) time();
            $signature = hash_hmac('sha256', $timestamp . '.' . $body, $s['attr_secret']);
            $reply = Agentibe_Connector_Lifecycle::http($s['attr_origin'], '/api/attribution/merchant/' . $s['attr_integration_id'], null, ['timeout' => 10, 'method' => 'POST', 'headers' => ['Content-Type' => 'application/json', 'X-Agentibe-Timestamp' => $timestamp, 'X-Agentibe-Signature' => $signature], 'body' => $body]);
            if (!is_wp_error($reply)) {
                $code = wp_remote_retrieve_response_code($reply);
                if ($code >= 200 && $code < 300) { return true; }
                if ($code !== 429 && $code < 500) { $e = new Agentibe_Report_Exception('Merchant report rejected: ' . $code); $e->permanent = true; throw $e; }
            }
            $last = new Agentibe_Report_Exception('Merchant report temporarily unavailable');
            if ($attempt < 2) { usleep(250000 * ($attempt + 1)); }
        }
        throw $last;
    }
}
