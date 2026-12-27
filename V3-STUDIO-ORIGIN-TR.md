# Quizoo Studio — ayrı origin sürüm adayı

**Durum: HOLD / yalnızca izole hazırlık.** Üretim DNS, Supabase OAuth, veritabanı veya canlı Quizoo Pages değişmedi. Eski editör ve aynı-origin Studio yolu korunuyor.

## Davranış ve güvenlik

- Ana Pages: `VITE_QUIZ_STUDIO_APP` etkinliği reddedilir; bağımsız uygulama yalnızca ayrı paket olarak derlenir. Quizoo oyuncu/oda katılım rotaları aynen ana sitede kalır.
- Studio bağımsız paket: `VITE_QUIZ_STUDIO_APP=true` ve `VITE_QUIZ_STUDIO=true`; kök `/#/quiz-studio/home` olur. Oyuncu/katılma ve practice rotaları Studio ana sayfasına döner; yetkili kullanıcı oda açma ve rapor ekranlarına erişebilir.
- Google PKCE dönüşü uygulamanın kendi origin'inden türetilir. Cookie/token/localStorage başka host'a kopyalanmaz. Studio oturumu aynı Supabase projesine düzenli girişle açılmalıdır; bağımsız tarayıcı origin'leri arasında taslak ve oturum otomatik taşınmaz.
- Native Quizoo JSON v1 ve Foundation JSON v1 dosyaları doğrulanır, kullanıcı onayı ile yalnızca yerel yeni taslak olarak alınır. Quiz ID/owner kabul edilmez; sunucuya yazmak için açık Kaydet gerekir. Görsel HTTPS, açıklama, bonus ve kaynak referansı korunur; kaynak etiketi/URL'si yetkili katalogdan tekrar oluşturulur.
- Yerel taslak aktarımı dosya ile açık kullanıcı eylemi gerektirir. Oturumlar ve taslaklar origin'ler arasında bağımsızdır. Studio'da yeni giriş ayrı PKCE işlemi, kaynak Quizoo sekmesindeki oturuma/draft'a dokunmaz.

## Sınama

- Chromium: iki farklı loopback origin, aynı tarayıcı context; kaynaktan native dosya export, farklı origine ayrı PKCE (synthetic), hedefte ilk açılışta token/draft yok. Açık import ile yeni draft, save'e dek sunucuda kayıt yok, kaynak draft değişmedi. Oyuncu rotası kapalı, resmi dönüş bağlantısı doğru.
- Same-origin Stage1: 43 Node, 12 Chromium Studio, 20 V3 ve 12 P1 regresyon; PostgreSQL uyumlu PGlite üzerinde tüm V3 migration zincirinde owner RLS/RPC doğrulaması. Live Google/OAuth ve farklı gerçek cihazlar hâlâ sınanmadı.

## Paketleme ve yayın kapıları

`npm run build:studio` yalnızca üç açık hedefi kabul eder. `QUIZOO_STUDIO_BUILD_TARGET=local` izole 127.0.0.1 URL ister; `staging` izole HTTPS backend ister ve mevcut production backend reddedilir. `production` mevcut yetkili public backend origin'i ister. `QUIZOO_URL` ve `QUIZOO_PUBLISHABLE_KEY` env ile verilir; service-role, secret veya .env çıktı paketinde kabul edilmez.
`dist-studio/` yalnızca site statik dosyalarıdır; Vite base `./`, hash router. Build, özel klasör/map/sql ve symlink reddeder, her asset için 25 MiB ve 20,000 dosya sınırı doğrular. `.test-output/studio-asset-manifest.json` her dosya hash/boyut ve paket SHA256 kaydını tutar. Manifest, yerel kaynak repoda üretilir; yayın içeriği değildir.
`deploy/studio/` içindeki ayrı private npm projesi resmi Cloudflare cf CLI 1.0.0 kilitli; `npm ci --ignore-scripts`, ardından `npm run dry-run` yalnızca doğrulama için. `cloudflare.config.ts` staging Worker için custom domain belirtmez. Üretim config'i yalnızca explicit hedef ve reviewed approval env gerektirir; staging/prod manifest backend eşleşmeli. Yanlış hedef derlemesini reddeder. Worker kodu veya ücretli compute yok; yalnız statik assets, notFoundHandling none. _headers çerçevelemeyi, referrer'ı, gereksiz tarayıcı izinlerini kısıtlar.

