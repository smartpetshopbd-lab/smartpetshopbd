"""Product background removal for posters (runs in GitHub Actions).
   python3 scripts/cut.py IN OUT.png            -> one picture
   python3 scripts/cut.py --shop [--max N]      -> cut every in-stock product that has no saved cut-out yet and send it to the shop
Uses rembg with the BiRefNet model (much cleaner edges than the in-browser model); the PNG is trimmed and kept at <=1200px."""
import io, json, os, sys, time, base64, urllib.request
from PIL import Image

SITE = os.environ.get('SITE', 'https://smartpetshopbd.pages.dev')
MODEL = os.environ.get('CUT_MODEL', 'birefnet-general-lite')
_sess = None

def session():
    global _sess
    if _sess is None:
        from rembg import new_session
        _sess = new_session(MODEL)
    return _sess

def cut_image(im):
    from rembg import remove
    im = im.convert('RGB')
    k = min(1.0, 1400 / max(im.size))
    if k < 1: im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = remove(im, session=session(), post_process_mask=True)
    a = out.getchannel('A')
    # drop faint haze, keep a smooth edge
    a = a.point(lambda v: 0 if v < 20 else 255 if v > 235 else int((v - 20) * 255 / 215))
    out.putalpha(a)
    box = a.point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box: return None
    out = out.crop(box)
    area = sum(a.crop(box).histogram()[129:])
    if area < 0.03 * im.width * im.height: return None  # nearly empty: model found nothing
    k = min(1.0, 1200 / max(out.size))
    if k < 1: out = out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)
    return out

def png_b64(im):
    b = io.BytesIO(); im.save(b, 'PNG', optimize=False); return base64.b64encode(b.getvalue()).decode()

def oidc():
    u, t = os.environ.get('ACTIONS_ID_TOKEN_REQUEST_URL'), os.environ.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')
    if not u or not t: raise SystemExit('OIDC token not available (needs permissions: id-token: write)')
    r = urllib.request.Request(u + '&audience=spsb-robot', headers={'Authorization': 'Bearer ' + t})
    return json.load(urllib.request.urlopen(r))['value']

def call(tok, method, body=None):
    r = urllib.request.Request(SITE + '/api/robot/cuts', method=method, data=json.dumps(body).encode() if body else None,
                               headers={'Authorization': 'Bearer ' + tok, 'content-type': 'application/json', 'user-agent': 'spsb-robot'})
    return json.load(urllib.request.urlopen(r, timeout=120))

def fetch(url):
    r = urllib.request.Request(url if url.startswith('http') else SITE + url, headers={'user-agent': 'spsb-robot'})
    return Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=60).read()))

if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] != '--shop':
        res = cut_image(Image.open(sys.argv[1]))
        if not res: sys.exit(2)
        res.save(sys.argv[2]); sys.exit(0)
    mx = int(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 400
    tok = oidc(); todo = call(tok, 'GET').get('todo', [])[:mx]
    print(f'{len(todo)} products need a cut-out')
    done = 0; t0 = time.time()
    for it in todo:
        if time.time() - t0 > 100 * 60: tok = oidc(); t0 = time.time()
        try:
            res = cut_image(fetch(it['url']))
            if not res: print('skip (empty)', it['pid']); continue
            call(tok, 'POST', {'pid': it['pid'], 'src': it['src'], 'png': png_b64(res)}); done += 1
            print('ok', it['pid'])
        except Exception as e:
            print('fail', it['pid'], e)
    print('saved', done)
