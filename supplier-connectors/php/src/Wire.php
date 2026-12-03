<?php
namespace Agentibe\Connect;
final class Wire {
    public const VERSION = '0.1.0';
    public static function origin(string $url): string {
        $u = parse_url($url); if (!is_array($u) || ($u['scheme'] ?? '') !== 'https' || empty($u['host']) || isset($u['user']) || isset($u['pass'])) { throw new ConnectorError(503, 'A supplier HTTPS URL is required'); }
        return 'https://' . strtolower($u['host']) . (isset($u['port']) ? ':' . $u['port'] : '');
    }
    public static function url(string $url, ?string $origin = null): string {
        if (strlen($url) > 2048 || filter_var($url, FILTER_VALIDATE_URL) === false || ($origin !== null && self::origin($url) !== $origin)) { throw new ConnectorError(503, 'Invalid supplier URL'); } self::origin($url); return $url;
    }
    public static function offer(array $row, array $connection, string $sourceType = 'live_api', ?string $observed = null): array {
        $id = (string) ($row['id'] ?? ''); $title = $row['title'] ?? null; $type = $row['type'] ?? null; $origin = self::origin($connection['website']);
        if (!$id || strlen($id) > 150 || !is_string($title) || !trim($title) || strlen($title) > 1200 || !in_array($type, ['product', 'service'], true)) { throw new ConnectorError(503, 'Invalid public offering identity'); }
        $url = self::url((string) ($row['url'] ?? ''), $origin); $currency = $row['currency'] ?? null; $amount = $row['price'] ?? null;
        if ($amount !== null && (!is_string($amount) || !preg_match('/^\d{1,12}(\.\d{1,6})?$/D', $amount))) { throw new ConnectorError(503, 'Price must be an exact decimal string'); }
        if ($amount !== null && !preg_match('/^[A-Z]{3}$/D', (string) $currency)) { throw new ConnectorError(503, 'Currency is required for a confirmed price'); }
        $model = $row['pricing_model'] ?? ($amount === null ? 'quote_based' : 'fixed');
        if (!in_array($model, ['fixed', 'starting_at', 'hourly', 'subscription', 'quote_based', 'unknown'], true) || (in_array($model, ['quote_based', 'unknown'], true) !== ($amount === null))) { throw new ConnectorError(503, 'Price model conflicts with amount'); }
        $unit = $row['price_unit'] ?? ($model === 'hourly' ? 'per_hour' : ($model === 'subscription' || $type === 'service' ? 'unknown' : 'per_unit'));
        if (!in_array($unit, ['per_unit', 'per_visit', 'per_hour', 'per_project', 'per_month', 'per_km', 'per_night', 'custom', 'unknown'], true)) { throw new ConnectorError(503, 'Invalid price unit'); }
        $specs = []; $total = 0; foreach ($row['specifications'] ?? [] as $name => $value) {
            if (count($specs) >= 60 || strlen($name) > 80 || in_array($name, ['__proto__', 'constructor', 'prototype'], true) || (!is_scalar($value) && $value !== null)) { throw new ConnectorError(503, 'Invalid public specification'); }
            $total += strlen((string) $value); if ($total > 16000) { throw new ConnectorError(503, 'Specifications exceed limit'); }
            $specs[$name] = ['value' => $value, 'unit' => null, 'status' => $value === null ? 'unknown' : 'supplier_claim', 'source_url' => $url];
        }
        if (!empty($row['sku'])) { $specs['sku'] = ['value' => substr((string) $row['sku'], 0, 200), 'status' => 'supplier_claim', 'source_url' => $url]; }
        $media = []; foreach (['image_url' => 'image', 'video_url' => 'video'] as $key => $kind) { if (!empty($row[$key])) { $media[] = ['type' => $kind, 'url' => self::url($row[$key]), 'display_permission' => !empty($row['media_approved']) ? 'supplier_authorised' : 'not_granted']; } }
        $at = $observed ?? gmdate('c');
        $out = ['contract_version' => '2.0-draft', 'connection_id' => $connection['site_id'], 'offer_id' => $id, 'offering_type' => $type, 'title' => $title, 'description' => mb_strcut((string) ($row['description'] ?? ''), 0, 8000, 'UTF-8'), 'specifications' => $specs ?: (object) [], 'pricing' => ['model' => $model, 'amount' => $amount, 'currency' => $currency, 'unit' => $unit, 'additional_costs' => 'unknown'], 'source' => ['url' => $url, 'source_type' => $sourceType, 'retrieved_at' => $at, 'observed_at' => $observed], 'media' => $media, 'actions' => [['type' => $type === 'product' ? 'checkout_handoff' : 'quote_request_handoff', 'url' => $url, 'requires_buyer_confirmation' => true]], 'unsupported_filters' => [], 'missing_fields' => ['shipping', 'tax', 'warranty']];
        if ($type === 'product') { $stock = $row['stock'] ?? null; $status = in_array($stock, [true, 1, '1', 'in_stock'], true) ? 'in_stock' : (in_array($stock, [false, 0, '0', 'out_of_stock'], true) ? 'out_of_stock' : 'unknown'); $out['product'] = ['product_id' => $id, 'variant_id' => isset($row['variant_id']) ? (string) $row['variant_id'] : null]; $out['availability'] = ['kind' => 'product', 'status' => $status, 'reservation' => 'not_reserved']; }
        else { $mode = in_array($row['service_mode'] ?? '', ['remote', 'on_site', 'at_supplier', 'hybrid'], true) ? $row['service_mode'] : 'unknown'; $out['service'] = ['service_mode' => $mode, 'duration_minutes' => null, 'duration_status' => 'unknown', 'service_area' => ['mode' => 'unknown']]; $out['availability'] = ['kind' => 'service', 'status' => 'request_required', 'slots' => []]; }
        return $out;
    }
    public static function knowledge(array $source, array $connection): array {
        $information = []; $ids = []; $total = 0; foreach ($source['information'] ?? [] as $item) {
            if (count($information) >= 40 || !preg_match('/^[-a-zA-Z0-9_]{1,80}$/D', $item['id'] ?? '') || isset($ids[$item['id']]) || !in_array($item['topic'] ?? '', ['company', 'address', 'contact', 'opening_hours', 'buying_conditions', 'delivery', 'returns', 'payment', 'warranty', 'service_terms', 'faq', 'other'], true) || !is_string($item['label'] ?? null) || !$item['label'] || mb_strlen($item['label']) > 120 || !is_string($item['text'] ?? null) || !$item['text'] || mb_strlen($item['text']) > 4000) { throw new ConnectorError(503, 'Invalid approved business information'); }
            $ids[$item['id']] = true; $total += mb_strlen($item['text']); if ($total > 16000) { throw new ConnectorError(503, 'Business information exceeds limit'); }
            $information[] = ['id' => $item['id'], 'topic' => $item['topic'], 'label' => $item['label'], 'text' => $item['text'], 'source' => ['url' => self::url($item['url'], self::origin($connection['website'])), 'source_type' => 'live_api', 'retrieved_at' => gmdate('c')]];
        }
        return ['contract_version' => '2.0-draft', 'connection_id' => $connection['site_id'], 'information' => $information];
    }
    public static function policies(array $source, array $connection): array {
        $items = []; foreach ($source['policies'] ?? [] as $item) { if (count($items) >= 30 || !is_string($item['text'] ?? null) || mb_strlen($item['text']) > 20000) { throw new ConnectorError(503, 'Invalid approved policy'); } $items[] = ['type' => $item['type'] ?? 'other', 'text' => $item['text'], 'source' => ['url' => self::url($item['url'], self::origin($connection['website'])), 'source_type' => 'live_api', 'retrieved_at' => gmdate('c')]]; }
        return ['connection_id' => $connection['site_id'], 'policies' => $items];
    }
}
