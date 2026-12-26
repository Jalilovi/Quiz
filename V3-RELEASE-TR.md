# Quizoo V3 • Yarışma geçiş adayı

Bu bir yerel inceleme adayıdır. Otomatik migration dizini dışında tutulur. Canlı şema incelenmedi, yayın yapılmadı. Ana dal 61a19f2. İstemci tasarımı ve 75/IP sınırı değişmedi.

## Sıra ve durma koşulları

1. Yalnız yetkili staging ortamında önce 20261208000100, 20261208000200, 20261208000300, 20261223110700 geçmişini doğrula. Mevcut projede geçmişi yeniden oynatma. Boş prova dışında scripts/local-sql dosyalarını uygulama.
2. Önce aşağıdaki salt okunur envanteri, repo temelinden kurulan ortamla karşılaştır. Özellikle fonksiyon gövdesi farkları, varsayılanlar, sahip/GRANT, sağlayıcı kimliği alanları, tetikleyiciler, Realtime sürümü, mesaj bölüm tabloları ve şema sahipliğini incele. Beklenmeyen farkta dur. Önceden kurulu pilot ancak bilinen şema ve yetkilerle desteklenir. Önceki iptali zaten pending durumuna dönüşmüş başvurular otomatik tespit edilemez. Yetkili yönetici kontrolünden önce Google kapısını açma.
3. Yedek ve geri yükleme provası, boş bakım aralığı ve inceleme onayından sonra yalnız scripts/release-sql/20261226000100_competition_v3.sql dosyasını tek işlem olarak bir kez uygula. Advisory lock ve 2 s kilit, ifade başına 15 s zaman aşımı vardır. ALTER TABLE kısa süreli özel kilit alır. Kesintisizlik garantisi yoktur. Hata durumunda işlemi geri al ve kök nedeni incele. Realtime RLS kapalıysa veya messages üzerinde herhangi bir politika varsa aday durur. Mevcut politikaları silme.
4. Dört sunucu anahtarı başlangıçta kapalı. Eski quiz_open ve quiz_open_timed parametreleri korunur. quiz_open_timed_v2(uuid,text,text) yalnız yeni odayı revision 2 yapar. Eski legacy ve revision 1 puanları yeniden hesaplanmaz. Eski istemciyi legacy odada dene. Zamanlı oda PIN'ini eski sekmelerle paylaşma, eski istemci intermission ekranını tanımayabilir.
5. Staging operatörü quiz_private.rollout_v3 tek satırında sadece onaylanan alanları sırayla açar. google_hosts için doğrulanmış Google kimliği ve aynı doğrulanmış e-posta gerekir. E-posta hesabı tek başına yeterli değildir. Öğretmen/admin rolü korunur. timed yeni zamanlı odalar içindir. rival kişisel sıra farkını, broadcast özel bildirimleri açar. İstemcide VITE_QUIZ_V3 ile ilgili VITE_VERIFIED_HOSTS, VITE_TIMED_ROOMS, VITE_RIVAL, VITE_STREAK, VITE_PRIVATE_ROOM_FEED bayraklarını eşleştir. Sunucu iznini önce test et. Kanal erişimi üyelik gerektirir. Yeni istemci özel bağlantı kesildiğinde RPC ile devam eder. Mesaj puan veya yanıt taşımaz.
6. Yayından önce gerçek Google OAuth yönlendirmesi, üye olmayan dinleyici ve istemciden sahte yayın reddi, rol iptali sonrası yeniden abonelik, önbellekteki açık soket, eski istemci ve okul ağında aynı IP'den kontrollü prova gerekir. JWT ve açık kanal izinlerinin anlık iptali garanti edilmez. RPC yetkiyi yeniden denetler. Gönderim hatası yakalanır ancak tüm işlemi iptal eden zaman aşımı veya bağlantı kaybı için garanti yoktur. Ayrı onay olmadan üretime geçme.

```sql
begin read only;
select p.oid::regprocedure, p.proowner::regrole, p.prosecdef, p.proconfig, p.proacl,
       md5(pg_get_functiondef(p.oid)) as definition_fingerprint
from pg_proc p join pg_namespace n on p.pronamespace=n.oid
where p.prokind='f' and (n.nspname='quiz_private' or (n.nspname='public' and p.proname like 'quiz_%')
 or (n.nspname='realtime' and p.proname in ('topic','send'))) order by 1;
select table_schema,table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='quiz_private'
 or (table_schema='auth' and table_name in ('users','identities')) order by 1,2,3;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='realtime' or tablename='quiz_room_feed';
select relname,relrowsecurity,relacl from pg_class where relnamespace='realtime'::regnamespace;
select tgrelid::regclass,tgname,tgenabled from pg_trigger where not tgisinternal
 and tgrelid in ('public.quiz_room_feed'::regclass,'quiz_private.applications'::regclass);
rollback;
```

