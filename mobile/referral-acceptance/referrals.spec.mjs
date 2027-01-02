import {test,expect} from '@playwright/test';
const password='referral-fixture-password-long';

test('buyer reviews referral, confirms signup and receives both share links',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/buyer/login?mode=signup&ref=agency-42');
 await expect(page.getByLabel('Referral code (optional)')).toHaveValue('AGENCY-42');
 await page.getByLabel('Email address',{exact:true}).fill('buyer-'+Date.now()+'@example.com');
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.locator('input[name=confirmPassword]').fill(password);
 await page.getByRole('button',{name:'Create buyer account',exact:true}).click();
 await expect(page).toHaveURL(/\/buyer\/login/);
 await page.getByRole('checkbox',{name:/I confirm this code/}).check();
 await page.getByRole('button',{name:'Create buyer account',exact:true}).click();
 await expect(page).toHaveURL(/\/buy$/);
 await page.getByText('Refer buyers and suppliers',{exact:true}).click();
 await expect(page.getByLabel('Buyer invitation link',{exact:true})).toHaveValue(/\/buyer\/login\?mode=signup&ref=AG-/);
 await expect(page.getByLabel('Supplier invitation link',{exact:true})).toHaveValue(/\/supplier\/register\?ref=AG-/);
 await expect(page.getByText('Your recorded referrer: AGENCY-42 — pending verification.')).toBeVisible();
 const session=await (await page.request.get('/api/buyer-session')).json();expect(session.user.referrals.rewardsEnabled).toBe(false);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});

test('supplier can remove a prefilled referral; it stays optional through registration',async({page})=>{
 const unique='shop'+Date.now();await page.goto('/supplier/register?ref=agency-42');
 await expect(page.getByLabel('Referral code (optional)')).toHaveValue('AGENCY-42');
 await page.getByLabel('Referral code (optional)').fill('');
 await page.getByLabel('Company name',{exact:true}).fill('Fixture Shop');
 await page.getByLabel('Company website',{exact:true}).fill('https://'+unique+'.example');
 await page.getByRole('combobox',{name:'Company country',exact:true}).selectOption('BH');
 await page.getByRole('combobox',{name:'Business type',exact:true}).selectOption('ecommerce');
 await page.getByLabel('What does your company offer?').fill('Office chairs');
 await page.getByLabel('Full name',{exact:true}).fill('Fixture Owner');
 await page.getByLabel('Position in the company',{exact:true}).fill('Owner');
 await page.getByLabel('Company email',{exact:true}).fill('owner@'+unique+'.example');
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.locator('input[name=confirmPassword]').fill(password);
 await page.getByRole('checkbox',{name:/I am authorised/}).check();
 await page.getByRole('button',{name:'Create supplier account',exact:true}).click();
 await expect(page).toHaveURL(/\/supplier\/dashboard$/);
 await page.getByText('Refer buyers and suppliers',{exact:true}).click();
 await expect(page.getByLabel('Buyer invitation link',{exact:true})).toBeVisible();
 const session=await (await page.request.get('/api/supplier-session')).json();expect(session.user.referrals.referredBy).toBeNull();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
