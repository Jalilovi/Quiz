# Sınav kilidi ve ilk CDC bildirimi

## Kilit ekranı · 9168969

Kilitli, henüz cevaplanmamış aktif soruda mor Quizoo sahnesi, dekoratif özgün kilit, soru sayacı ve kısa bekleme metni gösterilir. Üçüncü olay bildirimi korunur. Metinler AZ/TR/KA. Soru, seçenek, puan ve seri gösterilmez. Sonraki soruda sahne kaldırılır. Cevap, yaptırım, puan ve öğretmen işlemleri değişmedi.

Vite derlemesi ve Sınav Modu/yönetim Chromium testleri 9/9. Altı kilit görünümü 360, 390, 1366 px genişlikte açık ve koyu temalarla sınandı. Koyu testlerde hareket azaltıldı. Başlık, durum, dekoratif SVG, taşma, seçeneklerin gizlenmesi ve sonraki soruya dönüş doğrulandı. Ekranlar .test-output/locked-{360,390,1366}-{light,dark}.png. Bu koşuda gerçek telefon veya ekran okuyucu kullanılmadı.

## CDC bulgusu ve düzeltme

İki ayrı, boş, yalnız yerel V3 Docker ortamı. P0 ve P1 adayları kurulu, sınav ve yönetim kapalı. Sentetik GoTrue, PostgREST ve Realtime. İki kanalı birlikte izleyen test, uygulamanın tek kanal tercihinden farklıdır. Gerçek Google girişi, üretim ve okul ağı kullanılmadı.

1. Eski katılım şekliyle **445/450 CDC, çıkış 1** yeniden üretildi. 25 kişilik ilk odanın 0–4 numaralı istemcileri kanal katılım onayını ilk ilerletme isteğinden en az 946 ms önce almıştı. İlk ilerletme başladığında bu beşinde postgres_changes sistem onayı yoktu. Diğer 20 istemcide onay vardı. İlk revizyonu yalnız aynı beş istemci kaçırdı. Sonraki revizyonlar tamdı. Özel Broadcast 450/450 idi.
2. Kanal katılımı PostgreSQL değişiklik akışının hazır olduğu anlamına gelmiyordu. İlk beş aboneliğin sunucu içindeki gecikme nedeni ayrıca kanıtlanmadı. Eski kanal yolu için postgres_changes_options.wait=true ve timeout=5000 seçildi. Böylece hazır onayından sonra mevcut SUBSCRIBED işleyicisi yeniden RPC ister. Yanıtı beklerken lobi sorguları sürer. Sabit bekleme eklenmedi. Özel kanal ve zamanlayıcı değişmedi.
3. Temiz ikinci koşuda tüm ilk sistem onayları ilerletmeden önce geldi. **CDC 450/450 ve özel Broadcast 450/450, çıkış 0**. Tekrarlanan teslimat da hata sayılır. Teslimat ölçütü aynı kaldı. İlk denemede başarısız olan koşu kayıtlarda korunur.

| Oyuncu | CDC önce / sonra | Özel yayın sonra | Cevap / tekrar | Cevap p50/p95/en yüksek ms | Bildirimsiz başlangıç / final en yüksek ms |
|---|---|---|---|---|---|
| 25 | 70 / 75 | 75/75 | 50 / 50 | 102 / 151 / 152 | 5193 / 5226 |
| 50 | 150 / 150 | 150/150 | 100 / 100 | 93 / 122 / 135 | 5268 / 5209 |
| 75 | 225 / 225 | 225/225 | 150 / 150 | 181 / 238 / 316 | 5097 / 5229 |

## Teslimat ve toparlanma farklı ölçümlerdir

Olaylar kabloda sayılırken her katılımcı için ayrı bir gözlemci iki kanalı da kullanmadan, 250 ms kontrol döngüsü ve uygulamanın roomPollDelay/shouldPollRoom yardımcılarıyla gerçek öğrenci RPC'sini okudu. Ölçüm ilerletme işlemi döndükten sonra başlar. Bağlı görünen kanal, tam sorgu aralığı ve gruba dağıtılmış 0–999 ms sapma modellendi. İlk soru ve final puanı iki koşuda da tüm gruplarda doğrulandı. 150 katılım, 75 farklı oyuncuya kadar. Bu ayrı gözlemciler cevap göndermedi. Bildirimsiz senaryoda tüm oyunculara eşit cevaplama süresi kaldığını kanıtlamaz. En uzun 5,268 s toparlanma kısa sorular için risktir.

Ayrıca yerel Chromium testi, gerçek uygulama koduyla taklit kanal yanıtını bekletirken ikinci lobi RPC'sini ve bildirim olmadan katılım onayı sonrası soruya geçişi doğruladı (1/1). Tam Node testleri 33/33. Yetkisiz kanal her grupta reddedildi. Ağ testi puan, sıra, yinelenen cevap, tekrar bağlanma ve iki eşzamanlı ilerletme kontrolünü de korur.

## Tekrar ve yayın koşulları

Her koşuyu sıfırdan ayrı kümede yap. Önce node scripts/rehearsal-stack.mjs start --base-only. Başarılı başlangıçtan sonra node scripts/rehearsal-http.mjs --p1 --diagnose eski kontrolü, aynı komuta --wait-cdc eklenmesi yeni adayı ölçer. Her koşunun finally adımında node scripts/rehearsal-stack.mjs stop çalıştır. İki küme de temizlendi. Yerel kanıtlar .test-output/cdc-trace.log, cdc-ready.log, cdc-web.log, lock-web.log, lock-unit.log.

Ayrı ve yetkili staging ortamında gerçek Realtime sürümünün hazır onayını desteklediğini, okul ağını, kısa soru başlangıcını ve kesinti davranışını sınamadan yayın kararı verme. Ayarı geri almak için yalnız CDC commitini geri çevir. Kilit ekranı bağımsızdır. Main, canlı veritabanı ve V2 ortamı değiştirilmedi.
