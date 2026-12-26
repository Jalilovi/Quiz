# Quizoo Pages | Yerel yayın kapısı

GitHub değişkenleri veya üretim şeması bu turda okunmadı ya da değiştirilmedi. Bu belge yerel bir adaydır. Mevcut Pages iş akışı main üzerindeki gönderilerde dağıtım yapabilir. Main'e yazmadan önce şema, yapılandırma ve yayın onayını birlikte doğrula.

## Derleme sözleşmesi

.github/workflows/pages.yml, son Pages derlemesinde scripts/pages-release.mjs çalıştırır. GitHub Actions depo değişkenleri yalnız son derleme adımında okunur. Ortam değişkenlerini tarayıcı testlerine taşıma. Boş değer kapalıdır. Boolean değerler yalnız küçük harfle true veya false olabilir. Çelişkili ayar derlemeyi durdurur, yeni dosya yüklenmez. Değişken değişikliği mevcut statik dosyayı güncellemez. Onaylı yeni bir derleme gereklidir.

| Değişken | Sözleşme |
|---|---|
| QUIZOO_RELEASE | Boş veya legacy klasik sürüm. v3-p0-1 yalnız P0. v3-p1-1 P0 ve iki P1 adayı kurulmuş ortam. |
| VITE_QUIZ_V3 | İki V3 profilinde açık, klasik profilde kapalı olmalı. Tek başına açmak yeterli değildir. |
| VITE_VERIFIED_HOSTS | Doğrulanmış Google hesabının oda açma arayüzü. Sunucu google_hosts kapısı ayrıca gerekir. |
| VITE_TIMED_ROOMS | Yeni zamanlı oda tercihi. Sunucu timed kapısı gerekir. |
| VITE_STREAK | Seri görünümü. Zamanlı oda gerekir. |
| VITE_RIVAL | İsimsiz sıralama farkı. Zamanlı oda ve sunucu rival kapısı gerekir. |
| VITE_PRIVATE_ROOM_FEED | Üyelik kontrollü özel kanal. Sunucu broadcast kapısı gerekir. Kapalıyken eski CDC yolu kullanılır. |
| VITE_EXAM | Yalnız v3-p1-1. Sunucu exam kapısı ve yeni oda için ayrıca açık seçim gerekir. |
| VITE_DEVELOPER | Yalnız v3-p1-1. Sunucu developer kapısı ve doğrulanmış etkin UUID gerekir. |
| VITE_QUIZ_SCHEMA | Pages uyumluluğu için v1 sabit. |
| VITE_ARENA_C, VITE_SIMPLE_ARENA, VITE_PRACTICE | V3 profilinde sırasıyla true, false, false. Klasik sürümde eski pratik davranışı korunur. |
| VITE_ENABLE_EMAIL_OTP, VITE_SEZAC_SECURE | Mevcut e-posta tercihi ve sabit güvenli SezAc aktarımı korunur. |
| VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY | Mevcut herkese açık istemci yapılandırması. Ayrı staging adresi ve anahtarı birlikte doğrulanmalı. Gizli veya service_role anahtarı kullanma. |

## Uygulama sırası ve durma koşulları