## İleri yönlü geri alma

scripts/release-sql/disable-new.sql dört anahtarı kapatır ve tekrar uygulanabilir. İşlemden önce başlayan açılışlar tamamlanabilir. Sonrasında yeni pilot ve zamanlı oda isteklerinin reddini kontrol et. Öğretmenler eski odaları açabilir. Mevcut V3 sekmelerini açık tut, oda sahiplerinin sonuçlara kadar ilerlemesini RPC ile doğrula. Google bağlantısı kaldırılmış veya yetkisi iptal edilmiş kullanıcıya bu istisna uygulanmaz. Oyunlar bitince eski istemciye dön. Puanları, oda verilerini ve sütunları koru. local-sql altındaki yıkıcı rollback betiklerini kullanma.

## Yerel kanıt

- Birim ve SQL testleri 30/30. tests/release.test.mjs iki ayrı PGlite kurulumunda aktif V2 ve revision 1 yükseltmesini, politika çakışmasında durmayı, yetkileri, kimlik kaldırma ve iptal sonrası yeniden başvuruyu, erken/geç/yanlış konum ve yinelenen yanıtı, gizliliği, iki kez kapatmayı ve mevcut odanın tamamlanmasını sınar.
- Vite prova derlemesi geçti. Ayrı Docker projesi quizoo-v3-rehearsal-20261226, yalnız 56321/56322/56324/56325. Gerçek yerel GoTrue, PostgREST, Realtime ve 390 px Chromium kullanıldı. Google kimliği sentetik. 25/50/75 yük testi bu sürümle tekrarlanmadı. Önceki sonuçlar V3-HTTP-TR.md dosyasındadır.
- Son koşuda 2 yanıt, 975 + 869 = 1844 puan, 21 RPC okuması, 3 WebSocket yükseltmesi, 0 tarayıcı uygulama hatası. Oda dışı kullanıcı RPC ve özel kanalda reddedildi. Gerçek özel mesaj alındı. Soket kesintisi ve realtime.send bulunamadığında ilerleme, polling ve tekrar katılım başarılıydı. Kapatma sonrası dört anahtar false, veritabanında 2 yanıt ve 1844 puan kaldı. Geçici konteynerler ve ağ kaldırıldı.

## Yerel tekrar

Proje kökünde yalnız temiz test ortamı ve önbellekteki bağımlılıklarla çalıştır. V2'ye bağlanma. Prova betiği sadece etiketli geçici V3 kümesinde sentetik kimlik üretir ve bildirim arızası yaratır.

```powershell
node --test tests/*.test.js tests/*.test.mjs
$env:VITE_QUIZ_V3='true'; $env:VITE_VERIFIED_HOSTS='true'; $env:VITE_TIMED_ROOMS='true'
$env:VITE_STREAK='true'; $env:VITE_RIVAL='true'; $env:VITE_ARENA_C='true'; $env:VITE_PRIVATE_ROOM_FEED='true'
$env:QUIZOO_URL='http://127.0.0.1:43897'; $env:QUIZOO_PUBLISHABLE_KEY='sb_publishable_quizoo_disposable'
node node_modules/vite/bin/vite.js build --outDir ../.test-output/browser-real-dist | Select-Object -Last 2
if($LASTEXITCODE){exit 1}
node scripts/rehearsal-stack.mjs start --base-only
if($LASTEXITCODE){exit 1}
try {
@'
import {sql,verify} from './scripts/rehearsal-stack.mjs'
import {readFileSync} from 'node:fs'
verify()
sql(readFileSync('scripts/release-sql/20261226000100_competition_v3.sql','utf8'))
console.log(sql('select google_hosts,timed,rival,broadcast from quiz_private.rollout_v3'))
'@ | node --input-type=module
if($LASTEXITCODE){exit 1}
$env:QUIZ_CHROMIUM="$HOME/AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe"
node scripts/rehearsal-browser.mjs --release
if($LASTEXITCODE){exit 1}
@'
import {sql} from './scripts/rehearsal-stack.mjs'
import {readFileSync} from 'node:fs'
sql(readFileSync('scripts/release-sql/disable-new.sql','utf8'))
console.log(sql('select google_hosts,timed,rival,broadcast from quiz_private.rollout_v3;select count(*),sum(award) from quiz_private.answers;'))
'@ | node --input-type=module
} finally {node scripts/rehearsal-stack.mjs stop}
```
