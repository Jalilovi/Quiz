# Quizoo V2 Polished

Uygulama girişi src/index.html ve src/app.js dosyalarıdır. Derleme kökü src, çıktı dizini dist ve Pages yolu /Quiz/ olarak kullanılır. Depo kökündeki eski Canlı Quiz girişini doğrudan sunmayın. Sürüm kapsamı, şema farkları ve test sınırları için [teknik rapora](RAPOR.md) bakın.

Node.js 22.12 veya üzeri ile `npm ci`, `npm test`, `npm run build` çalıştırın. `node serve-local.mjs --static` komutu http://127.0.0.1:4190/ adresinde veritabanına bağlanmayan bir önizleme açar. Canlı servisle yerel deneme için çalışan yerel Supabase, doğru şema ve `node serve-local.mjs` gerekir. Üretim veritabanında test çalıştırmayın.

GitHub Pages ve mevcut üç migration için derlemeden önce VITE_QUIZ_SCHEMA=v1 ayarlayın. VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY ortam değişkenleri yalnızca projenin HTTPS adresini ve açık istemci anahtarını alır. Servis anahtarı kullanmayın. GitHub Actions ana dalda testlerden sonra dist klasörünü yayınlar. supabase/v2 ayrı ve tam bir arşivdir. Mevcut projeye uygulamayın. Bağımsız bir V2 test şemasında VITE_QUIZ_SCHEMA değişkenini kaldırın.

Çevrimdışı V2 tarayıcı regresyonu için varsayılan yerel derlemeyi kullanın. Python, Playwright ve Chrome gereklidir. `python tests/regression.py` istekleri izole eder. Playwright entegrasyon testleri için aşağıdaki izole test ortamı gerekir.

## Önceki sunucu kurulum notları

## Bu uygulamaya özel Supabase projesi

1. Supabase Dashboard’da **Canlı Quiz için yeni bir proje** oluşturun ve proje referansını doğrulayın.
2. Repo dizininde `npx supabase login`, `npx supabase link --project-ref PROJE_REFERANSI` ve `npx supabase db push` çalıştırın. Migration’lar veri modelini, roller için erişim politikalarını, Realtime yayınını, RPC’leri ve demo sorularını oluşturur.
3. Authentication → Sign In / Providers bölümünde **Anonymous Sign-Ins** seçeneğini etkinleştirin. Aynı okul ağındaki 30 telefon tek bir genel IP paylaşabilir. Pilot için Authentication → Rate Limits bölümünde anonim giriş limitini bu sayının biraz üzerinde tutun. Odalar altı basamaklı PIN ve oturum başına dakikalık deneme kotası kullanır.
4. E-posta giriş sağlayıcısını etkinleştirin. Yayında e-posta onayı açıksa yeni hesapların doğrulama postası ulaşabilmeli. Pilot kaydından önce e-posta gönderim limitlerini ve gerekirse SMTP sağlayıcısını ayarlayın.
5. Realtime’da `public.quiz_room_feed` tablosunun `supabase_realtime` yayınında yer aldığını kontrol edin. Sadece oda üyeleri ve yetkili oda sahibi değişim sinyallerini alabilir. İstemciler bağlantı geri geldiğinde güncel durumu RPC’den alır. Öğretmen katılım ve ilerlemeyi yaklaşık 1–2 saniyede bir, admin sayıları dört saniyede bir yeniler.

### İlk admin

Önce yönetici olacak kişi uygulamada normal e-posta veya Google hesabıyla giriş yapıp profilini oluştursun. Dashboard → Authentication → Users bölümünde doğrulanmış hesabı kontrol edin ve **User UID** değerini alın. Projeye yetkili kişi aşağıdaki komutu bir kez Dashboard → SQL Editor üzerinden çalıştırsın.

```sql
insert into quiz_private.roles (user_id, role)
values ('BURAYA_DOGRULANMIS_USER_UID'::uuid, 'admin');
```

Admin panelini yeniden yükleyin. Yeni öğretmen başvuruları bu panelden elle onaylanır. Yetkisi kaldırılan öğretmenin aktif odaları kapanır. Admin trafik özetinde katılımcı, son 25 saniye içinde aktif odadan durum isteği gönderdiyse bağlı sayılır.

### GitHub Pages

1. GitHub → Settings → Pages → Build and deployment altında **GitHub Actions** seçin.
2. `Jalilovi/Quiz` iş akışı Quiz projesinin herkese açık URL’sini ve publishable anahtarını varsayılan olarak kullanır. Başka bir repo veya Supabase projesi için Settings → Secrets and variables → Actions → **Variables** bölümüne `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` ekleyin. Google istemci sırrını ve Supabase service-role anahtarını yalnızca bunları gerektiren yetkili panellerde tutun.
3. **Quiz checks and Pages** iş akışını `main` dalında çalıştırın. Her başarılı `main` dağıtımı derlenmiş uygulamayı yayınlar.
4. Uygulama adresi `https://jalilovi.github.io/Quiz/`. Uygulama içi bir doğrudan bağlantı `https://jalilovi.github.io/Quiz/#/login` biçimindedir. Hash rotaları ve göreli derleme dosyaları Pages repo alt yolunda yenileme ve doğrudan erişim sağlar.

### E-postayla tek kullanımlık kod

