# Dibuja el ícono de la app: las 4 zonas (fitness, finanzas, recordatorios, sueño) llenándose como los cuadros de proteína.
# Uso: python3 herramientas/logo.py  (genera los PNG en la carpeta actual; copiarlos a public/)
from PIL import Image, ImageDraw
FONDO=(26,25,23)
Z=[(0x8e,0xa3,0xb0),(0x9a,0xae,0x95),(0xb9,0x56,0x3c),(0xd9,0xd2,0xc3)]
FILL=[1.0,0.62,0.82,0.4]
def icono(S, cont):
    im=Image.new('RGB',(S,S),FONDO); d=ImageDraw.Draw(im)
    tot=S*cont; gap=tot*0.09; lado=(tot-gap)/2; x0=(S-tot)/2; y0=(S-tot)/2; bw=max(2,round(lado*0.075))
    for i,(c,f) in enumerate(zip(Z,FILL)):
        x=x0+(i%2)*(lado+gap); y=y0+(i//2)*(lado+gap)
        d.rectangle([x,y,x+lado-1,y+lado-1],outline=c,width=bw)
        h=lado*f
        d.rectangle([x,y+lado-h,x+lado-1,y+lado-1],fill=c)
    return im
for S,cont,n in [(1024,0.62,'base'),(1024,0.5,'mask')]:
    im=icono(S,cont)
    im.save(n+'.png')
b=Image.open('base.png'); m=Image.open('mask.png')
for s in (180,192,512): b.resize((s,s),Image.LANCZOS).save(f'icono-{s}.png')
m.resize((512,512),Image.LANCZOS).save('icono-maskable-512.png')
# vista previa: como se ve en iPhone (esquinas redondeadas) sobre fondo
P=Image.new('RGB',(760,300),(60,58,54)); 
def redondo(im,s,r):
    im=im.resize((s,s),Image.LANCZOS); mk=Image.new('L',(s,s),0); ImageDraw.Draw(mk).rounded_rectangle([0,0,s-1,s-1],r,fill=255); return im,mk
x=40
for s in (180,120,60):
    im,mk=redondo(b,s,int(s*0.225)); P.paste(im,(x,(300-s)//2),mk); x+=s+40
im=m.resize((180,180),Image.LANCZOS); mk=Image.new('L',(180,180),0); ImageDraw.Draw(mk).ellipse([0,0,179,179],fill=255); P.paste(im,(x+20,60),mk)
P.save('vista-previa.png')
