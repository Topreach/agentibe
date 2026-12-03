<?php
// Add to an API route file protected by the dedicated adapter token below.
// Laravel API routes commonly have an /api prefix. Use the actual deployed URL in Agentibe.
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
Route::match(['GET','POST'],'/agentibe/v2/{operation}',function(Request $request,string $operation) {
 $token=config('services.agentibe.search_token'); // Set server-side config from AGENTIBE_SEARCH_TOKEN.
 if(!is_string($token)||strlen($token)<32)return response()->json(['error'=>'Adapter not configured'],503);
 if(!hash_equals('Bearer '.$token,$request->header('Authorization','')))return response()->json(['error'=>'Unauthorised'],401);
 if(!in_array($operation,['search','offer-lookup','policies','knowledge'],true))abort(404);
 if((($operation==='policies'||$operation==='knowledge'))!==$request->isMethod('GET'))abort(405);
 // TODO: Validate bounded input and map your real catalogue / policies to adapter-contract.json.
 return response()->json(['error'=>'Real catalogue mapping required'],503)->header('Cache-Control','no-store');
});
