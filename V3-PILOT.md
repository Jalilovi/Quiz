# Quizoo V3 · 26 Aralık yerel yarışma provası

Temel sürüm 61a19f21e5e8c41affa203d0e89fda2428e23578. Bu dal inceleme içindir. Otomatik migration, dağıtım ve üretim ayarları değişmedi. PR #3 Broadcast kodu alınmadı. Önceki pilotun sonuçları buradaki ölçümlere dahil değildir.

## En küçük yarışma paketi

28 Aralık için mevcut onaylı öğretmen, önceden kaydedilmiş quiz, PIN, standart puanlama ve mevcut Realtime ile sorgulama yedeğini koruyun. Gerçek okul ağı provası olmadan V3 dalını yayımlamayın. Öğretmen ekranını açık tutun. Otomatik geçiş tarayıcı zamanlayıcısıyla çalışır. Sekme askıya alınırsa geçiş bekleyebilir. Manuel seçenek mevcut. Son kararı sunucu saati, soru numarası ve oda kilidi verir.

Aynı ağdaki 75/IP/saat geçici sınırını değiştirmedik. 50 yeni konukla yapılan bir provadan hemen sonra aynı saat içinde 50 yeni konuk daha alınabileceği varsayılmamalı. Kalan kapasite, Google dönüşü, bağlantı kopması ve sınıftaki gerçek cihazlar ayrıca doğrulanmalı.

## Yerel doğrulama

Node 22.12+ ve temiz bir yerel yapılandırmayla npm ci, npm test ve npm run build çalıştırın. Test verisi dışında bağlantı bilgisi kullanmayın.

- 20 başlangıç testi, değişiklikten sonra 21 Node testi geçti. Yeni test sahiplik, konuk, doğrulama, iptal edilmiş öğretmen, başka kullanıcının odası, soru bankası, feed ve geri almayı kapsar.
- Windows x64 üzerinde bağımsız test sunucusu için `npm install --prefix .test-output/db --ignore-scripts --no-audit --no-fund @embedded-postgres/windows-x64@17.12.0-beta.19 pg@8.16.3` ve `node scripts/competition-local.mjs` çalıştırın. Komut yerel bir küme kurar, yalnız 127.0.0.1 dinler ve test bitince durdurur. Veri dizinleri .test-output/db altında kalır.
- 25, 50, 75 bağımsız oyuncu bağlantısı ve iki sunucu kontrol bağlantısı kullanıldı. Her grupta üç soru, 75/150/225 tekil cevap ve aynı sayıda farklı seçenekle tekrar denemesi yapıldı. Her iki koşuda 450/450 kayıt doğru kaldı. İlk p95 değerleri 55/49/59 ms, tarayıcı testleriyle aynı zamana denk gelen ikinci koşuda 141/110/117 ms. İlk denemede yerel sunucu 25 bağlantı sınırına takıldı. Test kümesi 100 bağlantıyla başlatıldı.
- İki eşzamanlı geçişten biri kabul edildi. Kilit arkasında bekleyen geç cevap puan almadı. Sonuçlar yeniden bağlanan oyuncu için korundu. Bunlar SQL ölçümleridir. HTTP, Realtime yayın teslimi, Auth kapasitesi ve okul ağı ölçülmedi.
- Varsayılan tarayıcı koşusunda 14 geçti, 7 koşullu test atlandı. V3 hedef koşusunda 11 geçti, e-posta kodu için 1 atlandı. Google yönlendirmesi, PKCE ve iptal yerel taklitle denendi. 390 ve 1366 px görünümde taslak, soru ekleme/silme, PIN ve geçişler sınandı. Gerçek telefon, Google girişi, SMTP ve canlı sınıf doğrulanmadı.
- V3 için VITE_QUIZ_SCHEMA=v1, VITE_QUIZ_V3=true, VITE_VERIFIED_HOSTS=true ve VITE_SEZAC_SECURE=true ile `npm run test:browser -- competition.spec.js guest-rate-limit.spec.js mobile.spec.js sezac-secure.spec.js` kullanın. Pratik kapalıyken eski test soru ekranını bekliyordu. Artık ana sayfaya dönüşü kontrol eder. VITE_PRACTICE=true ile ayrı derlemede gerçek yönlendirme mantığı ve taklit HTTPS hedefi 1/1 geçti.

