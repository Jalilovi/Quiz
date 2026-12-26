# 28 Aralık yarışması • 26 Aralık yerel prova

Test kaydı 49358a3, temel 7963fe5. Karar: ağ ve gerçek oturum provası tamamlanana kadar V3'ü yarışmada açmayın. Uygulama, sunucu SQL'i, limitler ve main değiştirilmedi.

## Kanıt

Windows üzerinde mevcut .test-output/db içindeki pg ve embedded-postgres bağımlılıklarıyla node scripts/competition-local.mjs --timed --rehearse kullanıldı. İlk rastgele portu Windows reddetti. Yerel portu işletim sistemi seçince PostgreSQL 17.12 başarıyla başladı. Yalnız 127.0.0.1, yapay auth.uid ve roller, doğrudan SQL bağlantıları kullanıldı. Sunucu saatiyle 10/20/15/10/30/20 saniye doğrulandı. Bekleme süreleri testte oda zamanları kaydırılarak kısaltıldı. Doğru yanıtlar hızlı 1000 puan aralığındaydı. Gerçek sınıf temposu ve ağ gecikmesi ölçülmedi.

|Oyuncu|Yanıt çağrısı|Yeni doğru / yanlış|Tekrar|Erken / geç ret|Kayıt|Beklenen / gerçek puan|
|---|---:|---:|---:|---:|---:|---:|
|25|294|88 / 49|143|1 / 13|137|88000 / 88000|
|50|577|176 / 94|276|1 / 30|270|176000 / 176000|
|75|864|269 / 138|413|1 / 43|407|269000 / 269000|

1735 ana oda yanıt çağrısı, 814 benzersiz kayıt, 832 tekrar ve 89 beklenen ret. Yetki denemeleri ve ayrı kilit yarışı bu sayılara dahil değil. Başarılı koşuda beklenmedik hata yok. İkinci oda bir kontrol oyuncusuyla açık tutuldu. Her grupta başka odadan/rolden sekiz erişim reddedildi. Aynı kimlikli ikinci bağlantı ek oyuncu veya puan oluşturmadı. Aynı oturumu paylaşan iki kişinin hangisinin gönderdiğini ayırt etmek mümkün değil. Üçüncü turda bir bağlantı yeniden kuruldu. Tüm oyuncularda 900 ara sonuç ve 150 final kontrol edildi. Aktif soruda sonuç gizliliği, kapanışta seri, beraberlik, sıra, fark, hareket, final inceleme toplamları doğrulandı.

Her grupta iki eşzamanlı oda sahibi çağrısından 7 ilerleme gerçekleşti, 7 eski konum ve 6 erken geçiş reddedildi. Ek kilit yarışında geç yanıt yazılmadı. Beklenen / gerçek ana oda feed revizyon farkı 21 / 21, kontrol odası 0 / 0. Bunlar veritabanı değişiklikleridir. İstemci olay teslimatı ölçülmedi. Otomatik geçiş tarayıcıda ayrıca sınandı, yükte doğrudan advance çağrıları kullanıldı. Host sekmesi kapanırsa otomatik geçişi yürüten bağımsız sunucu görevi yok.

|Oyuncu|Katılım ms|Yanıt ms|Tekrar ms|Ara sonuç ms|Final ms|
|---|---|---|---|---|---|
|25|88.5/102/102.2|8.4/28.8/35.5|3.3/13.8/16.4|34.2/79.3/103.6|17.1/17.5/18.7|
|50|14.8/84.5/85.2|7.6/15.9/22.1|3.7/9.8/13.7|64.9/140.5/170.7|20.6/25.3/25.6|
|75|32.5/94.5/97.1|18.2/34.3/45.2|8.9/22.5/37|92.6/210.3/252.3|17.2/27.8/33.7|

Sıra p50 / p95 / en yüksek. Her grup için sıradan tekrar ölçümü ilk yanıt başına bir çağrı içerir. Aynı kimlikten gelen altı eşzamanlı ek çağrı süre örneklemine dahil değildir. İki geri alma betiği yalnız geçici kümede uygulandı, bağlantılar kapandı ve sunucu durdu. Yerel test dizinleri ve günlükler korundu.

