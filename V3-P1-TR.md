# Quizoo V3 | Sınav Modu ve geliştirici yönetimi

Yerel inceleme dalı v3/competition-safe. P0 ed91203, sınav 96dd50b, yönetim 8afe48a. Üretime erişilmedi. Gerçek hesap atanmadı.

## Kurulum sınırları

V3-RELEASE-TR.md içindeki temel şema kontrollerinden sonra yalnız yetkili, izole ortamda scripts/release-sql altındaki 20261226000100_competition_v3.sql, 20261226000200_exam.sql ve 20261226000300_developer.sql sırasını izle. Her aday bir kez uygulanır. Otomatik migration dizininin dışındadır. Veri ve yetki envanteri farklıysa dur.

- Sınav için VITE_QUIZ_V3, VITE_EXAM ve quiz_private.rollout_v3.exam gerekir. Kayıtlı quiz seçildikten sonra oda sahibi kutuyu kendisi işaretler. Yeni sınav odası quiz_open_exam ile açılır. Zamanlı puan için P0 kapıları ayrıca gerekir. Eski istemciler görünürlük olayı göndermediği için aynı sürüm doğrulanmadan sınav yapma.
- Sayfa gizlenmesini tarayıcı bildirir. Sunucu iki bildirim arasında aynı açık soru içinde en az 3 saniye arar. İlk olay uyarı, ikinci olay sadece o anki cevapsız soruya kilit, üçüncü olay oda sahibine bildirim getirir. Katılımcı çıkarılmaz. Cevap silinmez. Arama veya yardımcı araçlar yanlış sinyal verebilir. Yenileme, çevrimdışı kalma, eksik bildirim ve istemci müdahalesi olay kaçırabilir. Bu bilgi disiplin kanıtı olarak kullanılmamalı. Sınav kayıtları katılımcıya bağlıdır. Canlıdan önce saklama süresi ve bilgilendirme onayı gerekir.
- Yönetim için VITE_QUIZ_V3, VITE_DEVELOPER ve quiz_private.rollout_v3.developer gerekir. Kimlik kayıtları boş başlar. Ayrı onaylı operatör, hedef hesapların UUID ve doğrulanmış Google kimliğini güvenli ortamda doğrulamalı. İki etkin slotun dışında yetki verilemez. Hesap bilgisi istemciye veya depoya eklenmez. Yetki kapatıldığında sonraki RPC tekrar denetler. Önceden görüntülenmiş özetler kendiliğinden geri alınamaz.
- Panelde sayfalı oda ve quiz özetleri, durumlar, toplamlar bulunur. Tek değişiklik işlemi açık onayla bekleme odasını kapatır. İşlem ve yetki değişiklikleri özel kayda yazılır. Başlamış oyunu kapatma, öğretmen başvurusu değiştirme, hesap silme, yetki dağıtma ve genel SQL erişimi yoktur.
- Geri alma için iki P1 adayı kuruluysa disable-p1.sql kullanılır. Yeni sınav açılışı ve geliştirici erişimi kapanır. Mevcut sınavların kuralları korunur. Önce odaları tamamla, sonra istemci bayraklarını kapat. P0 için disable-new.sql ayrı çalışır. Kayıtlar ve puanlar silinmez.

## Kanıt

- Node testleri 33/33 geçti. PGlite üzerinde iki slot, üçüncü hesap, anonim, doğrulanmamış ve sahte metadata, doğrudan tablo engeli, aynı oturumda iptal, kapanış onayı ve çift kapatma kontrolü sınandı.
- Chromium sentetik RPC testleri P1 açık 3/3, kapalı klasik akış 1/1. Vite iki yapılandırmada derlendi. AZ, TR, KA örnekleri ile 390 ve 1366 piksel görüntüler incelendi. Görünürlük olayı programlı üretildi. Fiziksel telefon çağrısı veya gerçek Google OAuth sınanmadı.
- scripts/rehearsal-exam.mjs yeni geçici PostgreSQL ortamında gerçek iki bağlantıyla kilit sırasını iki yönde sınadı. Rakip işlem kilidi bekledi. Cevap önce gelince puan korundu. Kilit önce gelince cevap reddedildi. Sahte cevap satırı oluşmadı.
- scripts/rehearsal-http.mjs --p1 ayrı temiz Docker ortamında tüm adayları kurdu. Sınav ve geliştirici kapalı, zamanlı puan, Rival ve özel yayın açıktı. Gerçek yerel GoTrue, HTTP ve WebSocket kullanıldı. Google kimliği sentetikti. Her grupta iki soru, tekrar istekleri, çakışan ilerletme, yeniden bağlanma, üye olmayan kanal reddi, sonuç ve sıralama denetlendi.

| Katılımcı | Kabul / tekrar | Cevap p50 / p95 / en yüksek (ms) | Özel yayın | CDC | Puan toplamı |
|---|---|---|---|---|---|
| 25 | 50 / 50 | 84 / 126 / 129 | 75/75 | 70/75 | 32000 |
| 50 | 100 / 100 | 151 / 196 / 204 | 150/150 | 150/150 | 66000 |
| 75 | 150 / 150 | 150 / 223 / 410 | 225/225 | 225/225 | 99905 |

**Ağ testi başarısız (çıkış 1).** İlk grubun ilk revizyonunda beş CDC teslimatı eksik. Önceki P0 provasında da toplam 445/450 görülmüştü. Kök neden kanıtlanmadı. Özel yayın 450/450, tüm sonuçlar sunucuyla eşleşti. Başarı eşiği değiştirilmedi. Eski CDC yolunu tek başına güvenilir kabul etme. Bir sonraki staging provasında başlangıç aboneliklerinin hazır olmasını ve ilk revizyon kaçınca bağımsız RPC güncellemesini doğrula. Üretim şeması, gerçek okul ağı, eski istemcilerle karma sınıf ve gerçek hesaplar henüz doğrulanmadı.

Yerel günlükler .test-output/p1-unit.log, p1-web.log, p1-off.log ve p1-http.log. Ekranlar exam-390.png, exam-1366.png, management-390.png ve management-1366.png aynı klasörde. Geçici Docker kaynaklarının kaldırıldığı doğrulandı.

## Yeniden deneme

Birim testleri için node --test tests/*.test.js tests/*.test.mjs çalıştırılır. Yerel Chromium provalarında QUIZOO_URL=http://127.0.0.1:43898 ve QUIZOO_PUBLISHABLE_KEY=sb_publishable_synthetic kullanılır. Playwright istekleri yakalar. V3, zamanlı oda, doğrulanmış ev sahibi, sınav ve geliştirici açıkken tests/exam.spec.js ve tests/management.spec.js, kapalıyken tests/p1-off.spec.js çalıştırılır.

Docker için her komutu ayrı temiz projede çalıştır. Başlangıç node scripts/rehearsal-stack.mjs start --base-only. Başarılı başlangıçtan sonra node scripts/rehearsal-exam.mjs veya node scripts/rehearsal-http.mjs --p1 seçilir. Her koşunun finally adımında node scripts/rehearsal-stack.mjs stop çalıştırılır. Yalnız quizoo-v3-rehearsal-20261226 ve 56321/56322/56324/56325 kullanılır.
