"""Network-isolated tests against the built files, including actual SDK request shapes."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit,unquote
import datetime as dt, time, json, sys, traceback, os
from base64 import urlsafe_b64encode as b64
site=Path("dist").resolve()
base='http://127.0.0.1:42991/'
room='8fbbb10d-b385-423a-b55b-900000001111'
out=Path('.test-output')
out.mkdir(exist_ok=True)
errors=[]
question=dict(text='Bir kitabın $\\frac{3}{4}$ kadarı okundu. Geriye hangi kesir kaldı?',options=['$1/4$','$1/3$','$2/3$','$3/4$'],source={'id':'demo-m2'},seconds=30)
def iso(t=0):return (dt.datetime.now(dt.timezone.utc)+dt.timedelta(seconds=t)).isoformat()
def token(data):return b64(json.dumps(data).encode()).decode().rstrip('=')
def auth(guest):
 now=int(time.time())
 user={'id':room,'aud':'authenticated','is_anonymous':guest,'role':'authenticated','app_metadata':{},'user_metadata':{}}
 access=token({'alg':'HS256','typ':'JWT'})+'.'+token(dict(sub=room,exp=now+3600,iat=now,role='authenticated'))+'.c2ltdWxhdGVk'
 return dict(access_token=access,refresh_token='example-only',expires_in=3600,expires_at=now+3600,user=user,token_type='bearer')
def fail(x):
 errors.append(str(x))
 print('ERROR',x,flush=True)
def check(x,label):
 if not x:raise AssertionError(label)
def log(*s):print(*s,flush=True)
class Browser:
 def __init__(self,b,w=1366,mode='anon',record=None,reduce=False,webgl=True):
  record=record if os.getenv('QUIZOO_VIDEO')=='1' else None
  self.name=record
  self.role=mode
  self.pin=None
  self.profile=dict(name='Deniz',avatar='book',frame='plain')
  self.fixture=dict(phase='lobby',position=0,title='Kesirler',total=1,scoreVersion=2,pin='123456',roster=[])
  self.history=[]
  self.w=w
  h=844 if w<600 else 820
  size=dict(width=w,height=h)
  opts=dict(viewport=size,device_scale_factor=1,is_mobile=w<600,has_touch=w<600,service_workers='block',reduced_motion='reduce' if reduce else 'no-preference')
  if record:opts.update(record_video_dir=str(out),record_video_size=size)
  self.ctx=b.new_context(**opts)
  p=self.p=self.ctx.new_page()
  p.set_default_timeout(15000)
  p.on('pageerror',fail)
  p.on('console',lambda e:fail(e.text[:220]) if e.type=='error' else None)
  p.route('**/*',self.route)
  p.route_web_socket('**/*',lambda ws:None)
  p.add_init_script("""localStorage.setItem("quiz-language","tr")
  window.contexts=new Set()
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    if(type==='webgl2'){window.contexts.add(this);if(!WEBGL_ALLOWED)return null}
    return get.call(this,type,...args)
  }""".replace('WEBGL_ALLOWED',json.dumps(webgl)))
  if mode!='anon':p.add_init_script('localStorage.setItem("sb-127-auth-token",JSON.stringify('+json.dumps(auth(mode=='guest'))+'))')
 def route(self,r):
  req=r.request
  u=urlsplit(req.url)
  f=(site/unquote(u.path.lstrip('/') or 'index.html')).resolve()
  if u.netloc=='127.0.0.1:42991' and f.is_relative_to(site) and f.is_file():
   return r.fulfill(path=str(f))
  if u.netloc!='127.0.0.1:54321':
   fail('external request '+u.netloc+u.path)
   return r.abort()
  k=u.path.split('/')[-1].removeprefix('quiz_')
  headers={'Access-Control-Allow-Origin':base[:-1],'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Content-Type':'application/json'}
  if req.method=='OPTIONS':return r.fulfill(status=204,headers=headers)
  d=req.post_data_json or {}
  self.history.append(k)
  res=None
  if k=='signup':res=auth(True)
  elif k=='token':res=auth(False)
  elif k=='user':res=auth(False)['user']
  elif k=='settings':res={'external':{'google':False}}
  elif k=='pin':self.pin=d['room_pin'];res=self.pin=='123456'
  elif k=='join':
   check(d['room_pin']==self.pin,'pin')
   self.fixture.update(avatar=d['icon'],name=d['display_name'],frame='plain')
   res=room
  elif k=='save_profile':
   self.profile=dict(name=d['display_name'],avatar=d['icon'],frame=d['avatar_frame'])
  elif k=='me':res=dict(profile=self.profile,role='teacher' if self.role=='teacher' else None)
  elif k=='my_history':res=[dict(title='Kesirler',score=85,total=8,scoreVersion=2,created_at=iso())]
  elif k=='catalog':res=[dict(id='demo-m2',language='tr',languages=['tr','az','ka'],grade=6,subject='math',difficulty='normal',topic='fractions')]
  elif k=='bank_items':res=[question]
  elif k=='practice_answer':res=dict(correct=0,explanation='1 − 3/4 = 1/4')
  elif k=='teacher':res=dict(quizzes=[dict(id=room,title='Kesirler',questions=[dict(question,correct=0)])],rooms=[dict(id=room,title='Kesirler',phase=self.fixture['phase'],pin='123456')])
  elif k in ['student_room','host_room']:res=dict(self.fixture,serverTime=iso())
  elif k=='answer':self.fixture['choice']=res=d['selected']
  elif k=='room_analysis':res=dict(people=[],questions=[dict(text=question['text'],correct=2,wrong=1,blank=0,position=1,choices=[2,1,0,0],averageMs=4460)])
  elif k=='advance':self.start()
  elif k=='open':res=room
  elif k=='save':res=room
  else:fail('unhandled local API '+k)
  r.fulfill(body=json.dumps(res),status=200,headers=headers)
 def start(self):
  self.fixture.update(position=1,phase='question',starts=iso(3),ends=iso(33),question=question,choice=None)
 def finish(self):
  self.fixture.update(phase='finished',score=0,review=[dict(question=question,correct=0,choice=1)],report=[dict(question,correct=0,wrong=1,counts=[2,1,0,0],blank=0,position=1)])
 def goto(self,url=''):
  self.p.goto(base+'#/'+url)
  self.p.wait_for_selector('#view > *')
 def snap(self,name,ms=420):
  p=self.p
  p.evaluate("document.fonts.ready")
  p.wait_for_timeout(ms)
  p.screenshot(path=out/(name+'.png'),full_page=True)
  vals=p.evaluate('[document.documentElement.scrollWidth,innerWidth,window.contexts.size]')
  log(name,*vals)
  check(vals[0]<=self.w+1 and vals[1]<=self.w+1,'overflow '+name)
  check(vals[2]<=1,'context leak')
 def click(self,s):self.p.locator(s).first.click()
 def wait(self,s):self.p.wait_for_selector(s)
 def close(self):
  video=self.p.video
  self.ctx.close()
  if self.name:video.save_as(out/(self.name+'.webm'));video.delete()
def home(b,w):
 t=Browser(b,w)
 p=t.p
 t.goto()
 t.wait('.lead-actor [data-ready]')
 t.snap('home'+str(w))
 t.click('.language-menu summary');t.click('[data-language=ka]')
 t.click('[data-action=theme]')
 t.snap('georgian'+str(w))
 check(p.locator('html').get_attribute('lang')=='ka','switch language')
 check(p.locator('html').get_attribute('data-theme')=='dark','theme')
 t.click('.language-menu summary');t.click('[data-language=az]')
 t.click('.sound-menu summary')
 t.snap('sound'+str(w))
 p.keyboard.press('Escape')
 t.goto("login")
 t.snap('login'+str(w))
 t.click('[data-action=google]')
 t.wait('#notice:not(:empty)')
 p.fill('[name=email]','demo@example.invalid');p.fill('[name=password]','example-only')
 t.click('form[data-form=login] button')
 t.wait('.desk')
 t.snap('student'+str(w))
 t.close()
def profile(b,w):
 t=Browser(b,w,'student','selection' if w>700 else None)
 p=t.p
 t.goto('profile')
 t.wait('.avatar-card[aria-checked=true] [data-ready]')
 for n in (['book','calculator','pen','eraser','globe','lamp']):
  if n!='book':t.click('[data-avatar-step="1"]')
  t.wait('[data-avatar-choice='+n+'][aria-checked=true] [data-ready]')
  t.snap('cast-'+str(w)+'-'+n,900)
  p.wait_for_timeout(450)
  check(p.locator('[data-ready] canvas').count()==1,'active model')
  t.click('.character-identity .primary')
  t.wait('.desk')
  t.goto('profile')
  t.wait('[data-avatar-choice='+n+'][aria-checked=true] [data-ready]')
  check(t.profile['avatar']==n,'stored avatar')
 t.click('[data-frame-choice=aurora]')
 p.fill('[name=name]','Deniz')
 t.click('.character-identity .primary')
 t.wait('.desk')
 check(t.profile['avatar']==n and t.profile['frame']=='aurora','save')
 t.goto('profile')
 p.reload()
 t.wait('[data-avatar-choice='+n+'][aria-checked=true]')
 t.snap('saved'+str(w))
 t.close()
def practice(b,w):
 t=Browser(b,w,'student')
 p=t.p
 t.goto('practice')
 p.select_option('select[name=subject]','math')
 p.select_option('select[name=grade]','6')
 t.wait('[data-action=catalog-continue]')
 t.snap('catalog'+str(w))
 t.click('[data-action=catalog-continue]')
 t.wait('.question-card')
 t.snap('practice'+str(w))
 t.click('[data-action=practice-answer][data-id="1"]')
 t.wait('[data-feedback=wrong]')
 t.snap('review'+str(w))
 t.click('[data-action=practice-next]')
 t.wait('.result-summary')
 t.snap('results'+str(w),900)
 check('sezac/public/?continuity=1#/lessons/fractions' in p.locator('a[href*="SezAc"]').get_attribute('href').lower(),'lesson')
 t.click('[data-action=practice-reset]')
 p.select_option('[name=subject]','math')
 p.select_option('[name=grade]','6')
 t.click('[data-action=catalog-continue]')
 t.click('[data-action=practice-answer][data-id="0"]')
 t.wait('[data-feedback=correct]')
 t.wait('[data-cue=win]')
 t.close()
def guest(b,w):
 t=Browser(b,w,record='guest' if w<600 else None)
 p=t.p
 t.goto()
 p.fill('#room-pin','123456')
 t.click('.pin-box button')
 t.wait('[data-form=guest]')
 t.click('[data-avatar-step="1"]')
 p.fill('[name=name]','Ada')
 t.snap('guest'+str(w))
 t.click('.character-identity .primary')
 t.wait('.waiting-lobby [data-ready]')
 t.snap('waiting'+str(w))
 t.start()
 t.wait('.countdown')
 t.snap('countdown'+str(w),100)
 t.wait('.choice')
 t.snap('live'+str(w))
 t.click('[data-action=answer][data-id="1"]')
 t.wait('[data-feedback=answered]')
 t.snap('submitted'+str(w))
 check(not p.locator('[data-feedback=correct],[data-feedback=wrong],[data-cue=win],[data-cue=reflect]').count(),'early verdict')
 check(t.history.count('answer')==1,'single submission')
 t.finish();p.evaluate("window.dispatchEvent(new Event('online'))")
 t.wait('.result-summary')
 t.snap('finished'+str(w),780)
 t.close()
def teacher(b,w):
 t=Browser(b,w,'teacher','podium' if w>700 else None)
 p=t.p
 t.goto('panel')
 t.wait('[data-action=new-quiz]')
 t.snap('teacher'+str(w))
 t.click('[data-action=new-quiz]')
 t.wait('[data-form=editor]')
 t.snap('editor'+str(w))
 t.click('[data-action=editor-add]')
 check(p.locator('[data-question]').count()==2,'quiz add')
 t.goto('create-room')
 t.wait('[data-form=room-saved]')
 t.snap('create'+str(w))
 t.fixture.update(roster=[dict(id=str(i),name=n,avatar=av,frame='plain',connected=True,rank=i+1,score=100-i*10,answered=True,currentCorrect=i!=2) for i,(n,av) in enumerate([('Ece','lamp'),('Arda','pen'),('Ada','globe')])])
 t.click('[data-form=room-saved] button')
 t.wait('.host-controls')
 t.snap('host'+str(w))
 t.click('[data-action=close-room]')
 t.wait('dialog')
 p.keyboard.press('Escape')
 t.click('[data-action=advance]')
 t.wait('.host-controls .timer')
 check(not p.locator('[data-room-metric]').count(),'no projected answer keys')
 t.finish();p.evaluate("window.dispatchEvent(new Event('online'))")
 t.wait('.podium')
 p.wait_for_function("document.querySelectorAll('.podium [data-ready]').length===3")
 t.snap('podium'+str(w),950)
 p.wait_for_timeout(1700)
 t.click('[data-action=skip-podium]')
 t.click('[data-action=show-rankings]')
 t.click('.analysis-card summary')
 t.snap('analysis'+str(w))
 t.close()
def fallback(b,w):
 for reduced,gpu in [(True,True),(False,False)]:
  t=Browser(b,w,'student',reduce=reduced,webgl=gpu)
  t.profile['avatar']='compass'
  t.goto('profile')
  t.wait('[data-avatar-choice=compass][aria-checked=true]')
  t.click('[data-avatar-step="1"]')
  t.snap('fallback-'+str(reduced))
  check(t.p.locator('canvas').count()==0,'no GPU')
  check(t.p.locator('[name=avatar]').input_value()=='book','legacy switch')
  t.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
  for case in sys.argv[1:] or ['home','profile','practice','guest','teacher','fallback']:
   name,_,width=case.partition(':')
   for w in ([int(width)] if width else [1366,390]):
    try:globals()[name](b,w)
    except Exception as err:
     fail(name+' '+str(w)+' '+str(err)[:390]);traceback.print_exc(limit=2)
     for ctx in b.contexts:
      for p in ctx.pages:
       print(p.locator('body').inner_text()[:300])
       p.screenshot(path=out/('failure-'+case.replace(':','')+str(w)+'.png'))
      ctx.close()
  b.close()
 if errors:sys.exit(1)
 print('PASS')
