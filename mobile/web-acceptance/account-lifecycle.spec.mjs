import {test,expect} from '@playwright/test';

test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.route('**/api/public/legal',route=>route.fulfill({json:{configured:true,retentionDays:365,retentionReason:'Synthetic retained-record review policy.'}}));
});

test('buyer recovery requires a valid form and reset links never submit automatically',async({page})=>{
 const requests=[];await page.route('**/api/buyer-*-password',async route=>{
  requests.push({path:new URL(route.request().url()).pathname,input:route.request().postDataJSON()});
  await route.fulfill({json:{message:requests.length===1?'If this email has an account, a password reset link will be sent. Check your inbox.':'Password updated. Sign in with your new password.'}});
 });
 await page.goto('/buyer/forgot-password');await page.getByRole('button',{name:'Send reset link',exact:true}).click();expect(requests).toHaveLength(0);
 await page.getByLabel('Email address',{exact:true}).fill('synthetic@example.com');await page.getByRole('button',{name:'Send reset link',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('If this email has an account');expect(requests[0]).toEqual({path:'/api/buyer-forgot-password',input:{email:'synthetic@example.com'}});
 const token='a'.repeat(64);await page.goto('/buyer/reset-password#token='+token);await expect(page.getByRole('heading',{name:'Choose a new password',exact:true})).toBeVisible();expect(new URL(page.url()).hash).toBe('');expect(requests).toHaveLength(1);
 await page.getByLabel('New password',{exact:true}).fill('synthetic-strong-password');await page.getByLabel('Confirm new password',{exact:true}).fill('different-strong-password');await page.getByRole('button',{name:'Reset password',exact:true}).click();expect(requests).toHaveLength(1);
 await page.getByLabel('Confirm new password',{exact:true}).fill('synthetic-strong-password');await page.getByRole('button',{name:'Reset password',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Password updated');expect(requests[1].input.token).toBe(token);await expect(page.getByRole('button',{name:'Reset password',exact:true})).toBeHidden();
});

for(const role of ['buyer','supplier'])test(role+' deletion needs email confirmation and explicit DELETE before clearing device state',async({page})=>{
 const requests=[];await page.route('**/api/account-deletion?role='+role,async route=>{
  const input=route.request().postDataJSON();requests.push(input);
  await route.fulfill({json:input.action==='request'?{queued:true,message:'Confirmation emailed. Your account remains active until you confirm.'}:{deleted:true,message:'Your account has been deleted and access revoked.'}});
 });
 await page.goto('/'+role+'/delete-account');await expect(page.getByText(/Synthetic retained-record review/)).toBeVisible();expect(requests).toHaveLength(0);
 await page.getByRole('button',{name:'Email deletion confirmation',exact:true}).click();expect(requests).toHaveLength(0);
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Email deletion confirmation',exact:true}).click();await expect(page.getByRole('status')).toContainText('remains active');expect(requests).toEqual([{action:'request',confirm:true}]);
 const token='b'.repeat(64);await page.goto('/'+role+'/delete-account#token='+token);await expect(page.getByLabel('Type DELETE to confirm')).toBeVisible();expect(new URL(page.url()).hash).toBe('');expect(requests).toHaveLength(1);
 await page.evaluate(role=>{localStorage.setItem('agentibe-'+role+'.private-fixture','private');localStorage.setItem('unrelated-preference','keep');},role);
 await page.getByLabel('Type DELETE to confirm').fill('NO');await page.getByRole('button',{name:'Permanently delete account',exact:true}).click();expect(requests).toHaveLength(1);
 await page.getByLabel('Type DELETE to confirm').fill('DELETE');await page.getByRole('button',{name:'Permanently delete account',exact:true}).click();await expect(page.getByRole('status')).toContainText('access revoked');expect(requests[1]).toEqual({action:'confirm',token,confirm:true,confirmation:'DELETE'});
 expect(await page.evaluate(role=>localStorage.getItem('agentibe-'+role+'.private-fixture'),role)).toBeNull();expect(await page.evaluate(()=>localStorage.getItem('unrelated-preference'))).toBe('keep');await expect(page.getByRole('button',{name:'Permanently delete account',exact:true})).toBeHidden();
});

test('unpublished retention policy and invalid reset links fail closed',async({page})=>{
 await page.route('**/api/public/legal',route=>route.fulfill({json:{configured:false}}));
 await page.goto('/buyer/delete-account');await expect(page.getByRole('button',{name:'Email deletion confirmation',exact:true})).toBeDisabled();await expect(page.getByText(/operator must publish/)).toBeVisible();
 await page.goto('/buyer/reset-password#token=invalid');await expect(page.getByRole('button',{name:'Reset password',exact:true})).toBeDisabled();await expect(page.getByRole('link',{name:'Request a new reset link',exact:true})).toHaveAttribute('href','/buyer/forgot-password');expect(new URL(page.url()).hash).toBe('');
});
