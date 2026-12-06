import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedAdminAuth} from '../src/shared/admin-auth.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(a);test.after(async()=>{await a.close();await b.close();});
const keyRing={current:'admin-fixture',keys:{'admin-fixture':randomBytes(32)}},one=new SharedAdminAuth({store:a,keyRing}),two=new SharedAdminAuth({store:b,keyRing}),password='administrator-test-password-long-enough';
async function fixture(role='operations'){const email=randomUUID()+'@example.com',user=await one.create(email,password,role),login=await one.login({email,password},randomUUID()),setup=await two.enrollment(login.challengeToken),code=one.totp(user,setup.secret).generate({timestamp:await one.now()}),signed=await two.complete(login.challengeToken,code,'enroll');return {user,email,password,login,setup,signed,code};}
test('trusted provisioning across nodes creates exactly one first owner, no public session and no Google identity',async()=>{
 const users=await Promise.all([one.create(randomUUID()+'@example.com',password),two.create(randomUUID()+'@example.com',password)]);assert.equal(users.filter(u=>u.operatorRole==='owner').length,1);assert.equal(users.filter(u=>u.operatorRole==='operations').length,1);assert.ok(users.every(u=>!u.token&&u.googleSignIn===false));
});
test('mandatory MFA enrollment, encrypted secrets and one-use challenges work across nodes',async()=>{
 const f=await fixture();assert.equal(f.login.next,'enroll');assert.ok(f.setup.qr.startsWith('data:image/png'));assert.equal(f.signed.recoveryCodes.length,10);assert.equal((await one.session(f.signed.token)).id,f.user.id);
 await assert.rejects(one.complete(f.login.challengeToken,'000000','enroll'),e=>e.status===401);
 const raw=await one.row('admin_identity',f.user.id);assert.ok(!JSON.stringify(raw).includes(f.setup.secret));assert.ok(!JSON.stringify(raw).includes(password));assert.ok(!JSON.stringify(raw).includes(f.signed.recoveryCodes[0]));
 assert.throws(()=>one.open('factor:another-operator',raw.data.mfa),/unavailable/);
 const security=await one.security(f.signed.token);assert.equal(security.mfaRequired,true);assert.equal(security.googleSignIn,false);assert.equal(security.publicRegistration,false);
});
test('authenticator replay and recovery-code replay are rejected, including competing challenges',async()=>{
 const f=await fixture(),first=await one.login({email:f.email,password},randomUUID()),second=await two.login({email:f.email,password},randomUUID());assert.equal(first.next,'verify');
 const replay=f.code;await assert.rejects(two.complete(first.challengeToken,replay,'verify'),e=>e.status===401);
 const result=await Promise.allSettled([one.complete(first.challengeToken,f.signed.recoveryCodes[0],'verify'),two.complete(second.challengeToken,f.signed.recoveryCodes[0],'verify')]);assert.equal(result.filter(v=>v.status==='fulfilled').length,1);assert.equal(result.filter(v=>v.status==='rejected').length,1);
 assert.equal((await one.row('admin_identity',f.user.id)).data.recovery.length,9);
});
test('invalid MFA attempts persist and lock a challenge without issuing a session',async()=>{
 const f=await fixture(),login=await one.login({email:f.email,password},randomUUID());
 for(let i=0;i<5;i++)await assert.rejects(two.complete(login.challengeToken,'not-a-valid-code','verify'),e=>e.status===401);
 await assert.rejects(one.complete(login.challengeToken,f.signed.recoveryCodes[0],'verify'),/expired/);assert.equal((await one.row('admin_identity',f.user.id)).data.recovery.length,10);
});
test('idle, absolute and account-version expiry revoke sessions and challenges across nodes',async()=>{
 const f=await fixture(),login=await one.login({email:f.email,password},randomUUID());await a.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{lastSeen}','0'::jsonb) WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[f.signed.token&&((await one.session(f.signed.token)).session.id)]);assert.equal(await two.session(f.signed.token),null);
 const renewed=await two.complete(login.challengeToken,f.signed.recoveryCodes[0],'verify');const current=await one.session(renewed.token);await a.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{expiresAt}','0'::jsonb) WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[current.session.id]);assert.equal(await one.session(renewed.token),null);const pending=await one.login({email:f.email,password},randomUUID());
 const identity=await one.row('admin_identity',f.user.id);identity.data.version++;await one.put('admin_identity',identity.id,identity.data,a.pool,identity.revision);await assert.rejects(two.enrollment(pending.challengeToken),/expired/);
});
test('revoke-other-sessions and password change preserve MFA and revoke previous credentials',async()=>{
 const f=await fixture(),login=await one.login({email:f.email,password},randomUUID()),other=await two.complete(login.challengeToken,f.signed.recoveryCodes[0],'verify');
 await one.revokeOthers(f.signed.token,password,f.signed.recoveryCodes[1]);assert.equal(await two.session(other.token),null);assert.ok(await two.session(f.signed.token));
 const next='new-administrator-password-long-enough';await two.changePassword(f.signed.token,{currentPassword:password,password:next,confirmPassword:next,code:f.signed.recoveryCodes[2]});assert.equal(await one.session(f.signed.token),null);
 await assert.rejects(one.login({email:f.email,password},randomUUID()),e=>e.status===401);assert.equal((await two.login({email:f.email,password:next},randomUUID())).next,'verify');
});
test('role changes require an owner, retain a last active owner and reject stale revisions',async()=>{
 const f=await fixture('support');await assert.rejects(one.operators(f.signed.token),e=>e.status===403);
 // Trusted fixture setup promotes an operator; no public request can do this.
 const row=await one.row('admin_identity',f.user.id);row.data.operatorRole='owner';await one.put('admin_identity',row.id,row.data,a.pool,row.revision);
 const targets=await one.operators(f.signed.token);assert.ok(targets.items.every(v=>!v.passwordHash&&!v.mfa&&!v.recovery));
 const target=await fixture('operations'),before=await one.row('admin_identity',target.user.id);
 await one.changeOperator(f.signed.token,{id:target.user.id,operatorRole:'support',active:false,expectedRevision:before.revision});assert.equal(await two.session(target.signed.token),null);
 await assert.rejects(one.changeOperator(f.signed.token,{id:target.user.id,operatorRole:'operations',active:true,expectedRevision:before.revision}),e=>e.status===409);
 await a.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{active}','false'::jsonb) WHERE domain='admin_identity' AND tenant_id='admin' AND id<>$1 AND data->>'operatorRole'='owner'",[f.user.id]);const last=await one.row('admin_identity',f.user.id);await assert.rejects(one.changeOperator(f.signed.token,{id:f.user.id,operatorRole:'support',active:true,expectedRevision:last.revision}),e=>e.status===409);
});

