import {readFile,writeFile,mkdir,copyFile,readdir,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {roleAssets} from '../../backend/src/role-assets.mjs';
import {publicOrigin} from '../src/policy.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),origin=publicOrigin(process.env.AGENTIBE_MOBILE_ORIGIN||'https://agentibe.com');
for(const role of ['buyer','seller']){
 const dir=join(root,'mobile',role,'www'),supplier=role==='seller',internal=supplier?'supplier':'buyer';
 // Compile before replacing generated assets, so a failed native bundle does
 // not remove the previously working role build.
 const native=await build({entryPoints:[join(root,'mobile/src/native.mjs')],bundle:true,format:'iife',platform:'browser',target:['es2022'],write:false,outfile:join(dir,'native.js'),define:{__AGENTIBE_ROLE__:JSON.stringify(internal),__AGENTIBE_ORIGIN__:JSON.stringify(origin)}});
 await mkdir(dir,{recursive:true});
 // Only the generated www directory is replaced, never a native project or user data.
 await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});
 let html=roleAssets(await readFile(join(root,'public/app.html'),'utf8'),internal);html=html.replace('viewport-fit=cover','viewport-fit=contain');html=html.replace(/<title>[^<]*<\/title>/,'<title>Agentibe '+(supplier?'Seller':'Buyer')+' Bot</title>');
 html=html.replace(/<link rel="manifest"[^>]*>/,'').replace(/<script src="\/(role-push|install-invitation|supplier-assistant|role-mobile)\.js[^>]*><\/script>/g,'');
 html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; connect-src \'self\'; media-src \'self\' https:; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; object-src \'none\'; base-uri \'none\'; form-action \'self\'"><script src="/native.js"></script>');
 html=html.replace('</head>','<link rel="stylesheet" href="/native.css"></head>');
 const paths=supplier?['/supply','/supplier/mobile','/supplier/dashboard','/supplier/login','/supplier/register','/supplier/password','/supplier/forgot-password','/supplier/reset-password','/supplier/verify-email','/supplier/delete-account','/supplier/two-factor']:['/buy','/buyer/mobile','/buyer/login','/buyer/forgot-password','/buyer/reset-password','/buyer/delete-account'];
 html=html.replace(/<body>/,'<body><script src="/native-route.js"></script>');
 await writeFile(join(dir,'native-route.js'),`if(location.pathname==='/')history.replaceState(null,'',${JSON.stringify(supplier?'/supply':'/buyer/mobile')});document.body.dataset.surface='mobile';document.body.dataset.native='true';document.body.dataset.role=${JSON.stringify(internal)};if(/\\/(login|register|password|forgot-password|reset-password|verify-email|delete-account|two-factor)\\/?$/.test(location.pathname))document.body.dataset.authPage='true';`);
 for(const path of paths){const auth=path.endsWith('/login')||/\/(register|password|forgot-password|reset-password|verify-email|delete-account|two-factor)$/.test(path);const content=html.replace('<body>','<body data-surface="mobile" data-native="true" data-role="'+internal+'"'+(auth?' data-auth-page="true"':'')+'>');const out=join(dir,path,'index.html');await mkdir(dirname(out),{recursive:true});await writeFile(out,content);}
 await writeFile(join(dir,'index.html'),html);await writeFile(join(dir,'launch.js'),'location.replace('+JSON.stringify(supplier?'/supply':'/buyer/mobile')+');');
 // Bundle only referenced runtime assets and first-party photographs; never admin/configuration source or secrets.
 for(const f of await readdir(join(root,'public'))){if(/\.(js|css)$/.test(f)&&html.includes('/'+f)||/\.(jpg|webp|png|svg)$/.test(f)){await copyFile(join(root,'public',f),join(dir,f));}}
 await copyFile(join(root,'mobile/src/native.css'),join(dir,'native.css'));
 await writeFile(join(dir,'native.js'),native.outputFiles[0].contents);
 console.log('Built local '+role+' assets for '+origin);
}
