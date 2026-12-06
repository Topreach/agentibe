import {commissionManagementSnapshot,validateCommissionChange} from './commission-management.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export class AdminCommissionRates {
 constructor({accounts,suppliers,draftFor}){Object.assign(this,{accounts,suppliers,draftFor});}
 actor(actor,write=false){if(actor?.role!=='admin'||!actor.id||!['owner','finance',...(!write?['auditor']:[])].includes(actor.operatorRole||'owner'))throw fail('Commission-rate permission required.',403);}
 supplier(input){const email=String(input.supplierEmail||'').trim().toLowerCase(),id=String(input.supplierId||'');if((!!email===!!id)||email.length>254||id.length>160)throw fail('Select one supplier by company email or account reference.');const user=this.suppliers.db.prepare('SELECT id,email,draft_token FROM supplier_users WHERE '+(id?'id':'email')+'=?').get(id||email);if(!user)throw fail('Registered supplier not found.',404);return user;}
 snapshot(input,actor){this.actor(actor);const user=this.supplier(input),account=this.accounts.data.accounts[user.id];if(!account)throw fail('Complete this supplier’s website and commission setup first.',409);return {...commissionManagementSnapshot(account),supplierEmail:user.email};}
 async apply(input,actor){this.actor(actor,true);validateCommissionChange(input);const user=this.supplier(input),draft=this.draftFor(user);const result=await this.accounts.reviseCommissionRates(user.id,input,draft,actor);return {...result,configuration:this.snapshot({supplierId:user.id},actor)};}
}
