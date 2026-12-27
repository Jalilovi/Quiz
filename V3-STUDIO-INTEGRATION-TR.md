# Quizoo Studio — 1. entegrasyon aşaması (yerel aday)

Bu aşama mevcut Quizoo V3 üzerinde ayrı, profesyonel çalışma alanını oluşturur. Önceki bağımsız Foundation 0.2.1 prototipinin sayfa düzeni, dört navigasyon bölümü ve hafif illüstrasyon yaklaşımı korunur; mevcut Quizoo editörü yeniden yazılmaz.

## Hazır işlevler

- `#/quiz-studio/home`, `quizzes`, `drafts`, `sessions`: aynı origin, gerçek hesaba ait kayıtlı quizler, yerel taslaklar ve son en fazla 50 oda kaydı. Ana sayfada en yeni beş quiz.
- Hesap sahibi quizini mevcut editörde açabilir, yeni quiz hazırlayabilir, taslağı geri çağırabilir ve oda açabilir. Mevcut host sonuç ekranına bağlantı vardır; uydurma skor veya analitik yoktur.
- AZ/TR/KA, açık/koyu tema, 360/390/1366 ekran ölçülerine uyumlu CSS. Yeni harici asset veya istek yok.
- Studio Foundation v1 JSON yedeği (5 MiB, 250 quiz, 100 soru/quiz) açık onayla yeni **yerel** taslaklar oluşturur. Orijinal kayıtlar değişmez; hiçbir sunucuya otomatik kayıt veya yayın yapılmaz. Kaydetme mevcut Quizoo sahibi editöründen yapılır.
- Eski prototip kimliği, hazır statüsü ve kullanıcı kimliği yetki olarak kabul edilmez. Başlık 100 karakter sınırına uymuyorsa bütün dosya reddedilir; veri sessizce kırpılmaz. Eski Foundation dosyası ve kaynaklar korunur.

## Yetki ve güvenlik

- Yeni RPC, DB migration, DNS veya OAuth ayarı yok. Mevcut `quiz_teacher` / `quiz_save` sunucu yetki kontrolleri kullanılır. API tüm hesapların verisini değil, çağıranın kendi verisini döndürür.
- Studio hesabı girişli, profil sahibi ve yetkili host olmalıdır. Misafir/yetkisiz kullanıcı veri listesi alamaz.
- Taslaklar mevcut hesap bazlı draft shelf içinde yeni kimliklerle oluşur. İçe aktarma tarayıcının hesap bazlı Web Lock kilidiyle seri çalışır. Yeni kayıtlar pending günlük kaydı altında gizli; ancak tüm yazımlar ve hesap doğrulanınca tek commit işaretiyle görünür. Kesinti sonrası yeniden deneme sadece kendi pending kayıtlarını temizler; aynı içerikli tamamlanmış dosya tekrar yeni kopyalar yaratmaz. Kota hatasında yalnız bu işlemin oluşturduğu sürümler geri alınır. Tarayıcı güvenli kilidi desteklemiyorsa içe aktarma yapılmaz. Başka hesaba ait taslaklar listelenmez.
- Tarayıcı sayfalarında kullanıcı kimliği, erişim anahtarı veya cevap anahtarı URL'ye aktarılmaz. Var olan PKCE login akışı kullanılır. Bir başka sekmede hesap değişirse Studio/editör içeriği hemen temizlenir; hesabı yeni oturumla doğrulamak için gerektiğinde yeniden yükler.

## Yayın kapısı

- Aday ayrı dalda. Üretim ana dalı ve orijinal Foundation'a dokunulmadı.
- `VITE_QUIZ_STUDIO` varsayılan olarak kapalıdır. Yalnız `QUIZOO_RELEASE=v3-p1-1`, `VITE_QUIZ_V3=true` ile etkinleştirilebilir. Geri dönüş: bayrağı kapatıp aynı yayını yeniden derlemek; DB silme yok.
- Test: `npm test`; `node scripts/check-pages.mjs studio`. Tam sentetik CI eşdeğeri için `node scripts/check-pages.mjs`. Üretimde yük testi veya gerçek hesapla veri yazma yapılmadı.

