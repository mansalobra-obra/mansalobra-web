import base64
F='/home/claude/mao/pdf/fonts/'
def ff(fam,w,f): return f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{base64.b64encode(open(F+f,'rb').read()).decode()}) format('woff2')}}"
css=ff('Bricolage Grotesque',700,'BricolageGrotesque-700.woff2')+ff('Bricolage Grotesque',800,'BricolageGrotesque-800.woff2')+''.join(ff('DM Sans',w,f'DMSans-{w}.woff2') for w in (400,500,700))
t=open('src.html').read().replace('/*FONTS*/',css)
open('index.html','w').write(t); print(len(t))
