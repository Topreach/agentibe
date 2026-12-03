<?php
use Illuminate\Support\Facades\Route;
use Agentibe\Connect\Laravel\ConnectorController;
Route::match(['GET', 'POST'], '/agentibe/v2/{operation}', ConnectorController::class)
    ->where('operation', 'search|offer-lookup|policies|knowledge|health');
