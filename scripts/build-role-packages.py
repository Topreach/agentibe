from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import shutil
ROOT = Path(__file__).resolve().parent.parent
DIST = (ROOT / 'extensions' / 'dist').resolve()
DOWNLOADS = ROOT / 'public' / 'downloads'
for browser in ['chrome', 'firefox']:
    for role in ['buyer', 'seller']:
        source = ROOT / 'extensions' / role
        target = (DIST / browser / role).resolve()
        if not target.is_relative_to(DIST) or target == DIST:
            raise RuntimeError('Invalid extension build destination')
        if target.exists():
            shutil.rmtree(target)
        target.mkdir(parents=True)
        manifest = json.loads((source / 'manifest.json').read_text(encoding='utf-8'))
        if browser == 'firefox':
            manifest['browser_specific_settings'] = {'gecko': {
                'id': f'agentibe-{role}@agentibe.com', 'strict_min_version': '142.0',
                'data_collection_permissions': {'required': ['searchTerms'] if role == 'buyer' else ['authenticationInfo', 'personallyIdentifyingInfo', 'personalCommunications']}
            }}
            if role == 'seller':
                manifest['background'] = {'scripts': ['background.js']}
        (target / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
        for name in ['popup.html', 'popup.css', 'popup.js'] + (['background.js'] if role == 'seller' else []):
            shutil.copyfile(source / name, target / name)
        shutil.copytree(source / 'icons', target / 'icons')
        package = DOWNLOADS / f'agentibe-{role}-{browser}-extension.zip'
        with ZipFile(package, 'w', ZIP_DEFLATED) as archive:
            for path in sorted(target.rglob('*')):
                if path.is_file():
                    archive.write(path, path.relative_to(target).as_posix())
        if browser == 'chrome':
            shutil.copyfile(package, DOWNLOADS / f'agentibe-{role}-extension.zip')
print('Built Buyer and Seller packages for Chrome/Edge and Firefox.')