1. V3-RELEASE-TR.md envanterini yalnız yetkili staging ortamında çalıştır. Eski migration geçmişi 20261223110700 dahil tam olmalı. Pages v1 etiketi veritabanının gerçekten bu durumda olduğunu kanıtlamaz. İmza, sahip, izin, RLS, eski pilot ya da mevcut Realtime politikası farkında dur. Yedek geri yükleme ve bakım aralığını doğrula.
2. scripts/release-sql/20261226000100_competition_v3.sql tek başına bir kez. Eski betikleri ve yıkıcı geri almayı kullanma. Tüm kapılar kapalıyken eski profil, klasik öğretmen ve aktif V2 odasının cevap ve tekrarlarını doğrula. Mevcut revision 1 kayıtlarını yeniden puanlama. Önce v3-p0-1 ve VITE_QUIZ_V3 açık, diğer tercihler kapalı şekilde staging doğrulaması yap.
3. Her sunucu kapısını tek tek doğrula, ardından ilgili istemci seçeneğini aç. Yeni zamanlı oda açılmadan önce eski istemci/sekme uyumluluğunu sınayıp yarışma cihazlarını güncelle. Özel kanal için üye dışı erişim, izinsiz yayın, yeniden bağlanma, yetki iptali ve kesintide RPC erişimini doğrula. Gerçek sağlayıcı sürümünde CDC hazır onayını dene. P0 çalışması P1 açmayı gerektirmez.
4. P1 için sırayla 20261226000200_exam.sql ve 20261226000300_developer.sql. Başlangıçta exam ve developer kapalı. Önce v3-p1-1 sürümünü P1 özellikleri kapalıyken kontrol et. Eski sekmeler görünürlük olayı bildirmez. Sınavı açmadan önce bilgilendirme, erişilebilirlik, veri saklama ve aynı istemci sürümü doğrulanmalı. Görünürlük kaybı tek başına ihlal kanıtı oluşturmaz.
5. Geliştirici tablosu boş kurulur. Yalnız operatör, ayrı onaydan sonra amaçlanan iki hesabın doğrulanmış Google kimliğiyle sunucudaki UUID eşleşmesini doğrular. Özel tabloda her kullanıcı için ayrı slot (1 ve 2) ve etkinlik durumu kullanılır. E-posta, JWT veya kullanıcı metadatasından ayrıcalık verme. İşlem günlüğünü ve aynı oturumda iptali doğrula. Bu provada yalnız iki sentetik kayıt etkinleştirildi, gerçek yetki ataması yok.
6. Yetkisiz erişim, eksik teslimat, yanlış puan, desteklenmeyen şema veya yetki iptalinde gecikme varsa yayını durdur. Gerçek Google yönlendirmesi, okul ağı, fiziksel telefon ve 75 kişi aynı IP provası ayrıca gereklidir. 75/IP sınırı değişmedi.

## Veri koruyan kapatma

İki P1 kuruluysa disable-p1.sql ile yeni sınav açılışını ve geliştirici erişimini durdur. Gerekirse iki yetki kaydını ayrıca etkisizleştir. P0 için disable-new.sql ile yeni pilot/zamanlı oda ve özel bildirimleri kapat. Eski sürümde bulunmayan sütunlara yönelik betik çalıştırma. Mevcut oturumlarda RPC güncellemesi ve sonuçları kontrol et. Aktif V3 odalarını mevcut istemciyle bitir. Sonra ilgili Pages değişkenlerini birlikte kapat. Tam geri dönüşte QUIZOO_RELEASE=legacy ve tüm sekiz V3 bayrağı false olmalı. Yeni derleme doğrulaması ve yayın ayrı onay gerektirir. Kolon, puan veya oda silme.

## Yerel kanıt ve yeniden çalıştırma