## Özellikler ve geri alma

VITE_QUIZ_V3 varsayılan kapalıdır. Açıldığında pratik gizlenir, öğretmen geçişleri otomatik başlar, PIN kopyalama ve sekmeye özel tek taslak etkinleşir. Taslak yeni düzenlemeyle değişir, sekme kapanınca kaybolabilir. v1 puanı desteklemediği için 2× seçeneği gizlidir.

VITE_VERIFIED_HOSTS ayrıca kapalıdır. Açılması tek başına yetki vermez. scripts/host-pilot.mjs sadece izole veritabanında kullanılacak SQL üretir. Kullanıcıya öğretmen rolü verilmez. Öğretmen bankası ve demo erişimi mevcut rollerle sınırlıdır. Yeni yetki yalnız kendi sorularını ve odalarını kapsar. İptal edilmiş başvurular erişim kazanmaz. Bu karar ve ayrı SQL değişikliği inceleme gerektirir.

VITE_RIVAL ve VITE_STREAK kapalıdır. Deneysel görünüm sadece bitişte bir üst puana anonim farkı ve en uzun doğru serisini gösterir. Fark pilot SQL'de hesaplanır. Ödül, yeni eşitlik kuralı veya puan değişikliği uygulanmadı. Sonuç metinlerinin bağımsız görsel kabulü bekliyor.

Geri almak için deneme sunucusunu durdurun, yerel dalda temiz çalışma ağacından `git switch main` çalıştırın. Ayrı test veritabanında pilot modülünün rollback çıktısı özgün RPC tanımlarını geri yükler. Üretime SQL uygulamayın. Yayın öncesi Sezar ve Serdar incelemesi gerekir.

## İkinci aşama · Sonuç güvenliği ve ekran provası

Başlangıç 7c05808. SQL ve yetki kontrol noktası e6409e9. Otomatik SQL düzenleme kaldırıldı. scripts/local-sql/pilot.sql ve rollback.sql yalnız yerel inceleme adaylarıdır. supabase/migrations dışındadır. Pilot dokuz RPC değiştirir. Test pg_proc üzerinden her hedefi, fonksiyon sahibini, izinleri ve geri alındıktan sonra bütün quiz RPC tanımlarını karşılaştırır. Canlı şema farklıysa adayın uygulanabilirliği ayrıca incelenmelidir.

