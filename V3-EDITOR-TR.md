# V3 • Soru editörü ve ayrı test ortamı

## Tasarım

Soru sayısı arttıkça yalnızca numara listesi uzar. Ekranda tek sorunun giriş alanları oluşturulur. Masaüstünde soru başları ve durum işaretleri soldadır. Telefonda numaralar yatay kayar. Tüm soruların doğrulaması kayıt öncesi tekrarlanır. Eksik soruya ve ilgili alana otomatik dönülür. Renk dışında A–D harfleri ve işaretli radyo düğmesi doğru seçeneği belirtir.

Başlıktaki tilki kaldırıldı. Ekleme, çoğaltma, sıralama ve silme işlemlerinde satır içi SVG simgeleri kullanılır. V3 soru bankası bağlantısı ve doğrudan yolu geçici olarak kapalıdır. Klasik sürüm ve kayıtlar korunur. V3 adayı VITE_ARENA_C=true ile test edildi. Oyun sahnesi, puanlama, izinler, taslak veri biçimi ve SQL değiştirilmedi. Etkin soru numarası hesap ve taslak anahtarıyla sekmede saklanır. Yerel taslaklar tarayıcı profiline bağlı kalır.

- Ctrl veya Cmd + Enter yeni soru ekler.
- Alt + yukarı/aşağı komşu soruyu açar. Alt + Shift + yukarı/aşağı seçili soruyu taşır.
- Dolu soruyu silmek onay gerektirir. Son silme aynı editör oturumunda yeni bir silme veya başarılı kayıt öncesine kadar geri alınabilir. Yenileme geri alma bilgisini temizler. Tek kalan soru silinemez.
- Süre soruya aittir. Zamanlı mod aralığı bilgilendirme amaçlıdır. Puan modu oda açılırken belirlenir.

## Güncel görsel kontrol

Temel f36c184. V3 ve C fonu derlemesi başarılı. Birim testleri 25/25, V3 tarayıcı testleri 15/15 geçti. Önceki 12 senaryoya 360, 390 ve 1366 piksel kontrolleri eklendi. Birinci ve beşinci soru iki temada, 23. soru kaydırılabilir listede incelendi. Görsel adresi ve bonus etiketinin dokunma alanları ilk ölçümden sonra büyütüldü. Açık gelişmiş alanlarla yapılan son kontrolde hedefler en az 44×44 CSS pikseliydi. Yeni sorular 20 saniye. Kopya ve yenilemede 35 saniye korundu. Son sorunun silinmesi engellendi.

A kırmızı, B mavi, C yeşil, D sarı. Seçim mor çerçeve ve onay işaretiyle gösterilir. Ölçülen en düşük cevap metni kontrastı açık temada 12,84:1 ve koyu temada 10,91:1, harflerde 5,54:1 oldu. Tüm arayüz için erişilebilirlik sertifikası değildir.

4× CPU altında 11 tıklamalı beş soru doldurma otomasyonu 390 pikselde 2077 ms, 1366 pikselde 2432 ms sürdü. Girişten sonraki kare geri çağrısına p95 sırasıyla 13 ve 15 ms, tıklamada 47 ve 42 ms. En büyük kare aralığı ikisinde de 67 ms, birer uzun görev 53 ve 60 ms. Fiziksel cihaz performansı ölçülmedi. Günlükler .test-output/polish-unit.log, polish-build.log ve polish-full.log içinde. Görüntüler polish-*.png.

## Önceki yerel doğrulama • f36c184

Giriş yolu /Quiz/#/create-room üzerinden yeni quiz açıldı. Playwright Chromium ile 390×844 koyu tema ve azaltılmış hareket, 1366×860 açık tema kullanıldı. Aynı anda tek soru, kopyalama, yeni soru, seçenekler, süre, doğru şık, görüntü adresi ve açıklama, önizleme, klavyeyle taşıma, onay/iptal/geri alma, yanlış giriş, yenileme, hesap ve sekme ayrımı, başarısız kayıt ve yeniden deneme kontrol edildi. RPC cevapları yerel test verileridir.

Son koşuda birim 25/25, V3 12/12. Varsayılan 12 geçti, özellik ve ortam koşullarından 25 atlandı. Varsayılan ve C aday derlemeleri tamamlandı.