**Gerçek staging öncesi:** ayrı test Supabase projesi/doğrulanmış backend, migration parity ve sentetik iki owner hesabıyla gerçek RPC izin testi. Tam HTTPS staging origin ve tam OAuth redirect allowlist (wildcard yok). Gerçek Google giriş/çıkış/yeniden giriş ve telefon testleri, ilk source/target oturum izolasyonu, açık draft export/import, save/host/report.
**Üretim öncesi:** kökte inceleme; DNS çakışması olmadığını doğrula; exact domain `studio.quizoo.sezarlabs.com`, Worker custom domain sertifikası, yalnız `https://studio.quizoo.sezarlabs.com/` Supabase redirect allowlist (existing Quizoo callback aynen korunur). RLS ve doğru project kanıtı; no wildcard, no token bridge. Main app aynı-origin Studio ve eski editor fallback açık tutulur. Üretimden önce fiziksel mobil/Google testi.
**Geri alma:** bağımsız host Worker önceki güvenilir statik sürüme döndürülür veya custom route kaldırılır; sadece eklenmiş exact Studio redirect callback kaldırılır; mevcut Quizoo Pages, DNS veya login callback değiştirilmez. Bağımsız Studio tarayıcı taslakları silinmez; native export ve aynı-origin editör fallback saklanır. Quizoo'dan editör çıkarımı ancak gerçek E2E erişim ve migration doğrulaması sonrası ayrı onaylı değişikliktir.

Resmi kaynaklar: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ ; https://developers.cloudflare.com/cf/projects/ ; https://developers.cloudflare.com/cf/projects/cloudflare-config/ ; https://developers.cloudflare.com/workers/static-assets/headers/ ; https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/ .
## Nihai paket kanıtı (yerel, üretime gönderilmedi)

- Sürüm adayı üretim paketi, mevcut canlı Quizoo'nun tarayıcıya açık publishable yapılandırması doğrulanarak oluşturuldu; anahtar ekrana, loga veya repoya yazılmadı. Yalnız tarayıcı için public publishable config, service-role/secret yok.
- Komut: `QUIZOO_STUDIO_BUILD_TARGET=production`, `QUIZOO_URL=<approved exact public backend origin>`, `QUIZOO_PUBLISHABLE_KEY=<public browser key>`, `npm run build:studio`. Env değerleri yalnızca build process'inde. Vite index title/meta Studio olarak paketlenir.
- Manifest: 161 statik dosya; 29,440,909 bayt; en büyük 3,403,528 bayt. SHA256 asset set `3799ed27d3ea04e547fa0b4cc7a86be11a95c301691aa01fd156555c842040b6`. Dosya isimleri, MIME tipleri ve SHA256 manifestte. Root `dist-studio/`, relative base; auth callback exact root `https://studio.quizoo.sezarlabs.com/`.
- CSP: sadece self script, yalnız exact backend HTTPS/WSS connect; inline style mevcut editor/KaTeX için; HTTPS img-src kullanıcı soru görselleri için (arbitrary script/connect değil), font/media sınırlı. Frame, referrer, base, object, kamera/mikrofon/konum/payment kısıtlı. Cross-origin root Chromium sentetik PKCE + native backup import/save CSP violation 0.
- cf CLI 1.0.0 (lokal nested, package-lock): staging synthetic ve production dry-run başarılı. Production dry-run aynen asset hash-set doğruladı, traffic change yok, upload 0, bindings yok. Auth whoami: authenticated:false, Not logged in. Login veya deploy yapılmadı. Gerçek yayın HOLD.
- 45/45 Node testi başarılı. Stage2 root-path CSP ve doğrudan ayrı origin Chromium senaryosu 1/1 başarılı.