1. Supabase Dashboard → Authentication → Emails → **SMTP Settings** bölümünde bu projeye özel bir SMTP göndericisi yapılandırın.
2. **Confirm sign up** ve **Magic Link** şablonlarına `{{ .Token }}` ekleyin. İlk kayıt ve mevcut hesapla giriş farklı şablonları kullanabilir. Mevcut parola ve bağlantı akışını desteklemek için `{{ .ConfirmationURL }}` bağlantısını da saklayın. E-posta kodu uzunluğu 6 olmalıdır.
3. E-postaların kodla teslim edildiğini kontrol ettikten sonra GitHub Actions değişkeni olarak `VITE_ENABLE_EMAIL_OTP=true` ekleyin ve Pages iş akışını yeniden çalıştırın. Yerel derlemede aynı değeri `.env.local` içinde kullanabilirsiniz.

### Google OAuth dönüş adresleri

| Panel | Ayar | Değer |
| --- | --- | --- |
| Google Cloud → OAuth Client → Web application | Authorized JavaScript origins | `https://jalilovi.github.io` |
| Google Cloud → OAuth Client → Web application | Authorized redirect URIs | `https://PROJE_REFERANSI.supabase.co/auth/v1/callback`. Kesin adresi Supabase Google sağlayıcı panelinden kopyalayın. |
| Supabase → Authentication → URL Configuration | Site URL | `https://jalilovi.github.io/Quiz/` |
| Supabase → Authentication → URL Configuration | Redirect URLs | `https://jalilovi.github.io/Quiz/` ve ihtiyaç varsa `http://127.0.0.1:3000/` |

Google OAuth istemci kimliği ve sırrını Supabase → Authentication → Providers → Google bölümüne girin. Google consent ekranı test modundaysa deneyecek Google hesaplarını **Test users** listesine ekleyin. Google, kullanıcıyı önce Supabase callback adresine döndürür. Supabase ardından uygulama adresine yönlendirir ve frontend PKCE kodunu oturumla değiştirir.

## Soru havuzu ve canlı akış

12 kontrol edilmiş özgün soru **Demo** etiketiyle gelir. Matematik sorularında kontrol edilmiş Türkçe ve Gürcüce çeviri seçilebilir. Diğer demo soruları özgün dilinde sunulur. Katalog ilk kurulumda doğrulanmış NAEC kaydı içermediğinden 2024–2026 yılları ilgili derslerde kullanıma hazır görünmez.

Yukarıda seçilen dil arayüz dilidir. Soru havuzunda özgün soru dili veya açılır menüdeki kontrol edilmiş çeviri seçilebilir. Bir soru için çeviri yoksa özgün metin kullanılır. Editör, soru ve cevap metinlerinde `$3x+7=22$` biçiminde KaTeX formülü ve HTTPS görsel adresi alır. Öğretmenin düzenlediği kaynak soru bir özel quiz kopyasına kaydedilir. Oda açılınca o kopyanın içeriği odaya sabitlenir. Sayaç dolunca sunucu cevabı kapatır, öğretmen sonraki soruyu veya sonuçları açar. Eşit puanlar aynı sırayı alır (örneğin 1, 1, 3).

JSON’la içerik eklemek için geliştirici bir JSON dizisi hazırlayıp migration üretebilir.

```sh
npm run --silent questions:import -- questions.json > supabase/migrations/20261208000300_add_questions.sql
npx supabase db push
```

```json
[
  {
    "id": "original-math-fraction-01",
    "subject": "math",
    "grade": 6,
    "topic": "numbers",
    "difficulty": "easy",
    "kind": "original",
    "verified": true,
    "language": "tr",
    "question": {
      "text": "32’nin dörtte biri kaçtır?",
      "options": ["4", "6", "8", "12"],
      "correct": 2,
      "seconds": 20,
      "explanation": "32 ÷ 4 = 8."
    }
  }
]
```

`correct` sıfırdan başlayan şık indeksidir. `translations`, dil kodundan aynı soru nesnesine eşlemedir. Resmî içerikte `source_url`, `answer_key_url`, `year`, `number` ve `reuse_note` gerekir. Varyant varsa `variant` ekleyin. Kitapçığı, cevap anahtarını ve yeniden kullanım koşullarını kontrol eden kişi `verified` alanını işaretler. Uyarlamalarda `kind: "adapted"` kullanın ve özgün kaynağı, yılı, soru numarasını ve varsa varyantı koruyun.

## Doğrulama

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

İlk komut SQL migration’larını PGlite üzerinde çalıştırır ve erişim, süre, tekrar cevap, sabit sürüm, eşit sıra ve rapor kurallarını sınar. Tarayıcı testi gerçek üretim derlemesini `/Quiz/` altında sunar ve üç dili, iki temayı, PIN’in tema değişiminde korunmasını ve sayfa yenilemeyi kontrol eder. Sistem Chromium’u için `QUIZ_CHROMIUM=/usr/bin/chromium` belirtilebilir.

Canlı E2E testi için yalnızca yerel veya izole test projesinde e-posta otomatik onayını açın, ilk admini oluşturun ve test ortamına `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `QUIZ_E2E_ADMIN_EMAIL` ve `QUIZ_E2E_ADMIN_PASSWORD` verin. `npm run test:browser -- tests/live.spec.js` üç kullanıcı akışını ve aynı soruya yakın zamanda 30 API isteğini çalıştırır. Yayın sonrası ayrı bir Google hesabıyla başarı ve iptal dönüşünü, fiziksel telefonlarla sınıf ağı gecikmesini ve Realtime bağlantısını kontrol edin.