- Yeni oda sahibi yetkisi için auth.uid(), anonim olmayan kullanıcı ve sunucuda email_confirmed_at gerekir. Google ile girişte de aynı doğrulamayı arar. Telefon veya istemcinin sağlayıcı beyanı tek başına yetmez. Öğretmen ve yönetici rolleri korunur. Başvuru yetkisi geri alınmış sıradan kullanıcıya erişim verilmez.
- Aktif oda kadrosu puan veya sıra içermez, ad sırasıyla gelir. Bitişte yetkili oyuncunun puanından yüksek en yakın skorla fark hesaplanır. Liderlerde fark gösterilmez. Eşitlikte var olan sunucu sırası korunur. Podyum ilk üç oyuncuyu gösterir. Eşit sıralar aynı basamak stilini kullanır. Yeni ödül ve eşitlik kuralı yoktur.
- Fark varsayılan olarak SQL yanıtından da çıkarılmıştır. Yalnızca yerel test bağlantısında quiz.rival açıkken döner. VITE_RIVAL ve VITE_STREAK bağımsız ve varsayılan kapalıdır. Doğru serisi, bitmiş kişisel cevap dökümünden hesaplanır. Yanlış ve boş yanıt seriyi keser. Eksik dökümde doğru, yanlış ve boş sayıları tahmin edilmez.
- İzole SQL testinde altı soru, iki eşit lider, orta ve son sıradaki oyuncular, geç yanıt, yetkisiz izleyici ve tekrar okuma kullanıldı. tests/finished.spec.js bu RPC yanıtlarını Playwright isteklerine bağlar. Hesap ve ağ katmanı taklit edilir. Tarayıcı yeniden yüklemesi ile gerçek Realtime bağlantı testi farklı kapsamlardır.
- Son PostgreSQL koşusunda 25/50/75 katılımcıda 75/150/225 tekil yanıt ve p95 46/59/56 ms ölçüldü. Kilit yarışı geçti. 23 Node testi geçti. İlk UID denemesinde testteki boş dize UUID dönüşümü düzeltildi.
- Yerel tarayıcı testi için önceki V3 ayarlarıyla `npm run test:browser -- finished.spec.js competition.spec.js mobile.spec.js guest-rate-limit.spec.js sezac-secure.spec.js` kullanın. VITE_RIVAL ve VITE_STREAK değerlerini yalnız ikinci yerel derlemede true yapıp `npm run test:browser -- finished.spec.js` çalıştırın. Her iki yapılandırmada 390 ve 1366 px, azaltılmış hareket, profil, oda oluşturma, lobi, soru, kürsü ve sonuç ekranları sınanır.
- Yerel kanıtlar .test-output altında unit2-final.log, load-final2.log, web2-false.log, web2-true.log ve on/off son ekli PNG dosyalarıdır. Bu dosyalar Git geçmişine eklenmedi. Çalışma ağacından ayrılmadan önce test sunucularını kapatın. Geri dönüş için temiz dalda git switch main yeterlidir. Yalnız ikinci aşamayı incelemek için 7c05808 ile son kaydı karşılaştırın.
- Son tarayıcı koşusunda özellikler kapalıyken 13 test geçti, yerel e-posta hizmeti gerektiren 1 test atlandı. İki özellik açıkken sonuç testleri 2/2 geçti. İki Vite derlemesi de başarılı oldu.

## Üçüncü aşama · Süreli yarışma

Başlangıç a5a81b9. Sunucu ve test kontrol noktası 6efff0b. Ana dal, GitHub Pages, 75/IP/saat limiti, Realtime kanalları ve üretim verileri değiştirilmedi.

### Puan ve sonuç sözleşmesi

