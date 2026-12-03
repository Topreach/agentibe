<?php
namespace Agentibe\Connect;
final class ConnectorError extends \RuntimeException {
    public function __construct(public readonly int $status, string $message) { parent::__construct($message); }
}
