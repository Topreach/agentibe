import {mkdir,writeFile,readFile,readdir,unlink,rmdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const artwork=await readFile(resolve(root,'../public/agentibe-logo-icon.png'));
const monoPath='M85 85H71V68C65 77 55 83 43 83C19 83 9 66 9 46C9 24 23 10 46 10C72 10 85 26 85 49V85ZM65 47C65 34 59 26 47 26C35 26 28 34 28 47C28 60 35 67 47 67C60 67 65 59 65 47Z';
async function save(file,value){try{if(await readFile(file,'utf8')===value)return;}catch(error){if(error.code!=='ENOENT')throw error;}await writeFile(file,value);}
// Approved Agentibe AI artwork is shared across roles; app names distinguish roles.
for(const role of ['buyer','seller']){
 const res=join(root,role,'android/app/src/main/res');
 const vector='<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><group android:scaleX="0.72" android:scaleY="0.72" android:translateX="18" android:translateY="18"><clip-path android:fillType="evenOdd" android:pathData="M0 0H108V108H0Z M4 80L92 40L95 47L7 87Z"/><path android:fillColor="#FFFFFF" android:fillType="evenOdd" android:pathData="'+monoPath+'"/><path android:fillColor="#FFFFFF" android:pathData="M43 43H55V67H43Z M43 29H55V41H43Z"/></group></vector>\n';
 await mkdir(join(res,'drawable-nodpi'),{recursive:true});await writeFile(join(res,'drawable-nodpi/agentibe_ai_foreground.png'),artwork);
 await mkdir(join(res,'mipmap-anydpi'),{recursive:true});
 await save(join(res,'drawable/agentibe_mark.xml'),'<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/agentibe_ai_foreground" android:gravity="fill"/>\n');await save(join(res,'drawable/agentibe_monochrome.xml'),vector);
 for(const name of ['ic_launcher','ic_launcher_round'])await save(join(res,'mipmap-anydpi',name+'.xml'),'<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@drawable/agentibe_mark"/><monochrome android:drawable="@drawable/agentibe_monochrome"/></adaptive-icon>\n');
 await save(join(res,'values/ic_launcher_background.xml'),'<resources><color name="ic_launcher_background">#FFFFFF</color></resources>\n');
 // Remove only named obsolete template artwork, under this role's resource root.
 for(const folder of await readdir(res,{withFileTypes:true})){
  if(!folder.isDirectory())continue;const dir=join(res,folder.name);
  for(const file of await readdir(dir)){if((/^mipmap-(?:mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi)$/.test(folder.name)&&/^ic_launcher(?:_foreground|_round)?\.png$/.test(file))||(/^drawable(?:-.*)?$/.test(folder.name)&&file==='splash.png')||(folder.name==='drawable-v24'&&file==='ic_launcher_foreground.xml')||(folder.name==='drawable'&&file==='ic_launcher_background.xml')||(folder.name==='mipmap-anydpi-v26'&&/^ic_launcher(?:_round)?\.xml$/.test(file)))await unlink(join(dir,file));}
  if(!(await readdir(dir)).length)await rmdir(dir);
 }
 await mkdir(join(root,'artwork'),{recursive:true});
 await save(join(root,'artwork',role+'-icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 108 108"><title>Agentibe AI</title><rect width="108" height="108" fill="#fff"/><image width="108" height="108" href="data:image/png;base64,'+artwork.toString('base64')+'"/></svg>\n');
 console.log('Generated adaptive, round, monochrome and store-source icons: '+role);
}
