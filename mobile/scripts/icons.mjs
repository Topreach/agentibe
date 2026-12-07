import {mkdir,writeFile,readFile,readdir,unlink,rmdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..');
async function save(file,value){try{if(await readFile(file,'utf8')===value)return;}catch(error){if(error.code!=='ENOENT')throw error;}await writeFile(file,value);}
// Code-native artwork; no font, remote artwork or bitmap conversion dependency.
const mark='M63 37L70 36L62 66Q61 70 64 70Q67 70 70 66L72 69Q66 78 60 77Q55 77 54 72Q48 77 42 77Q34 77 34 67Q34 54 42 44Q49 35 58 35Q62 35 63 37ZM60 43Q59 40 56 40Q50 40 45 50Q41 58 41 67Q41 72 45 72Q49 72 54 67Z';
const badges={buyer:'M62 65H72V74H62ZM64 65V63A3 3 0 0 1 70 63V65',seller:'M61 65H73L72 61H62ZM62 66V74H72V66M65 74V69H69V74'};
for(const role of ['buyer','seller']){
 const res=join(root,role,'android/app/src/main/res'),accent=role==='buyer'?'#C6F76C':'#F0D576';
 const vector=(mono=false)=>`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><group android:scaleX="0.86" android:scaleY="0.86" android:translateY="-2"><path android:fillColor="${mono?'#FFFFFF':accent}" android:fillType="evenOdd" android:pathData="${mark}"/></group><path android:fillColor="#00000000" android:strokeColor="${mono?'#FFFFFF':accent}" android:strokeWidth="2" android:strokeLineJoin="round" android:pathData="${badges[role]}"/></vector>
`;
 await mkdir(join(res,'mipmap-anydpi'),{recursive:true});
 await save(join(res,'drawable/agentibe_mark.xml'),vector());await save(join(res,'drawable/agentibe_monochrome.xml'),vector(true));
 for(const name of ['ic_launcher','ic_launcher_round'])await save(join(res,'mipmap-anydpi',name+'.xml'),'<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@drawable/agentibe_mark"/><monochrome android:drawable="@drawable/agentibe_monochrome"/></adaptive-icon>\n');
 await save(join(res,'values/ic_launcher_background.xml'),'<resources><color name="ic_launcher_background">#073C31</color></resources>\n');
 // Remove only named obsolete template artwork, under this role's resource root.
 for(const folder of await readdir(res,{withFileTypes:true})){
  if(!folder.isDirectory())continue;const dir=join(res,folder.name);
  for(const file of await readdir(dir)){if((/^mipmap-(?:mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi)$/.test(folder.name)&&/^ic_launcher(?:_foreground|_round)?\.png$/.test(file))||(/^drawable(?:-.*)?$/.test(folder.name)&&file==='splash.png')||(folder.name==='drawable-v24'&&file==='ic_launcher_foreground.xml')||(folder.name==='drawable'&&file==='ic_launcher_background.xml')||(folder.name==='mipmap-anydpi-v26'&&/^ic_launcher(?:_round)?\.xml$/.test(file)))await unlink(join(dir,file));}
  if(!(await readdir(dir)).length)await rmdir(dir);
 }
 await mkdir(join(root,'artwork'),{recursive:true});
 await save(join(root,'artwork',role+'-icon.svg'),`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 108 108"><rect width="108" height="108" fill="#073C31"/><g transform="translate(0 -2) scale(.86)"><path fill="${accent}" fill-rule="evenodd" d="${mark}"/></g><path fill="none" stroke="${accent}" stroke-width="2" stroke-linejoin="round" d="${badges[role]}"/></svg>
`);
 console.log('Generated adaptive, round, monochrome and store-source icons: '+role);
}
