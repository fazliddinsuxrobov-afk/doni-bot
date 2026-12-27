# список записей -> sound.js, времена слов -> voice.js
import os, re, json
G=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/'; L=sorted(os.listdir(G+'snd'), key=lambda f: re.sub(r'\d+', lambda m: m[0].zfill(3), f)); L=[f for f in L if f.endswith('.mp3')]
s=open(G+'sound.js').read(); rows=[]; cur='  '
for f in L:
    q=f"'{f}', "
    if len(cur+q)>170: rows.append(cur.rstrip()); cur='  '
    cur+=q
rows.append(cur.rstrip()); s=re.sub(r"export const FILES = \[.*?\];", lambda m:'export const FILES = [\n'+'\n'.join(rows)+'\n];', s, count=1, flags=re.S); open(G+'sound.js','w').write(s)
p=os.path.dirname(os.path.abspath(__file__)) + '/ti.json'
if os.path.exists(p):
    T=json.load(open(p)); out={}
    for n,t in T.items():
        if n.startswith(('tape','read','final')):  # пропуски заполняем по соседям
            for i,v in enumerate(t):
                if v is None: a=next((t[j] for j in range(i-1,-1,-1) if t[j] is not None),0); b=next(((t[j],j) for j in range(i+1,len(t)) if t[j] is not None),(a+.3,i+1)); t[i]=round(a+(b[0]-a)/(b[1]-i+1),2)
            out[n]=t
    open(G+'voice.js','w').write('// Когда в записи начинается каждое слово, секунды. Собрано вместе с озвучкой.\nexport const TIMES = {\n'+''.join(f'  {n}: {json.dumps(t)},\n' for n,t in out.items())+'};\n')
print(len(L),'записей')
