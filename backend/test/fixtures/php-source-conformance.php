<?php
require __DIR__.'/../../../supplier-connectors/php/autoload.php';
use Agentibe\Connect\{Kernel,PdoSource};
$root=__DIR__.'/../../../contracts/universal-v2/';
$connection=['site_id'=>'example-connection','api_key'=>str_repeat('a',64),'website'=>'https://supplier.example.com'];
$pdo=new PDO('sqlite::memory:');$pdo->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE catalogue (id TEXT,title TEXT,url TEXT,type TEXT,price TEXT,currency TEXT,pricing_model TEXT,price_unit TEXT,stock TEXT,variant_id TEXT,service_mode TEXT,status TEXT,tenant_id INTEGER,deleted_at TEXT,private_note TEXT)');
$statement=$pdo->prepare('INSERT INTO catalogue VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
$names=['product-fixed','product-snapshot','service-quote','service-hourly','service-starting','service-fixed','service-subscription'];
foreach($names as $name){$offer=json_decode(file_get_contents($root.'fixtures/offers/'.$name.'.json'),true,32,JSON_THROW_ON_ERROR);$statement->execute([$name,'Known '.$name,$offer['source']['url'],$offer['offering_type'],$offer['pricing']['amount'],$offer['pricing']['currency'],$offer['pricing']['model'],$offer['pricing']['unit'],'unknown',$offer['product']['variant_id']??null,$offer['service']['service_mode']??null,'public',1,null,'NEVER_EXPOSE_PRIVATE']);}
foreach([['hidden','draft',1,null],['other-tenant','public',2,null],['deleted','public',1,'2026-11-01']] as [$id,$status,$tenant,$deleted]){$statement->execute([$id,'Known private product','https://supplier.example.com/private','product','1.00','USD','fixed','per_unit','unknown',null,null,$status,$tenant,$deleted,'NEVER_EXPOSE_PRIVATE']);}
$mapping=['table'=>'catalogue','fields'=>array_combine(['id','title','url','type','price','currency','pricing_model','price_unit','stock','variant_id','service_mode'],['id','title','url','type','price','currency','pricing_model','price_unit','stock','variant_id','service_mode']),'publication'=>['column'=>'status','value'=>'public'],'fixed_filters'=>['tenant_id'=>1],'information'=>[['id'=>'public-office','topic'=>'address','label'=>'Office','text'=>'Synthetic public office','url'=>'https://supplier.example.com/contact']],'policies'=>[['type'=>'returns','text'=>'Confirm terms with supplier','url'=>'https://supplier.example.com/terms']]];
$source=static fn()=>new PdoSource($pdo,$mapping,$connection);
$headers=['Authorization'=>'Bearer '.str_repeat('a',64),'X-Agentibe-Connection-Id'=>'example-connection'];
function callOperation($operation,$input=[],$override=null){global $headers,$connection,$source;return Kernel::dispatch(in_array($operation,['search','offer-lookup'],true)?'POST':'GET',$operation,$override??$headers,in_array($operation,['search','offer-lookup'],true)?json_encode($input):'',$connection,$source);}
$searches=[];foreach(['product','service'] as $type){[$status,$body]=callOperation('search',['contract_version'=>'2.0-draft','offering_type'=>$type,'query'=>'Known','page'=>['limit'=>10],'constraints'=>[['name'=>'delivery_deadline']]]);if($status!==200)throw new RuntimeException('Fixture search failed');$searches[$type]=$body;}
$lookups=[];foreach($names as $name){[$status,$body]=callOperation('offer-lookup',['offer_id'=>$name]);if($status!==200)throw new RuntimeException('Fixture lookup failed');$lookups[$name]=$body;}
$negative=[];
foreach(['missing'=>'missing','hidden'=>'hidden','other-tenant'=>'other-tenant','deleted'=>'deleted'] as $name=>$id){[$status,$body]=callOperation('offer-lookup',['offer_id'=>$id]);$negative[$name]=['status'=>$status,'body'=>$body];}
foreach(['wrong-version'=>['contract_version'=>'unsupported','offering_type'=>'product','query'=>'Known'],'oversized-limit'=>['contract_version'=>'2.0-draft','offering_type'=>'product','query'=>'Known','page'=>['limit'=>11]]] as $name=>$input){[$status,$body]=callOperation('search',$input);$negative[$name]=['status'=>$status,'body'=>$body];}
[$status,$body]=callOperation('health',[],['Authorization'=>'Bearer wrong','X-Agentibe-Connection-Id'=>'example-connection']);$negative['wrong-key']=['status'=>$status,'body'=>$body];
[$status,$body]=callOperation('health',[],['Authorization'=>'Bearer '.str_repeat('a',64),'X-Agentibe-Connection-Id'=>'wrong']);$negative['wrong-site']=['status'=>$status,'body'=>$body];
[$status,$body]=callOperation('search',['offering_type'=>'product','query'=>'Known','page'=>['limit'=>1]]);$negative['legacy-no-version']=['status'=>$status,'body'=>$body];
[$status,$body]=callOperation('offer-lookup',['offer_id'=>'product-fixed','variant_id'=>'wrong-variant']);$negative['wrong-variant']=['status'=>$status,'body'=>$body];
[$status,$body]=Kernel::dispatch('GET','search',$headers,'',$connection,$source);$negative['wrong-method']=['status'=>$status,'body'=>$body];
[$status,$body]=Kernel::dispatch('POST','search',$headers,'{',$connection,$source);$negative['malformed-json']=['status'=>$status,'body'=>$body];
[$status,$knowledge]=callOperation('knowledge');if($status!==200)throw new RuntimeException('Knowledge fixture failed');
[$status,$policies]=callOperation('policies');if($status!==200)throw new RuntimeException('Policy fixture failed');
echo json_encode(['searches'=>$searches,'lookups'=>$lookups,'knowledge'=>$knowledge,'policies'=>$policies,'negative'=>$negative],JSON_THROW_ON_ERROR);
