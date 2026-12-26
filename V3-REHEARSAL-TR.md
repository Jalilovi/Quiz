# 28 Aralık yarışması • 26 Aralık yerel prova

## Güncel ek • 450–1000 puanlı yerel aday

Bu ek önceki prova verilerinin yerini alan yeni koşuyu açıklar. Önceki ölçümler karşılaştırma için aşağıda tutuldu.

- c28de59 ile yeni zamanlı odalar score_revision=2 kullanır. Doğru ve ilk 500 ms içindeyse 1000, ardından round(1000 − 550 × geçen süre / soru süresi). 20 saniyede 10. saniye 725, 19,8 saniye 456, bitişten bir milisaniye önce 450. Bitişte ve sonrasında yeni cevap reddedilir. Geçersiz, yanlış veya cevapsız yanıta puan yok. Önceden kaydedilmiş yanıtın tekrarı puanı değiştirmez. Revizyon 1 eski eğriyi korur, klasik modda doğru başına 1 puan sürer.
- SQL yalnız boş geçici test kümesi için başlangıç adayıdır. Kurulu eski pilotun üzerine doğrudan çalıştırmayın. Mevcut şema için ayrı artımlı geçiş, eski odalara revizyon 1 ve önceden kaydedilmiş award değerlerinin korunması gerekir. Bu yükseltme canlı veride denenmedi.
- Sunucu tarafında quiz_private.host_pilot.enabled kapalı başlar. Öğretmen ve yönetici mevcut yetkisini korur. Diğer hesaplarda açık pilot, doğrulanmış e-posta, misafir olmama ve iptal edilmemiş yetki gerekir. İstemci anahtarı tek başına yetki vermez. Özel soru bankası öğretmen denetimini korur. Kapatma aktif pilot sahiplerinin erişimini de keser. Önce odaları bitirin. İlk testte yöneticinin öğretmen yetkisi olmadığı varsayımı düzeltildi.
- 25/50/75 katılımcı için sırasıyla 137/270/407 özgün yanıt, 143/276/413 tekrar, 14/31/44 erken veya geç ret. Toplam puan 65190/129890/197995. Yanıt p95 süreleri 26,6/27,3/16,7 ms. Süreler hızlandırılmış altı turda ilk an, yarı süre ve sona yakın doğru yanıtlar içerdi. Sabit zamanlar bağımsız formül testiyle, eşzamanlı yanıtlardaki ödüller sunucu zaman aralığıyla, tüm toplamlar kayıtlı puanlarla karşılaştırıldı. 21 ilerleme, 21 eski konum reddi, kilit yarışı ve geçici kümenin kapanışı doğrulandı.
- Docker Desktop başlatıldı. 54321 üzerindeki çalışan yığın quizoo-v2-windows projesine ait. Bu yığına V3 verisi yazılmadı. V3 için ayrı, izinli, geçici Supabase ortamı olmadan HTTP, özel Broadcast ve gerçek Google girişi doğrulanmadı. Üretim limiti değiştirilmedi.
- A varsayılan. VITE_ARENA_C=true seyrek deseni seçer. VITE_SIMPLE_ARENA=true desensiz B'ye öncelik verir. C için 4 kat CPU yavaşlatmada iki turda en yüksek mobil kare aralığı 500/17 ms, masaüstü 17/17 ms. Mobil yükleme uzun görevleri 254/219 ms, masaüstü 173/132 ms. Ölçülen sahnede 50 ms üzeri görev kaydı yok. Hız kazanımı kanıtlanmadı.
- P1 sınav ve ayrıcalıklı hesaplar kapalı kaldı. İleride uygulama ayrıcalıkları yalnız sunucuda doğrulanan kullanıcı UUID'si ile verilmeli. İstemci metadatası veya e-posta dizgesiyle rol verilmeyecek.

Birim 25/25, V3 10/10, varsayılan 12 geçti ve 23 koşullu atlandı. Son düz ok temizliği sonrası iki derleme geçti, giriş testlerinde 9 geçti ve e-posta kodu senaryosu atlandı. İlk masaüstü testinde kesirli piksel ölçüm farkı vardı. Animasyondan bağımsız yerleşim ölçülerinde hızlı seçim ve tekrar seçim geçti. Beş soru için bir şablon ve dört kopyanın otomatik doldurulması 390 px için 489 ms, 1366 px için 679 ms sürdü. İnsan hazırlama süresi ya da gerçek ağda kayıt süresi ölçülmedi. Yapay demo oda eylemi V3'te gizli. Kullanıcı listesinde başlığa göre filtre yok, soru bankası ve kayıtlar korunur. Ctrl veya Cmd + Enter yeni soru ekler.

Günlükler .test-output/curve-*.log içinde. Son aday geri alma kontrolü bb83c61 tabanına göre yapıldı. Yerel kaynak yaması veritabanı değişikliği yapmaz.


## Tarihsel kayıt • bb83c61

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
