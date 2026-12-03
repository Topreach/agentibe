<?php
require __DIR__ . '/../../../supplier-connectors/php/autoload.php';
use Agentibe\Connect\Kernel;
$connection=['site_id'=>'example-connection','api_key'=>str_repeat('a',64),'website'=>'https://supplier.example.com'];
$count=0;
function verify($headers,$expected){global $connection,$count;[$status,$body]=Kernel::dispatch('GET','health',$headers,'',$connection,static function(){throw new RuntimeException('Health/auth must not query source');});if($status!==$expected){throw new RuntimeException('Unexpected identity status');}$count++;}
$bearer=['Authorization'=>'Bearer '.str_repeat('a',64)];
verify($bearer+['X-Agentibe-Connection-Id'=>'example-connection'],200);
verify($bearer+['X-Agentibe-Site-Id'=>'example-connection'],200);
verify($bearer+['X-Agentibe-Connection-Id'=>'example-connection','X-Agentibe-Site-Id'=>'example-connection'],200);
verify($bearer+['X-Agentibe-Connection-Id'=>'example-connection','X-Agentibe-Site-Id'=>'another'],401);
verify($bearer+['X-Agentibe-Connection-Id'=>'another','X-Agentibe-Site-Id'=>'example-connection'],401);
verify($bearer+['X-Agentibe-Connection-Id'=>'another'],401);
verify($bearer,401);
verify(['Authorization'=>'Bearer wrong','X-Agentibe-Connection-Id'=>'example-connection'],401);
echo json_encode(['assertions'=>$count,'canonical_and_legacy'=>true]);
