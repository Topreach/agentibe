// Operational observability: pure alert evaluation over a bounded metrics
// snapshot plus a Prometheus text renderer. Collectors live in the dev
// AdminOperations and the shared SharedAdminOperations; this module never
// touches storage itself.

export const alertRules=[
 {id:'worker_heartbeat_missing',severity:'critical',when:m=>m.worker?.required===true&&m.worker.alive!==true,detail:m=>'No shared worker heartbeat in the last '+(m.worker?.lastHeartbeatSecondsAgo??'∞')+' s. Buyer mail, supplier notices and outbound webhooks are not being processed.'},
 {id:'jobs_dead_letters',severity:m=>m.jobs?.dead>50?'critical':'warning',when:m=>(m.jobs?.dead||0)>0,detail:m=>m.jobs.dead+' dead-letter background job(s) require operational review.'},
 {id:'jobs_backlog',severity:'warning',when:m=>(m.jobs?.queued||0)>200||(m.jobs?.oldestReadyAgeSeconds||0)>900,detail:m=>m.jobs.queued+' queued job(s); oldest ready job has waited '+(m.jobs.oldestReadyAgeSeconds||0)+' s.'},
 {id:'connections_unavailable',severity:m=>m.connections?.enabled>0&&m.connections.unavailable===m.connections.enabled?'critical':'warning',when:m=>(m.connections?.unavailable||0)>0,detail:m=>m.connections.unavailable+' of '+m.connections.enabled+' enabled supplier connection(s) are unhealthy and excluded from search.'},
 {id:'feed_stale',severity:'warning',when:m=>(m.feed?.stale||0)>0,detail:m=>m.feed.stale+' push-feed connection(s) have not published within the expected window; pushed offers expire after 7 days without refresh.'},
 {id:'notify_backlog',severity:'warning',when:m=>(m.notifications?.queued||0)>25,detail:m=>m.notifications.queued+' outbound supplier notification(s) are waiting for delivery retry.'},
 {id:'ai_error_rate',severity:'warning',when:m=>(m.ai?.total||0)>=20&&(m.ai?.errors||0)/m.ai.total>0.25,detail:m=>'Buyer-AI outcomes today: '+m.ai.errors+' of '+m.ai.total+' ended without an accepted answer ('+Math.round(100*m.ai.errors/m.ai.total)+'%).'},
 {id:'commission_enforcement',severity:'warning',when:m=>(m.commerce?.buyerReportsOverdue||0)>0||(m.commerce?.invoicesOverdue||0)>0,detail:m=>(m.commerce.buyerReportsOverdue||0)+' buyer-reported sale(s) past their reconciliation window, '+(m.commerce.invoicesOverdue||0)+' overdue commission invoice(s). Affected suppliers are excluded from discovery.'},
];

export function evaluateAlerts(metrics){const out=[];for(const rule of alertRules){try{if(rule.when(metrics))out.push({id:rule.id,severity:typeof rule.severity==='function'?rule.severity(metrics):rule.severity,detail:rule.detail(metrics)});}catch{}}return out;}

const gaugeName=(section,key)=>'agentibe_'+section+'_'+key.replace(/[A-Z]/g,c=>'_'+c.toLowerCase());
function flatten(metrics){const rows=[];const walk=(prefix,value)=>{if(value===null||value===undefined)return;if(typeof value==='number'&&Number.isFinite(value))rows.push([prefix,value]);else if(value&&typeof value==='object'&&!Array.isArray(value))for(const [k,v]of Object.entries(value))walk(prefix+'_'+k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase()),v);};for(const [section,value]of Object.entries(metrics)){if(['checkedAt','runtime','alerts'].includes(section))continue;walk('agentibe_'+section,value);}return rows;}

export function prometheusText(metrics){const lines=['# HELP agentibe_runtime_info Runtime identity','# TYPE agentibe_runtime_info gauge','agentibe_runtime_info{runtime="'+(metrics.runtime||'unknown')+'"} 1'];
 for(const [name,value]of flatten(metrics))lines.push('# TYPE '+name+' gauge',name+' '+value);
 const counts={warning:0,critical:0};for(const alert of metrics.alerts||[])counts[alert.severity]=(counts[alert.severity]||0)+1;
 for(const [severity,count]of Object.entries(counts))lines.push('# TYPE agentibe_alerts gauge','agentibe_alerts{severity="'+severity+'"} '+count);
 return lines.join('\n')+'\n';}
