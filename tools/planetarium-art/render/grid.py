import sys; from PIL import Image
L = [Image.open(p).convert('RGB') for p in sys.argv[3:]]; w = int(sys.argv[2]); L = [i.resize((w, round(i.height * w / i.width))) for i in L]; n = 2; H = max(i.height for i in L); o = Image.new('RGB', (w * n + 6, (H + 6) * ((len(L) + n - 1) // n)))
for k, i in enumerate(L): o.paste(i, ((k % n) * (w + 6), (k // n) * (H + 6)))
o.save(sys.argv[1])
