const denied=()=>Object.assign(Error('Extension origin mismatch.'),{status:403});
export function isExtensionOrigin(value){return typeof value==='string'&&(/^chrome-extension:\/\/[a-p]{32}$/.test(value)||/^moz-extension:\/\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value));}
export function extensionIdentity(input,origin=null){
 const id=input?.extensionId;let allowed;
 if(typeof id==='string'&&/^[a-p]{32}$/.test(id))allowed='chrome-extension://'+id;
 else if(id==='agentibe-seller@agentibe.com'&&typeof input.extensionOrigin==='string'&&/^moz-extension:\/\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.extensionOrigin))allowed=input.extensionOrigin;
 else throw denied();
 if(input.extensionOrigin&&input.extensionOrigin!==allowed||origin&&origin!==allowed)throw denied();
 return {id,origin:allowed,browser:allowed.startsWith('moz-')?'firefox':'chromium'};
}