- node scripts/check-pages.mjs altı ayrı sentetik tarayıcı derlemesi çalıştırır. Klasik 14, P1 kapalı 1, güvenli SezAc 1, CDC 1, V3 18, tam P1 9 olmak üzere 44 test geçti. İlk taramada 38 koşullu test atlandı. İlgili V3 testleri ayrı profillerde çalıştı. Gerçek kimlik isteyen live, ayrı SezAc önizlemesi ve isteğe bağlı profil ölçümü bu sentetik kapıya dahil değil. GitHub Actions üzerinde çalıştırılmadı.
- Gerçek yerel prova için önce V3-PRIVATE-FEED-TR.md içindeki 43897 adresli sentetik Vite derlemesine VITE_QUIZ_SCHEMA=v1, VITE_EXAM=true, VITE_DEVELOPER=true, VITE_SEZAC_SECURE=true ekle. Tarayıcı için QUIZ_CHROMIUM yerel Chromium yolunu göstermeli. node scripts/rehearsal-stack.mjs start --base-only ile yalnız boş V3 kümesi aç. node scripts/rehearsal-browser.mjs --p1 üç adayı kendisi uygular. Her koşuda finally ile node scripts/rehearsal-stack.mjs stop çalıştır.
- Gerçek yerel GoTrue, PostgREST ve Chromium. E-posta hesabı, üçüncü hesap ve misafir reddedildi. İki sentetik sağlayıcı kimliği kabul edildi. Yanlış onay reddedildi, doğru onayla lobi kapandı ve tek işlem kaydı oluştu. İptal edilen aynı token ile okuma ve yazma reddedildi. Gerçek Google OAuth kullanılmadı.
- Tarayıcıda PIN ve misafir girişi, uyarı, kilit ve oda sahibine tek bildirim doğrulandı. Fiziksel arka plana geçiş yerine belge görünürlük sinyali programlı tetiklendi. Gerçek sunucu zamanı kullanıldı. İki kapatma betiği ikişer kez uygulandı. Aktif klasik odanın kabul edilmiş cevabı korundu, eski öğretmen oda açabildi. Açık sınav sahte cevap olmadan 0 puanla bitti. Tarayıcı hatası yoktu.
- Yerel kanıtlar .test-output/pages-ci.log, p1-real.log, p1-real-player.png ve p1-real-host.png. Geçici ortam gerçek verilerden bağımsızdır.

## Bildirimsiz erişim deneyi

İkinci boş kümede aynı başlangıç ve temizlik komutları arasında node scripts/rehearsal-browser.mjs --probe kullanıldı. .test-output/p1-fallback.log yalnız sentetik HTTP ölçümlerini içerir. Kanal açmadan her geçişten hemen önce sorgu yapıldığı varsayıldı. Gerçek GoTrue oturumları ve PostgREST öğrenci yanıtlarında soru konumu, sorunun erişilebilirliği ve sonuç gizliliği doğrulandı.

İlk soru için bağlı lobi süresi 4000 ms + sapma, aday 3000 ms + sapma. Kontrol adımı 250 ms. Sonraki soru için istemcinin süre dolumu denetimi 1400 ms + sapma, aday 750 ms + sapma. Kontrol adımı 150 ms. Sapma 0–999 ms. Her kontrolde ağ sorgusu gönderilmez. Önceki 5,27 s final deneyi yalnız genel sorgu döngüsünü modelledi. Buradaki ikinci soru ölçümü daha kısa süre dolumu yolunu da hesaba katar.

Her hücrede mevcut → aday. Geçiş RPS değeri istek sayısının son cevaba kadar geçen saniyeye bölümüdür.

| Oyuncu | Soru | Erişim p95 ms | RPC p95 ms | Geçiş RPS |
|---|---|---|---|---|
| 25 | 1 | 5021 → 4020 | 36 → 14 | 5 → 6.2 |
| 25 | 2 | 2427 → 1819 | 22 → 19 | 10.3 → 13.7 |
| 50 | 1 | 5028 → 4038 | 37 → 25 | 9.9 → 12.4 |
| 50 | 2 | 2431 → 1825 | 23 → 23 | 20.6 → 27.4 |
| 75 | 1 | 5037 → 4049 | 36 → 29 | 14.9 → 18.5 |
| 75 | 2 | 2430 → 1827 | 39 → 32 | 30.8 → 41 |

600/600 soru görüntüsü doğru konumda ve sonuç sızdırmadan döndü. 75 oyuncuda sürekli lobi tahmini 16,3 → 20,9 RPC/s. Kısa aralık tüm lobilerde maliyet getiriyor. Bu tek yerel örnek, gerçek ağda gecikme azalmasını veya yoğunluk altındaki cevap performansını kanıtlamıyor. Uygulama aralıkları değişmedi. Çok kısa sorularda bildirim kaybı oyuncunun kalan süresini azaltabilir.

Tam birim seti 34/34 geçti. node scripts/pages-release.mjs ile legacy ve tüm V3 seçenekleri açık v3-p1-1 derlemeleri yerel sentetik adresle geçti. Mevcut yerel dist yalnız test içindir, yayın paketi değildir.
