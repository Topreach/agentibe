import {createHash} from 'node:crypto';
import {commissionManagementSnapshot,validateCommissionChange} from '../commission-management.mjs';
import {SharedNotifications} from './notifications.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export class SharedCommissionRates {
 constructor({store,accounts,auth,support}){Object.assign(this,{store,accounts,auth,support});this.notices=new SharedNotifications(store);}
 async supplier(input,client=this.store.pool){const email=String(input.supplierEmail||'').trim().toLowerCase(),id=String(input.supplierId||'');if((!!email===!!id)||email.length>254||id.length>160)throw fail('Select one supplier by company email or account reference.');const user=(await client.query("SELECT id,email,draft_token FROM agentibe_users WHERE role='supplier' AND "+(id?'id':'email')+'=$1',[id||email])).rows[0];if(!user)throw fail('Registered supplier not found.',404);return user;}
 async snapshot(token,input){await this.support.operator(token,'finance');const user=await this.supplier(input),account=await this.accounts.account(user.id);return {...commissionManagementSnapshot(account),supplierEmail:user.email};}
 async apply(token,input){
  validateCommissionChange(input);return this.store.transaction(async client=>{
   const actor=await this.support.operator(token,'finance',true,client),session=await this.auth.session(token,{client});if(!session||session.session.data.verifiedAt<await this.auth.now(client)-300000)throw fail('Confirm your password and authenticator before changing commission rates.',428);
   return this.support.command(client,actor.id,input,async()=>{
    const user=await this.supplier(input,client),id=createHash('sha256').update(user.draft_token).digest('hex');
    // Match supplier setup: draft lock precedes account lock.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['draft:'+id]);
    const draft=(await client.query('SELECT data FROM agentibe_onboarding_drafts WHERE id=$1 AND owner_id=$2 FOR SHARE',[id,user.id])).rows[0]?.data;
    const result=await this.accounts.unit(user.id,{writeAccount:true,client},domain=>domain.reviseCommissionRates(user.id,input,draft,{id:actor.id,role:'admin'}));
    await this.auth.audit(client,actor.id,'commission_rates_revised',user.id);await this.notices.schedule(user.id,'commission-rate-'+createHash('sha256').update(actor.id+input.requestId).digest('hex'),{title:'Commission terms updated',message:'Review and accept your updated commission terms before new purchases can be referred.'},{client});return result;
   });
  });
 }
}
