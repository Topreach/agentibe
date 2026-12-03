<?php
namespace Agentibe\Connect\Laravel;
use Illuminate\Support\ServiceProvider;
final class AgentibeServiceProvider extends ServiceProvider {
    public function register(): void { $this->mergeConfigFrom(__DIR__ . '/../config/agentibe.php', 'agentibe'); }
    public function boot(): void { $this->loadRoutesFrom(__DIR__ . '/routes.php'); }
}