## Sonraki aşama: bağımsız Studio hostname

1. Ayrı Studio statik build ve giriş hedefi, mevcut Quizoo URL'siyle sabit/izinli bağlantı. İki origin arasında token veya localStorage aktarımı yok. Her origin kendi PKCE oturumunu kullanır.
2. Mevcut Quizoo editöründen JSON yedekleme ve Studio'da güvenli açık dosya içe aktarma eklenecek. İki originin aynı hesabında yerel taslaklar otomatik kopyalanmaz; sunucu tarafı quizler yalnız yetkili hesabın aynı mevcut kayıtlarıdır.
3. Staging HTTPS, doğru DNS/CORS/OAuth callback izin listesi, aynı gerçek hesapla bağımsız login ve sahiplik, kullanıcı çıkışı, yayın sonrası oda açma ve gerçek fiziksel mobil kontrolü yapılır. Bu ayarlar bu adayda değiştirilmedi.
4. Ayrı origin yayını doğrulanınca Quizoo editörü kaldırılması ayrıca test edilir. Aynı origin fallback, mevcut taslaklar ve eski kayıtlar korunur.
5. Public discovery, paylaşım politikaları ve tam sonuç analizleri ayrı yetkilendirme/ürün kararı gerektirir; bu aşamada herkese açık soru/cevap anahtarı yok.

## Dış değerlendirme için kapsam

Bu not ve sentetik test ekran görüntüleri paylaşılabilir. Gerçek hesap, gizli içerik, canlı veri, erişim anahtarı ve özel yedek dahil değildir. Değerlendirici özellikle yetki sızıntısı, dosya doğrulama, eski editörün korunması, UI erişilebilirliği ve yayın geri dönüşünü incelesin. İşlevlerin canlıya alındığı iddia edilmemelidir.

## Yerel doğrulama sonucu

- 43/43 Node testi: mevcut 38 regresyon ve yeni Foundation doğrulaması, işlem günlüğü, kota/iptal/tekrar ve güncel üretim migration'larıyla izole PGlite sahiplik kontrolü. İki yetkili hesabın quiz/oda listesi ayrı; yabancı kimlikli save/open/host raporu, misafir ve doğrulanmamış hesap reddedildi.
- 12/12 sentetik gerçek Chromium Studio senaryosu: AZ/TR/KA, 320/360/390/1366 px, açık/koyu; quiz/draft düzenleme; iki sekmeli çıkış, gecikmiş eski RPC cevabı, farklı hesapla tekrar giriş, sentetik Google PKCE dönüşü; başka hesaba ait taslak görünmüyor.
- 250 quiz × 100 soru = 25.000 soru, 2.026.836 baytlık kısa metinli sentetik Foundation yedeği: yaklaşık 0,98–1,12 saniye bu makinede ve tüm kayıtlar tek committe görünür oldu. Tüm alanlar azami uzunluktaysa 5 MiB dosya sınırı/yerel kota nedeniyle reddedilebilir.
- Chrome localStorage kota denemesi (5.200.000 dolgu karakteri): başarısız import eski taslağı korudu, işlem günlüğü temizlendi; yer açılınca 20 yeni taslak tam eklendi, aynı içerikli tekrar sıfır ek kopya.
- 320px ölçümünde yatay taşma yok (320px), nav 77px dış yükseklik, 44px'den küçük Studio dokunma hedefi yok ve görünür ana başlık kontrolleri çakışmadı. Ekran görüntüleri yalnız sentetik veri içerir.
- Gerçek Google hesap bağlantısı, ayrı prod Studio hostname, gerçek sınıf/telefon ve Cloudflare sunucu dağıtımı henüz denenmedi. Bunlar bayrak/domain açılmadan önce ayrı kapıdır.
