from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
names = ('README.md', 'merchant-reference.mjs', 'agentibe-referral.js', 'order-confirmation-guide.md')
with ZipFile(root / 'public/downloads/agentibe-merchant-attribution.zip', 'w', ZIP_DEFLATED) as package:
    for name in names:
        package.write(root / 'merchant-integration' / name, name)
print('Built supplier-site attribution reference package; no private runtime files included.')
