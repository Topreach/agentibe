<?php
// Mount through your web-server rewrite at /agentibe/v2/{search|offer-lookup|policies}.
$token=getenv('AGENTIBE_SEARCH_TOKEN');
header('Content-Type: application/json'); header('Cache-Control: no-store');
if (!$token || strlen($token)<32) { http_response_code(503); echo json_encode(['error'=>'Adapter not configured']); exit; }
$auth=$_SERVER['HTTP_AUTHORIZATION'] ?? '';
if (!hash_equals('Bearer '.$token,$auth)) { http_response_code(401); echo json_encode(['error'=>'Unauthorised']); exit; }
$operation=basename(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH));
if (!in_array($operation,['search','offer-lookup','policies','knowledge'],true)) { http_response_code(404); exit; }
$method=$_SERVER['REQUEST_METHOD'];
if ((($operation==='policies'||$operation==='knowledge') && $method!=='GET') || (!in_array($operation,['policies','knowledge'],true) && $method!=='POST')) { http_response_code(405); exit; }
// TODO: Validate input limits and map your real catalogue and policies to adapter-contract.json.
http_response_code(503); echo json_encode(['error'=>'Real catalogue mapping required']);
