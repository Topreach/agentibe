<?php
namespace Agentibe\Connect;
use PDO;
final class PlainPhp {
    public static function run(string $directory, string $operation): void {
        try {
            $connection = Config::connection($directory);
            $input = fopen('php://input', 'rb'); $body = stream_get_contents($input, 16385); fclose($input);
            $headers = ['Authorization' => $_SERVER['HTTP_AUTHORIZATION'] ?? '', 'X-Agentibe-Connection-Id' => $_SERVER['HTTP_X_AGENTIBE_CONNECTION_ID'] ?? null, 'X-Agentibe-Site-Id' => $_SERVER['HTTP_X_AGENTIBE_SITE_ID'] ?? null];
            [$status, $payload] = Kernel::dispatch($_SERVER['REQUEST_METHOD'] ?? '', $operation, $headers, $body, $connection, static function () use ($directory, $connection) {
                $source = Config::json($directory . '/source.json'); $database = Config::json($directory . '/database.json');
                $pdo = new PDO($database['dsn'], $database['username'] ?? null, $database['password'] ?? null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
                return new PdoSource($pdo, $source, $connection);
            });
        } catch (\Throwable $error) { $status = 503; $payload = ['error' => 'Supplier connection is not configured']; }
        http_response_code($status); header('Content-Type: application/json'); header('Cache-Control: no-store'); header('X-Agentibe-Plugin-Version: ' . Wire::VERSION);
        echo json_encode($payload, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
    }
}