- VITE_QUIZ_V3 ve VITE_TIMED_ROOMS varsayılan kapalıdır. Açık olduğunda yeni oda formu 1000 puanlı sistemi önerir. Klasik seçeneği aynı formda kalır. Hızlı açma süreli tercihi kullanır. Var olan odalar ve eski quiz_open çağrısı klasik kalır. Sunucudaki quiz.timed ayarı açık olmadıkça yeni RPC süreli oda açmaz.
- Her sorunun başlangıcı ve bitişi sunucuda belirlenir. quiz_answer oda kilidinden sonra clock_timestamp() okur. Doğru cevapta ilk 500 ms öncesi tam 1000 puan verilir. Diğer geçerli doğru cevaplar round(1000 × (1 − geçen süre / (2 × soru süresi))) alır. [Formül kaynağı](https://support.kahoot.com/hc/en-us/articles/115002303908-How-points-work). Bitiş anı dahil geç cevap kabul edilmez. Cevapsız ve yanlış yanıt sıfırdır. Tekrar gönderim kaydedilmiş seçimi döndürür. Süre ve puan parametreleri istemciden alınmaz.
- Kabul edilen seçimde bekleme ekranı görünür. Sunucu sürenin dolduğunu doğrulayınca en az dört saniye geçmeden yeni soruya geçiş izni vermez. V3 öğretmen ekranı varsayılan olarak otomatik geçiş ister. Manuel modda öğretmeni bekler. Öğretmen sekmesi askıdaysa otomatik istek gecikebilir. Dört saniye sunucu süresidir. Ağ gecikmesi ekrandaki görünür süreyi azaltabilir.
- Öğrenci ara sonuçta yalnız kendi durumunu, puanını ve doğru serisini görür. Sıra, önceki sıraya göre değişim, toplam ve bir üst farklı skora uzaklık yalnız Rival açıksa gösterilir. İlk soruda önceki sıra yoktur. Liderde puan farkı gösterilmez. Sonraki soruda kişisel sonuç ekranı kaldırılır. Bitmiş oyun özeti puan tavanını soru sayısı × 1000 olarak gösterir.
- Oda sahibi soru açıkken yalnız toplam yanıt sayısını ve katılımcı listesini görür. Kapanmış sorularda ad, durum ve puan döner. Önceki sorular oda sahibinin ekranında tekrar seçilebilir. Ortak projeksiyonda bu özel dökümü göstermemek için öğretmen kendi ekranını kullanmalıdır. Diğer sahipler, yönetici dahil yetkisiz hesaplar ve konuklar bu RPC’ye erişemez.
- Dil, ses, animasyon ve seçim menüleri metin tabanlıdır. Klavye, odak ve azaltılmış hareket kontrolleri korunur.

### Prova ve geri dönüş

Yalnız boş yerel veritabanında temel migration dosyaları, scripts/local-sql/pilot.sql ve ardından timed.sql sırasıyla kullanılır. tests/timed-fixture.mjs bu işlemi geçici PGlite içinde gerçekleştirir. Standart üretim migration dizinine aday eklenmedi. Ayrı prova sonrası timed-rollback.sql ve ardından rollback.sql uygulanır. Süreli geri alma deneysel puan sütunlarını siler. Gerçek yarışma kayıtlarında kullanmayın. Dalı geri almak için temiz çalışma ağacında git switch main yeterlidir.

- npm test çalıştırmasında 25 test geçti. Örnekler arasında 0, 499, 500 ms ve tam bitiş, farklı soru süreleri, yanlış, boş, geç, tekrar, eşitlik, sıra değişimi, kopma dönüşü, erişim ve klasik oda geri dönüşü var.
- node scripts/competition-local.mjs --timed komutu 25/50/75 ayrı yerel PostgreSQL bağlantısıyla 450 tekil cevap, 450 tekrar ve 450 kişisel ara sonuç okumasını sınadı. Cevap p95 değerleri 53/72/61 ms, ara sonuç okuma p95 değerleri 162/206/259 ms. Geç cevap ile geçiş kilit yarışı geçti.
- Tarayıcı provasında VITE_QUIZ_SCHEMA=v1, VITE_QUIZ_V3=true, VITE_TIMED_ROOMS=true, VITE_VERIFIED_HOSTS=true, VITE_RIVAL=true, VITE_STREAK=true ve VITE_SEZAC_SECURE=true kullanıldı. npm run test:browser -- timed.spec.js ile öğretmen ve öğrenci görünümü 390 ve 1366 px boyutlarında denenir. İlk denemede taklit API her yenilemede sabit sunucu saati döndürdü. Prova saati ilerleyecek şekilde düzeltildi.
- Ekranlar gerçek yerel SQL fonksiyonlarından elde edilen yanıtları Playwright ile yeniden oynatır. Üretim PostgREST ve Realtime kanalı kullanılmadı. Okul ağı, fiziksel cihazlar, Google oturumu, e-posta iletimi ve herkese açık staging doğrulaması eksik. Dağıtım için Sezar ve Serdar incelemesi bekleniyor.
- Kanıtlar .test-output/test-stage3.log, timed-final-load.log, web3.log, build3.log, default3.log ve timed-*.png dosyalarındadır.
- Son hedefli Chrome koşusunda 21 test geçti. E-posta kodu için 1 test atlandı. 390 ve 1366 px genişlikte toplam 22 ekran kaydı PNG olarak alındı. Varsayılan ve süreli Vite derlemeleri başarılı.
