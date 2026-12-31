/** Supported interface locales. Country, currency and supplier records are independent. */
export function accountLanguage(value){return typeof value==='string'&&/^ar(?:-|$)/i.test(value)?'ar':'en';}
export function requestLanguage(request){
 if(['buyer','supplier'].includes(request.headers?.['x-agentibe-mobile'])&&['en','ar'].includes(request.headers?.['accept-language']))return request.headers['accept-language'];
 const match=String(request.headers?.cookie||'').match(/(?:^|;\s*)agentibe_locale=(en|ar)(?:;|$)/);
 if(match)return match[1];
 const choices=String(request.headers?.['accept-language']||'').slice(0,512).split(',').map((part,index)=>{const [tag,...params]=part.trim().split(';'),q=params.find(p=>p.trim().startsWith('q='));return {tag,q:q?Number(q.trim().slice(2)):1,index};}).filter(x=>/^(en|ar)(-|$)/i.test(x.tag)&&Number.isFinite(x.q)&&x.q>0&&x.q<=1).sort((a,b)=>b.q-a.q||a.index-b.index);
 return accountLanguage(choices[0]?.tag);
}
export const arabicAccountTemplates=Object.freeze({
 email_verification:{subject:'تأكيد بريد شركتك في {{brand_name}}',body:'أكّد أنك تستطيع الوصول إلى البريد الإلكتروني لشركتك بفتح الرابط الآمن التالي:\n\n{{action_url}}\n\nتنتهي صلاحية الرابط بعد {{expires_minutes}} دقيقة. لا تشارك الرابط مع أي شخص. إذا لم تنشئ هذا الحساب، فتجاهل هذه الرسالة.\n\nللمساعدة: {{support_email}}'},
 password_reset:{subject:'إعادة تعيين كلمة المرور في {{brand_name}}',body:'تلقينا طلبًا لإعادة تعيين كلمة مرور حسابك. افتح الرابط الآمن التالي لاختيار كلمة مرور جديدة:\n\n{{action_url}}\n\nتنتهي صلاحية الرابط بعد {{expires_minutes}} دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة؛ لن تتغير كلمة مرورك. لا تشارك هذا الرابط.\n\nللمساعدة: {{support_email}}'},
 account_deletion:{subject:'تأكيد حذف حسابك في {{brand_name}}',body:'طلبت حذف حسابك. افتح الرابط الآمن التالي واكتب DELETE لتأكيد الحذف:\n\n{{action_url}}\n\nتنتهي صلاحية الرابط بعد {{expires_minutes}} دقيقة. يظل حسابك نشطًا ما لم تؤكد الحذف. تُحتفظ بسجلات المعاملات والتدقيق الضرورية وفق سياسة الاحتفاظ المنشورة. إذا لم تطلب ذلك، فلا تفتح الرابط.\n\nللمساعدة: {{support_email}}'}
});
export function securityCodeMail(code,language){return accountLanguage(language)==='ar'?{subject:'رمز الأمان لحسابك في Agentibe',text:'رمز الأمان لحساب المورد في Agentibe هو: '+code+'\n\nاستخدم هذا الرمز لإكمال تسجيل الدخول أو إعداد الأمان بالبريد الذي طلبته. تنتهي صلاحيته بعد 5 دقائق من الطلب. لا تشاركه مع أي شخص، بما في ذلك الدعم. إذا لم تطلبه، فلا تستخدمه.'}:{subject:'Your Agentibe security code',text:'Your Agentibe supplier security code is: '+code+'\n\nUse this code to finish the sign-in or email-security setup you requested. It expires 5 minutes after the request. Never share it with anyone, including support. If you did not request this code, do not use it.'};}
