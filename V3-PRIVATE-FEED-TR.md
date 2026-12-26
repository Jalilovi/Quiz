# V3 • Özel oda yayını (yayın öncesi aday)

**Varsayılan KAPALI.** Yalnız VITE_QUIZ_V3=true ve VITE_PRIVATE_ROOM_FEED=true birlikte derlenirse aday etkinleşir. Üretim veya şema güncellemesi yapılmadı. Diğer derlemelerde mevcut `postgres_changes` aboneliği aynen kalır.

## İstemci sınırı

Özel `room:<uuid>` kanalı sadece `UPDATE` bildirimini dinler. Oda kimliği ve güvenli, artan revizyon doğrulanır; başka oda, bozuk, yinelenen ve sırası geçmiş bildirim etkisizdir. Bildirim oyun durumu, puan veya yanıt değildir; sadece mevcut role özel `quiz_student_room`/`quiz_host_room` RPC'sini tetikler. Mevcut bağımsız oda senkronizasyon kapısı eşzamanlı RPC'leri birleştirir; geç gelen route yanıtları işlenmez. Bağlantı/kopma sonrası yeniden abonelik mutlaka güncel snapshot ister. Mevcut 250ms kontrol saatinin seyrek (oyuncu 4–5s, oda sahibi 1.2s) RPC ve deadline fallback davranışı korunur. Erişim reddinde ikinci bir kanal açılmaz. SDK'nin konu başına kanal cache'i nedeniyle aynı konu yeniden açılmadan önce kaldırma beklenir; kaldırma başarısız kalırsa stale kanal kullanılmaz ve RPC polling devam eder. Üretimde CDC ve Broadcast eşzamanlı istemci aboneliği yapılmaz.

## Sunucu güvenliği ve dağıtım

Mevcut `scripts/local-sql/rehearsal-broadcast.sql` yalnız son önceki boş, izole prova için kullanıldı; burada yeniden çalıştırılmadı, migration değildir. Orada private kanal için RLS select kuralı `quiz_feed_allowed(room)` ile sunucu tarafında üye/oda sahibi kontrolü yapmış; trigger yalnız `room_id` ve `revision` yayınlamıştı. Önceki prova 450/450 özel Broadcast, 445/450 CDC teslimatı, dış üye `CHANNEL_ERROR` ve doğru 300 benzersiz yanıt göstermişti (ayrı `V3-HTTP-TR.md`). Bu, yeni tarayıcı adayında gerçek uçtan uca bağlantı veya üretim RLS garantisi değildir.

Canlıdan önce ayrı staging ortamında tam policy/grant envanteri (özellikle mevcut geniş SELECT/INSERT izinleri), üye ve oda sahibi ile yetki reddi, yetki kaldırma/kanal cache'i, sahte istemci publish yasağı, secret ve kişisel veri sızıntısı olmadığını denetle. Trigger'ın mesaj ekleme arızasının oda ilerleme işlemini geri almaması güvenceye alınmalı; önceki test-only DDL'yi canlıya taşımayın. Gerçek hosted Supabase private kanal ayarları, Google OAuth, okul Wi-Fi ve gerçek telefonlar ile ayrıca prova gerekir. Varsayılan CDC'nin çalışması korunur. Geri dönüş: flag'i kapatıp build yeniden alın (SQL olmadığı için veri silme yok); ayrı staging trigger/policy kaldırma planı altyapı yöneticisi tarafından incelenir. `git revert` ile bu aday bütün olarak geri alınabilir. Gerçek kanal/SQL dağıtımından önce açık kullanıcı onayı şarttır.

## Bu adaya ait doğrulama

- Node birim testleri 28/28; yeni adapter testleri geçersiz/tekrar/sırası geçmiş bildirim, kopma/rejoin, aynı route için asenkron cleanup ve başarısız teardown fallback.
- Gerçek V3 kullanıcı `/Quiz/#/room/<id>` akışı, bundled Supabase JS, yalnız Playwright mock Websocket ve sentetik zamanlı RPC fixture: flag açıkken tek private kanal, flag kapalıyken gerçek CDC abonelik config'i; ilk bildirim kaybından sonra oyuncu polling ile güncel sonucu görür. Adayda tekrarlı/geriye giden/yanlış oda/bozuk olay ek RPC oluşturmadı; simüle socket kapanışından sonra rejoin doğru snapshot aldı, yalnız bir cevap RPC'si çağrıldı, final skor ve route leave/cleanup doğrulandı. İki build ve iki browser test başarılı. Bu mock, gerçek WS sunucusuna yeni yük testi değildir.
- Kanıt: `.test-output/feed-unit.log`, `feed-private-build.log`, `feed-private-run.log`, `feed-cdc-build.log`, `feed-cdc-run.log`. No backend writes, no push or deployment.
