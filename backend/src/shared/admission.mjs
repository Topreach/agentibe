import {randomUUID} from 'node:crypto';
const fail=(message,status=503,code='admission_unavailable')=>Object.assign(Error(message),{status,code});
const scopeOf=value=>{if(typeof value!=='string'||!/^[-a-zA-Z0-9_:.]{1,200}$/.test(value))throw fail('Invalid admission scope.',400);return value;};
export const ADMISSION_SCHEMA=`
CREATE TABLE IF NOT EXISTS agentibe_capacity_policies(scope TEXT PRIMARY KEY,capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 256));
CREATE TABLE IF NOT EXISTS agentibe_capacity_leases(scope TEXT NOT NULL REFERENCES agentibe_capacity_policies(scope),slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 256),token UUID UNIQUE,expires_at TIMESTAMPTZ NOT NULL DEFAULT '-infinity',PRIMARY KEY(scope,slot));
CREATE INDEX IF NOT EXISTS agentibe_capacity_leases_scope ON agentibe_capacity_leases(scope,expires_at,token);
`;
export class SharedAdmission {
 constructor({store}){this.store=store;}
 async migrate(){return this.store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-admission-schema'))");await client.query(ADMISSION_SCHEMA);});}
 async acquire(scope,capacity,{leaseMs=30000}={}){
  scopeOf(scope);if(!Number.isInteger(capacity)||capacity<1||capacity>256||!Number.isInteger(leaseMs)||leaseMs<100||leaseMs>60000)throw fail('Invalid admission limits.',400);
  return this.store.transaction(async client=>{
   await client.query('INSERT INTO agentibe_capacity_policies(scope,capacity) VALUES($1,$2) ON CONFLICT DO NOTHING',[scope,capacity]);
   const policy=(await client.query('SELECT capacity FROM agentibe_capacity_policies WHERE scope=$1',[scope])).rows[0];
   if(policy.capacity!==capacity)throw fail('Application nodes disagree on the configured capacity limit.');
   await client.query('INSERT INTO agentibe_capacity_leases(scope,slot) SELECT $1,n FROM generate_series(1,$2::integer) AS n ON CONFLICT DO NOTHING',[scope,capacity]);
   // Eligibility and fencing token live on the same locked row. A contender
   // cannot use a stale joined snapshot to claim an already occupied slot.
   const token=randomUUID(),row=(await client.query("WITH chosen AS(SELECT scope,slot FROM agentibe_capacity_leases WHERE scope=$1 AND (token IS NULL OR expires_at<=clock_timestamp()) ORDER BY slot LIMIT 1 FOR UPDATE SKIP LOCKED) UPDATE agentibe_capacity_leases l SET token=$2,expires_at=clock_timestamp()+($3::integer*interval '1 millisecond') FROM chosen c WHERE l.scope=c.scope AND l.slot=c.slot RETURNING l.expires_at",[scope,token,leaseMs])).rows[0];
   if(!row)return null;
   return {token,scope,expiresAt:row.expires_at.toISOString()};
  });
 }
 async assert(lease,{client=this.store.pool,lock=false}={}){
  if(!lease||!/^[-a-f0-9]{36}$/.test(lease.token||''))throw fail('Search capacity lease was lost.',503,'admission_lost');scopeOf(lease.scope);
  const row=await client.query('SELECT token FROM agentibe_capacity_leases WHERE token=$1 AND scope=$2 AND expires_at>clock_timestamp()'+(lock?' FOR SHARE':''),[lease.token,lease.scope]);
  if(!row.rowCount)throw fail('Search capacity lease expired. Please retry.',503,'admission_lost');return true;
 }
 async renew(lease,{leaseMs=60000}={}){if(!lease||!Number.isInteger(leaseMs)||leaseMs<100||leaseMs>60000)throw fail('Invalid admission renewal.',400);scopeOf(lease.scope);return !!(await this.store.pool.query("UPDATE agentibe_capacity_leases SET expires_at=clock_timestamp()+($3::integer*interval '1 millisecond') WHERE scope=$1 AND token=$2 AND expires_at>clock_timestamp() RETURNING token",[lease.scope,lease.token,leaseMs])).rowCount;}
 async release(lease){if(!lease)return;scopeOf(lease.scope);await this.store.pool.query("UPDATE agentibe_capacity_leases SET token=NULL,expires_at='-infinity' WHERE token=$1 AND scope=$2",[lease.token,lease.scope]);}
}
