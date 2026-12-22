import re,json,base64,io
from PIL import Image
R='/home/claude/ninja-juego/scripts/'
ex=open(R+'ui/examen.gd').read(); dm=open(R+'mundo/datos_mundo.gd').read()
P=re.search(r'const PREGUNTAS: = (\[.*?\n\])',ex,re.S).group(1)
P=json.loads(re.sub(r',(\s*[\]}])',r'\1',P))
def d(n): return json.loads(re.sub(r',(\s*})',r'\1',re.search(r'const '+n+r': = (\{.*?\n\})',dm,re.S).group(1)))
im=Image.open('/mnt/user-data/uploads/8f0b9e00-image.png').convert('RGB').crop((55,60,1025,1030)).resize((512,512),Image.LANCZOS)
im.save('icono.png'); b=io.BytesIO(); im.save(b,'JPEG',quality=86)
src=open('plantilla.js').read()
for k,v in dict(PREGUNTAS=P,ALDEAS=d('ALDEAS'),APODOS=d('APODOS'),BIOS=d('BIOGRAFIAS')).items():
    src=src.replace('__%s__'%k,json.dumps(v,ensure_ascii=False,indent=1 if k!='PREGUNTAS' else None))
src=src.replace('__ICONO__','data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode())
open('bot.js','w').write(src); print(len(src),len(P),[len(q[1]) for q in P])
