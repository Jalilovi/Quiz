from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit,unquote
import sys
site=Path(sys.argv[1] if len(sys.argv)>1 else 'site').resolve()
def local(route):
 u=urlsplit(route.request.url)
 f=(site/unquote(u.path.lstrip('/') or 'index.html')).resolve()
 if u.netloc=='127.0.0.1:42991' and f.is_relative_to(site) and f.is_file():
  route.fulfill(path=str(f))
 else:route.abort()
with sync_playwright() as a:
 b=a.chromium.launch(headless=True)
 for w,h,mob in [(1366,820,False),(390,844,True)]:
  p=b.new_page(viewport={"width":w,"height":h},is_mobile=mob,has_touch=mob,service_workers="block",locale="tr-TR")
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.route("**/*",local)
  p.route_web_socket("**/*",lambda ws:ws.close())
  for name in ['','login','practice']:
   p.goto('http://127.0.0.1:42991/#/'+name)
   p.evaluate("document.fonts.ready");p.wait_for_timeout(800)
   print(w,name,p.locator("body").inner_text()[:240],errors)
   assert p.locator('body').inner_text() and not errors
   p.screenshot(path=f"../baseline-{name}{w}.png")
 b.close()
