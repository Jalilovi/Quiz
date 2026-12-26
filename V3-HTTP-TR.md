# V3 • HTTP ve Realtime provası — 26 Aralık

**Karar:** Canlı yayın onayı için yeterli kanıt yok. Çalışan arayüz src/app.js içindeki postgres_changes yolunu kullanıyor. Ayrı özel Broadcast deneyi yalnızca prova kümesinde çalıştı. Uygulama bu kanala geçirilmedi.

## Ölçümler

| Katılımcı | Tekil / tekrar | Doğru / yanlış | Puan | Özel Broadcast | postgres_changes | Yanıt ms | Ara sonuç ms |
|---|---|---|---:|---|---|---|---|
| 25 | 50 / 50 | 32 / 18 | 32.000 | 75/75 | 70/75 | 133/170/173 | 104/158/166 |
| 50 | 100 / 100 | 66 / 34 | 66.000 | 150/150 | 150/150 | 129/185/194 | 179/261/273 |
| 75 | 150 / 150 | 100 / 50 | 100.000 | 225/225 | 225/225 | 217/287/292 | 269/393/421 |

Süreler p50 / p95 / en yüksek. Bir olay bir oyuncuya ulaşan benzersiz oda revizyonudur. Başlangıç, sonraki soru ve final olmak üzere üç revizyon beklendi. İlk koşu postgres_changes eksiği nedeniyle başarısız olarak kaydedildi. Beş saniyelik son beklemede eksik beş olayın nedeni ve hangi revizyonlar olduğu saptanmadı. İlk denemeyi tekrarlayarak sonucu değiştirmedik. Aynı kümede kalan gruplar için revizyon başına sayaç ekledik. 50 ve 75 kişide üç revizyon da eksiksizdi. Toplamlar 450/450 ve 445/450. Kanalın abone olması teslimat sayılmadı.

## Kapsam

- Önbellekteki PostgreSQL 17.12.0.006, GoTrue v2.199.0, PostgREST v16.7, Realtime v2.190.3 kullanıldı. Yeni proje ve ağ quizoo-v3-rehearsal-20261226, yalnız IPv4 loopback. V2 kimlikleri ve verileri kullanılmadı. İlk Realtime işlemi zorunlu METRICS_JWT_SECRET eksikliğinden durdu. Yalnız o servis yeni geçici anahtarla düzeltildi. Başlatıcı bu ayarı içeriyor.
- Gerçek yerel GoTrue erişim belirteçleri, HTTP RPC ve WebSocket istemcileri kullanıldı. Otomatik doğrulanan sentetik e-posta sahibi ve anonim oyuncular vardı. Son grupta 70 anonim, 5 sentetik kayıtlı oyuncu kullanıldı. Yerel geçici Auth sınırı 100 idi. Üretim limiti değişmedi. Bu, 75 yeni misafirle aynı okul IP'sinden giriş kanıtı sağlamaz.
- Oda izni kapalıyken sıradan hesap reddedildi. Açıkken aynı hesap oda açtı. Misafirin öğretmen erişimi ve dış oyuncunun oda erişimi reddedildi. Üye olmayan özel abonelik ilk koşuda CHANNEL_ERROR verdi. Son iki koşuda izin reddi ayrıca doğrulandı. Olumlu abonelikler her iki yolda 25, 50 ve 75 kişide kuruldu. Özel kanalda sadece oda kimliği ve revizyon gönderildi. Doğrudan PostgREST ve yerel WebSocket yönlendiricisi kullanıldı, Kong ve üretim TLS yolu denenmedi.
- 5 ve 6 saniyelik iki soru, sunucu saatiyle 4 saniyelik ara sonuçlar, çakışan ilerleme çağrıları, oyuncu başına farklı şıkla tekrar ve her grupta bir oyuncunun kanalını yeniden açması denendi. Aktif soruda kişisel sonuç ve puan görünmedi. 150 finalde istemci skoru ve sıra oda sahibiyle eşleşti. Nihai SQL kontrolünde üç oda da finished, 300 tekil yanıt ve 198.000 toplam puan doğrulandı. Cevaplar hızlı aralıkta gönderildi. İlerleme istemci betiğince zamanlandı. Tarayıcının otomatik ilerleme kodu ve bağlantı kaybına karşı yedek sorgulaması bu deneyde çalıştırılmadı.
- Kayıtlar .test-output/http-proof.log, http-remaining.log, http-totals.log dosyalarında. Dört V3 konteyneri ve ağ kaldırıldı. Kimlik kaydı clean=true oldu. V3 adına ait kalıcı birim yok. V2 ağ geçidi son kontrolde sağlıklıydı.

## Yalnız yeni ve boş yerel prova için

Windows, Node 26 ve Docker Desktop desktop-linux bağlamı, mevcut npm bağımlılıkları ve önbellekteki dört tam imaj etiketi gerekir. Proje kökünde .test-output klasörü olmalı. Harici proje adresi veya kimlik bilgisi girmeyin. Toplam dört port gerekir. 56321 PostgREST, 56322 PostgreSQL, 56324 GoTrue, 56325 Realtime içindir. Makinenin yerel Docker yöneticisi test sırlarını görebilir. Gerçek kimlik veya veri kullanmayın.

1. node scripts/rehearsal-stack.mjs start boş kümeyi kurar. Başlangıç kaydı ve rastgele etiket eşleşmeden sonraki adımlara geçilmez.
2. node scripts/rehearsal-http.mjs yalnız bu projede çalışır. Betik hesap ve oda oluşturur, özel test politikasını kurar, geçici yetki kapısını sınar. Testteki local-sql/rehearsal-broadcast.sql üretim migration dosyası değildir. Eksik teslimat hata kodu üretir.
3. Hata halinde de node scripts/rehearsal-stack.mjs stop çalıştırın. Kimlik kaydını öncesinde silmeyin. Komut yalnız kayıtlı konteyner ve ağı doğrulayarak kaldırır. Genel Docker temizliği gerekmez.

Sonraki karar için ilk 25 istemcinin soğuk aboneliğinde kaybolan revizyonları ve yeniden sorgulama yolunu tarayıcıda izleyin. Google OAuth, okul Wi-Fi, gerçek cihaz ve yayın öncesi yetki incelemesi ayrı kalıyor.