Her iki Vite derlemesi başarılı. Birim 25/25. Varsayılan tarayıcı 12 geçti, 21 koşullu atlandı. V3 8/8 geçti. İki sekmede aynı sürüm sırayla düzenlenince iki taslak korundu. Bu kontrol tam eşzamanlı atomik yazma garantisi vermez. 390/1366 pikselde kontrol, kapanış ve dil menüsü PNG'leri alındı. Kanıtlar .test-output altında rehearse.log, rehearse-bind.log, reliability-unit.log, rel-default.log, rel-v3.log, rel-*-build.log, timed-active-host-*, timed-report-*, globe-*.

## Ayrı test ortamı ve geri dönüş

1. Test ortamını üretimden ayırın. Şema ve RPC imzalarını karşılaştırın, yedekten geri yüklemeyi prova edin. Yalnız supabase/migrations içindeki 20261208000100, 20261208000200, 20261208000300 ve 20261223110700 sırası test edildi. supabase/v2 ayrı şemadır. Fark varsa durun.
2. Ayrı sürüm numaralarıyla scripts/local-sql/pilot.sql ardından timed.sql adaylarını inceleyin. Otomatik üretim migration dizinine eklenmedi. DDL kilitleri ve uzun işlemler için bakım aralığı ve sınırlı kilit bekleme süresi planlayın. Kesintisizlik kanıtlanmadı. pilot.sql doğrulanmış hesaplara sunucu iznini doğrudan genişletir. Arayüz bayrağını kapatmak bu izni geri almaz. Üretim öncesi bağımsız sunucu yetki kapısı ve rol incelemesi gerekir.
3. Önce tüm V3 bayrakları kapalı eski istemci ve legacy oda sonuçlarını sınayın. Sonra yalnız test ortamında quiz.timed ve quiz.rival ayarlarının gerçek PostgREST bağlantılarında etkisini doğrulayın. VITE_QUIZ_V3, VITE_VERIFIED_HOSTS, VITE_TIMED_ROOMS, VITE_STREAK ve VITE_RIVAL ayrı ayrı sınanmalı. Eski istemcileri intermission desteklemeden zamanlı odalara yönlendirmeyin. Misafir ve başka oda sahibi erişimini, öğretmen soru bankasını, iptal edilmiş rolü ve Realtime aboneliğini doğrulayın.
4. Docker Desktop Linux motoru kanalı bulunamadı, yerel 54321 kapalı, Supabase CLI bulunamadı. Bu daldaki isolated-room-load.mjs legacy open ve postgres_changes kullanıyor. Broadcast pilot dalı farklı. Yerel Supabase açıldığında harness'ı zamanlı oda ve gerçek özel kanal için uyarlayın. Yetkisiz aboneliğin reddini, yetkili her istemcide revizyon teslimini, kopma sonrası RPC ile toparlanmayı ve gecikmeleri ölçün.
5. Gerçek Google callback ve izinli dönüş listesini test sitesinin /Quiz/ köküyle doğrulayın. PKCE başarı, iptal, yenileme, doğrulanmış hesapla oda açma ve misafirle yalnız katılımı deneyin. Yerel config anonim kayıt sınırı IP başına saatte 60. Bildirilen 75 üretim değeri doğrulanmadı veya değiştirilmedi. 75 yeni katılımcı için tekrar payı yok. Okulun izniyle ayrı test ortamında aynı çıkış IP'sinden 75 gerçek cihaz provası ve yedek öğretmen sekmesiyle oda kurtarma yapılmadan uygunluk ilan etmeyin.
6. Geri dönüşte yeni zamanlı oda açmayı sunucudan durdurun. Mevcut odaları uyumlu istemciyle bitirin. Sonuçları ve geçmişi saklayın. timed-rollback.sql award ve score_mode sütunlarını siler, rollback.sql eski yetkileri geri getirir. Bu sıra yalnız atılabilir test kümesinde denendi. Gerçek veride sütunları ve okuma desteğini koruyan ileri düzeltme, doğrulanmış yedek ve ayrı onay gerekir. Sınav modu kapalıdır.