| 4× CPU | Doldurma | Tıklama | Giriş p95 / en yüksek | Tıklama p95 / en yüksek | Kare p95 / en yüksek | Uzun görev sayısı / en yüksek |
|---|---:|---:|---:|---:|---:|---:|
| 390 | 2456 ms | 11 | 20 / 37 ms | 68 / 68 ms | 17 / 67 ms | 2 / 65 ms |
| 1366 | 3530 ms | 11 | 15 / 18 ms | 99 / 99 ms | 33 / 133 ms | 2 / 146 ms |

Son sürümde soru değişimlerinde uygulama başlığı ve avatar yeniden oluşturulmuyor. Erken ölçümlerde en uzun görevler 0 ile 111 ms arasında değişti. Son koşu daha hızlı olduğunu kanıtlamıyor. Özellikle masaüstündeki uzun görevler gerçek düşük güçlü cihazda incelenmeli. Takılma olmadığı iddia edilmez.

Ölçüm editör açıldıktan ve fontlar hazır olduktan sonra başlık ile beş sorunun doldurulmasını kapsar. İlk soru, bir ekleme, üç çoğaltma, seçimler ve açık/kapalı ek alanlar dahildir. Tıklama sayacı editördeki DOM click olaylarını sayar. Playwright fill klavye vuruşlarını tek tek taklit etmez. Süreler insan hazırlama hızı veya gerçek cihaz garantisi değildir. Gecikme, olay yakalama ile sonraki requestAnimationFrame callback'i arasındadır. Fiziksel ekran boyaması ölçülmedi. Uzun görevler Chromium PerformanceObserver kayıtlarıdır.

Yerel günlükler .test-output/wb-unit.log, wb-default.log, wb-final.log, wb-default-build.log ve wb-final-build.log. Ekranlar workspace-1-390.png, workspace-5-390.png, workspace-1-1366.png ve workspace-5-1366.png.

## V3 için yalıtılmış prova önerisi • çalıştırılmadı

Mevcut V2 ağ geçidi 54321 ve PostgreSQL 54322 üzerinde kalır. Bu depodaki canli-quiz yapılandırması da aynı portları kullanıyor. Bu dosyayla doğrudan başlatmayın. Docker'da yerel Kong 2.8.1, PostgREST v16.7, GoTrue v2.199.0, Realtime v2.190.3 ve PostgreSQL 17.12.0.006 imajları görüldü. PATH üzerinde Supabase CLI yoktu. İmajların tüm yan bağımlılıklar için yeterliliği henüz doğrulanmadı.

1. Ayrı geçici klasör, proje kimliği quizoo-v3-rehearsal-20261226, ayrı Docker ağı, yeni boş birimler ve yalnız yerel erişim kullanın. V2 verisi, sırları, oturumları ve birimleri taşınmayacak. Aday portlar kontrol sırasında boştaydı. Başlatmadan hemen önce yeniden kontrol edin. API 56321, DB 56322, shadow 56320, Studio 56323, posta 56324, analitik 56327, havuz 56329 ve inspector 18083. Gereksiz servisleri başlatmayın.
2. Yalnız yerel imajlarla uyumlu araç sürümünü doğrulayın. Şema boşken supabase/migrations sırasını, ardından scripts/local-sql/pilot.sql ve timed.sql adaylarını uygulayın. Doğrulanmış hesap izni varsayılan kapalıyken ve sadece yalıtılmış pilotta açıldığında ayrı test yapın. Sahte kullanıcılar ve ayrı anahtarlar kullanın.
3. scripts/isolated-room-load.mjs hâlen 54321 ve eski oda akışına bağlıdır. Çalıştırmadan önce ayrı V3 kopyasında yalnız 127.0.0.1:56321 kabul eden denetim, proje kimliği doğrulaması, zamanlı açma, olumsuz üyelik ve özel yayın denetimi ekleyin. Özel Broadcast politikaları bu dalda doğrulanmış değildir. Yetkili her istemciye teslimi, eksik ve mükerrer olayları, yeniden bağlanma ile RPC durumunu doğrudan SQL revizyonundan ayrı ölçün. Yerel 60 anonim kayıt sınırı 75 yeni kullanıcı provası için ayrıca değerlendirilmelidir. Canlı limit değiştirilmemelidir.
4. Google için ayrı test uygulamasında callback ve /Quiz/ dönüş adreslerini doğrulayın. PKCE başarı, iptal ve oturum yenileme ile gerçek okul ağı testi ayrı onaylı provada yapılmalıdır. Yalnız V3 prova kaynaklarını kapatın. V2 veya genel Docker temizliği yapılmamalıdır.
