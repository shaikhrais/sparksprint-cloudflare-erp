"""Render original Spark Sprint PWA vectors into optimized HD/mobile icon files."""
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image
import subprocess,json,hashlib
here=Path(__file__).resolve().parent
sources={'normal':here/'spark-icon-v1.svg','maskable':here/'spark-icon-maskable-v1.svg'}
spec={'normal':[(32,'icon-32-v1.png'),(180,'apple-touch-icon-v1.png'),(192,'icon-192-v1.png'),(512,'icon-512-v1.png'),(1024,'icon-1024-v1.png')],'maskable':[(192,'maskable-192-v1.png'),(512,'maskable-512-v1.png')]}
with TemporaryDirectory() as tmp:
 for mode,source in sources.items():
  out=Path(tmp)/(mode+'.png')
  subprocess.run(['inkscape',str(source),'--export-type=png','--export-width=1024','--export-height=1024','--export-filename='+str(out)],check=True,capture_output=True)
  with Image.open(out) as im:
   image=im.convert('RGB')
   for size,name in spec[mode]:
    image.resize((size,size),Image.Resampling.LANCZOS).quantize(colors=256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(here/name,optimize=True)
   if mode=='normal': image.resize((48,48),Image.Resampling.LANCZOS).save(here/'favicon-v1.ico',sizes=[(16,16),(32,32),(48,48)])
files=[name for entries in spec.values() for _,name in entries]+['favicon-v1.ico','spark-icon-v1.svg','spark-icon-maskable-v1.svg']
meta={}
for name in sorted(files):
 data=(here/name).read_bytes();meta[name]={'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)}
(here/'icon-manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
