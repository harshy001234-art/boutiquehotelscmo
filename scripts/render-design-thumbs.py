# Re-renders public/thumbs/*.webp (the landing-page design strip) from the live components.
# Needs: a running `next start -p 3100`, Playwright, Pillow, and @fontsource fonts in /tmp/fonts (see all.css builder in git history).
from playwright.sync_api import sync_playwright
from PIL import Image
import io, os
CSS=open('/tmp/fonts/all.css').read()
def route(r):
    u=r.request.url
    if 'fonts.googleapis.com' in u: return r.fulfill(status=200, content_type='text/css', body=CSS)
    if 'localfonts.test' in u:
        rel=u.split('localfonts.test/')[1]
        path='/tmp/fonts/node_modules/@fontsource/'+rel
        return r.fulfill(status=200, content_type='font/woff2', body=open(path,'rb').read()) if os.path.exists(path) else r.fulfill(status=404)
    if 'fonts.gstatic.com' in u: return r.fulfill(status=404)
    return r.continue_()
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":1600,"height":1000}, device_scale_factor=2); pg=ctx.new_page()
    pg.route("**/*", route)
    pg.goto("http://localhost:3100/"); pg.wait_for_timeout(1500)
    pg.add_style_tag(content=".marquee{animation:none!important;transform:none!important}.marquee-mask{-webkit-mask-image:none!important;mask-image:none!important}")
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(1500)
    print("fonts:", pg.evaluate("[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).filter((v,i,a)=>a.indexOf(v)===i).length"))
    btns=pg.locator("#designs .marquee [data-template]")
    seen=set()
    for i in range(btns.count()):
        el=btns.nth(i); tid=el.get_attribute("data-template")
        if tid in seen: continue
        seen.add(tid)
        el.scroll_into_view_if_needed()
        box=el.locator("> span").first
        png=box.screenshot(omit_background=True)
        im=Image.open(io.BytesIO(png)).convert("RGB")
        im.save(f"public/thumbs/{tid}.webp","WEBP",quality=80,method=6)
        print(tid, im.size, os.path.getsize(f"public/thumbs/{tid}.webp"))
    b.close()
