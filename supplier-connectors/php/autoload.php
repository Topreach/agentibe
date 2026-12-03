<?php
spl_autoload_register(static function(string $class): void {
    $prefix = 'Agentibe\\Connect\\';
    if (str_starts_with($class, $prefix)) {
        $part = substr($class, strlen($prefix));
        if (!preg_match('/^[A-Za-z0-9_\\\\]+$/D', $part)) { return; }
        $file = __DIR__ . '/src/' . str_replace('\\', '/', $part) . '.php';
        if (is_file($file)) { require_once $file; }
    }
});
