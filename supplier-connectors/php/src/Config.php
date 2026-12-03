<?php
namespace Agentibe\Connect;
final class Config {
    public static function json(string $path, int $max = 2000000): array {
        if (!is_file($path) || filesize($path) > $max) { throw new ConnectorError(503, 'Connector configuration is unavailable'); }
        $value = json_decode(file_get_contents($path), true, 64, JSON_THROW_ON_ERROR);
        if (!is_array($value)) { throw new ConnectorError(503, 'Invalid connector configuration'); }
        return $value;
    }
    public static function connection(string $directory, array $overrides = []): array {
        $data = self::json($directory . '/connection.json', 16000);
        foreach (['site_id', 'api_key', 'website'] as $field) { if (is_string($overrides[$field] ?? null) && $overrides[$field] !== '') { $data[$field] = $overrides[$field]; } }
        if (!preg_match('/^[-a-zA-Z0-9_]{1,80}$/D', $data['site_id'] ?? '') || !preg_match('/^[-a-zA-Z0-9_]{43,128}$/D', $data['api_key'] ?? '')) { throw new ConnectorError(503, 'Connector credentials are not configured'); }
        Wire::url($data['website'] ?? ''); return $data;
    }
}
