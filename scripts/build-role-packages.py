from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
ROOT=Path(__file__).resolve().parent.parent
if not (ROOT/'extensions/buyer/manifest.json').is_file():ROOT=Path('C:/Users/DELL/Agentify-VSCode')
for role in ['buyer','seller']:
 folder=ROOT/'extensions'/role
 with ZipFile(ROOT/'public/downloads'/f'agentibe-{role}-extension.zip','w',ZIP_DEFLATED)as archive:
  for path in sorted(folder.rglob('*')):
   if path.is_file():archive.write(path,path.relative_to(folder).as_posix())
print('Built separate Agentibe Buyer Bot and Agentibe Seller Bot extension downloads.')
