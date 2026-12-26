# 28 Aralık yarışması için yerel doğrulama

Temel sürüm 96a1e6c. P0 değişiklikleri 03557d9. V3 ve sunucu pilotu isteğe bağlı kalır. Canlı ortamda değişiklik yok.

- V3 tarayıcı koşusunda 8/8 geçti. 390 ve 1366 pikselde oda, PIN, otomatik ve elle ilerleme, kapanış özeti, oyuncu gizliliği, sonuç, taslaklar ve Google yönlendirme iptali sınandı. Sonrasında yalnız kaynak yazısının kontrastı ve isteğe bağlı arka plan değişti. Varsayılan koşuda 12 geçti, 19 koşullu test atlandı. Birim testlerinde 25/25 geçti.
- Taslaklar tarayıcının yerel deposundadır. Uygulama hesaplara göre ayırır. Aynı tarayıcı profilinin yerel depolamasına doğrudan erişen kişilere karşı şifreleme sağlamaz. Paylaşılan cihazlarda ayrı tarayıcı profili kullanın. Depo silinirse taslak kaybolur. Başarılı sunucu kaydı yalnız gönderilen sürümü kaldırır.
- VITE_SIMPLE_ARENA=true yalnız geometrik deseni kaldırır. Geri dönüş için değişkeni kaldırıp derleyin. QUIZ_ARENA_PROFILE=true ile yerel Chromium ölçümü yapılır. Her iki varyantta iki genişlikte iki tur geçti. 4 kat CPU yavaşlatmada 1,6 saniyelik sahne örneklerinde 50 ms üzerinde uzun görev kaydedilmedi. Yükleme dahil en uzun görev A için 179 ms, B için 279 ms. Mobil ilk sırada çalışan varyantta 707 ve ters sırada 966 ms kare aralığı görüldü. İkinci sıradaki mobil örnekler ve masaüstü 17 ms. Nedeni belirlenmedi. Gerçek telefonda performans garantisi yok.
- Yerel kanıtlar .test-output altında p0.log, p0-unit.log, p0-default.log, perf-*.log, repeat-*.log ve PNG dosyalarıdır. Geri alma için temiz dalda son görsel commit ve ardından 03557d9 sırayla git revert ile geri alınabilir. Veritabanı işlemi gerekmez.
- Yarışma öncesi gerçek Google girişini, okul ağında aynı IP ile katılımı ve bağlantı dönüşünü ayrıca doğrulayın. Bu turda gerçek hesap, üretim veya yük testi kullanılmadı. Mevcut güvenli sürüm ve varsayılan desen önerilir.

## Sınav Modu P1 taslağı

Uygulama yok. Varsayılan kapalı kalmalı ve yarışmada açılmamalı. Oda başlarken katılımcıya kurallar gösterilmeli. Yalnız açık soruda, kısa görünmezlikleri eleyen ve aynı kaybı tek olay sayan bir eşik kullanılmalı. Eşik fiziksel cihaz denemesinden sonra belirlenmeli.

1. İlk olayda oyuncuya özel uyarı.
2. İkinci olayda yalnız o an hâlâ açık ve yanıtsız olan soru sunucuda kilitlenir. Önceden kabul edilen yanıt ve puan değişmez. Olay, yanıt ve geçiş aynı oda ve soru sürümü üzerinden sıralanmalı.
3. Üçüncü olayda yalnız oda sahibine bildirim. Otomatik puan silme yok.

Tekrar bağlantıda olay kimliği ile çift sayım önlenmeli. Normal odalarda olay toplanmamalı. Sekme görünürlüğü kopya kanıtı değildir. Arama, ekran kilidi, erişilebilirlik araçları ve sistem pencereleri yanlış uyarı üretebilir. URL veya başka uygulama bilgisi toplanmamalı. Eşik, saklama süresi, itiraz ve öğretmen müdahalesi onaylanmadan etkinleştirilmemeli.