test('recent proof, session activity and recovery rotation remain scoped to the signed-in administrator',async()=>{
 const f=await fixture(),current=await one.session(f.signed.token);await a.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{verifiedAt}','0'::jsonb) WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[current.session.id]);
 await assert.rejects(two.recent(f.signed.token),e=>e.status===428);await two.stepUp(f.signed.token,password,f.signed.recoveryCodes[0]);assert.ok(await one.recent(f.signed.token));
 const replacement=await one.rotateRecovery(f.signed.token,password,f.signed.recoveryCodes[1]);assert.equal(replacement.recoveryCodes.length,10);const challenge=await two.login({email:f.email,password},randomUUID());
 await assert.rejects(one.complete(challenge.challengeToken,f.signed.recoveryCodes[2],'verify'),e=>e.status===401);const next=await two.complete(challenge.challengeToken,replacement.recoveryCodes[0],'verify');
 const snapshot=await one.security(f.signed.token);assert.equal(snapshot.sessions.length,2);assert.equal(snapshot.sessions.filter(s=>s.current).length,1);assert.ok(snapshot.sessions.every(s=>!s.id&&!s.token));
 await two.logout(next.token);assert.equal((await one.security(f.signed.token)).sessions.length,1);
});

test('malformed session and challenge expiry state fails closed',async()=>{
 const f=await fixture(),current=await one.session(f.signed.token);await a.pool.query("UPDATE agentibe_shared_documents SET data=data-'expiresAt' WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[current.session.id]);assert.equal(await two.session(f.signed.token),null);
 const login=await one.login({email:f.email,password},randomUUID()),challenge=(await one.challenge(login.challengeToken)).row;await a.pool.query("UPDATE agentibe_shared_documents SET data=data-'expiresAt' WHERE domain='admin_challenge' AND tenant_id='admin' AND id=$1",[challenge.id]);await assert.rejects(two.enrollment(login.challengeToken),e=>e.status===401);
});

test('authenticator replacement preserves the old factor until confirmation then revokes old sessions and recovery codes',async()=>{
 const f=await fixture(),before=(await one.row('admin_identity',f.user.id)).data.mfa,replacement=await two.startEnrollment(f.signed.token,password,f.signed.recoveryCodes[0]);
 assert.deepEqual((await one.row('admin_identity',f.user.id)).data.mfa,before);assert.ok(await one.session(f.signed.token));
 const setup=await one.enrollment(replacement.challengeToken);assert.notEqual(setup.secret,f.setup.secret);const code=one.totp(f.user,setup.secret).generate({timestamp:await one.now()}),signed=await two.complete(replacement.challengeToken,code,'enroll');
 assert.equal(await one.session(f.signed.token),null);assert.ok(await two.session(signed.token));const challenge=await one.login({email:f.email,password},randomUUID());await assert.rejects(two.complete(challenge.challengeToken,f.signed.recoveryCodes[1],'verify'),e=>e.status===401);assert.ok((await one.complete(challenge.challengeToken,signed.recoveryCodes[0],'verify')).token);
});
