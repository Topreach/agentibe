<?php
namespace Agentibe\Connect\Laravel;
use Agentibe\Connect\{Config, Kernel, PdoSource, Wire};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
final class ConnectorController {
    public function __invoke(Request $request, string $operation) {
        try {
            $directory = config('agentibe.directory'); $connection = Config::connection($directory);
            $headers = ['Authorization' => $request->header('Authorization', ''), 'X-Agentibe-Connection-Id' => $request->header('X-Agentibe-Connection-Id'), 'X-Agentibe-Site-Id' => $request->header('X-Agentibe-Site-Id')];
            [$status, $payload] = Kernel::dispatch($request->method(), $operation, $headers, $request->getContent(), $connection, static function () use ($directory, $connection) {
                $source = Config::json($directory . '/source.json');
                return new PdoSource(DB::connection($source['connection'] ?? null)->getPdo(), $source, $connection);
            });
        } catch (\Throwable $error) { $status = 503; $payload = ['error' => 'Supplier connection is not configured']; }
        return response()->json($payload, $status, ['Cache-Control' => 'no-store', 'X-Agentibe-Plugin-Version' => Wire::VERSION]);
    }
}
