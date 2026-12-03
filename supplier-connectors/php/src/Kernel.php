<?php
namespace Agentibe\Connect;
final class Kernel {
    public static function dispatch(string $method, string $operation, array $headers, string $body, array $connection, callable $sourceFactory): array {
        try {
            $headers = array_change_key_case($headers, CASE_LOWER);
            $canonical = $headers['x-agentibe-connection-id'] ?? null;
            $legacy = $headers['x-agentibe-site-id'] ?? null;
            if ($canonical !== null && $legacy !== null && $canonical !== $legacy) { throw new ConnectorError(401, 'Invalid connection credentials'); }
            $identity = $canonical ?? $legacy;
            if (!is_string($headers['authorization'] ?? null) || !is_string($identity) || !hash_equals('Bearer ' . $connection['api_key'], $headers['authorization']) || !hash_equals($connection['site_id'], $identity)) { throw new ConnectorError(401, 'Invalid connection credentials'); }
            $expected = in_array($operation, ['search', 'offer-lookup'], true) ? 'POST' : 'GET';
            if (!in_array($operation, ['search', 'offer-lookup', 'policies', 'knowledge', 'health'], true)) { throw new ConnectorError(404, 'Unknown operation'); }
            if ($method !== $expected) { throw new ConnectorError(405, 'Method not allowed'); }
            if (strlen($body) > 16384) { throw new ConnectorError(413, 'Request exceeds limit'); }
            $input = $body === '' ? [] : json_decode($body, true, 16, JSON_THROW_ON_ERROR);
            if (!is_array($input)) { throw new ConnectorError(400, 'Expected a JSON object'); }
            if ($operation === 'search') {
                if (array_key_exists('contract_version', $input) && $input['contract_version'] !== '2.0-draft') { throw new ConnectorError(400, 'Unsupported search contract version'); }
                if (!is_string($input['query'] ?? null) || !trim($input['query']) || mb_strlen($input['query']) > 200 || !in_array($input['offering_type'] ?? '', ['product', 'service'], true)) { throw new ConnectorError(400, 'Provide a query and offering type'); }
                $limit = $input['page']['limit'] ?? 10;
                if (!is_int($limit) || $limit < 1 || $limit > 10 || !empty($input['page']['cursor'])) { throw new ConnectorError(400, 'Limit must be 1–10; cursors are not supported'); }
                if (!is_array($input['constraints'] ?? []) || count($input['constraints'] ?? []) > 30) { throw new ConnectorError(400, 'Invalid constraints'); }
                foreach ($input['constraints'] ?? [] as $constraint) { if (!is_array($constraint) || !is_string($constraint['name'] ?? null) || strlen($constraint['name']) > 100) { throw new ConnectorError(400, 'Invalid constraint'); } }
            }
            if ($operation === 'offer-lookup' && (!is_string($input['offer_id'] ?? null) || !$input['offer_id'] || strlen($input['offer_id']) > 150 || (isset($input['variant_id']) && (!is_string($input['variant_id']) || strlen($input['variant_id']) > 150)))) { throw new ConnectorError(400, 'Provide an offering identifier'); }
            if ($operation === 'health') { $payload = ['status' => 'ok', 'connection_id' => $connection['site_id']]; }
            else { $source = $sourceFactory(); $payload = match ($operation) { 'search' => $source->search($input), 'offer-lookup' => $source->lookup($input), 'policies' => $source->policies(), 'knowledge' => $source->knowledge() }; }
            $payload['connector'] = ['version' => Wire::VERSION, 'protocol' => '2.0-draft'];
            if (strlen(json_encode($payload, JSON_THROW_ON_ERROR)) > 1048576) { throw new ConnectorError(503, 'Supplier response exceeds limit'); }
            return [200, $payload];
        } catch (ConnectorError $error) { return [$error->status, ['error' => $error->getMessage()]]; }
        catch (\JsonException $error) { return [400, ['error' => 'Invalid JSON data']]; }
        catch (\Throwable $error) { return [503, ['error' => 'Supplier catalogue is temporarily unavailable']]; }
    }
}
