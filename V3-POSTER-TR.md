# Oyuncu geçişi — yerel GO

8c06685 üzerine ayrı değişiklik. Oyuncu odasında finale kadar hazır karakter görseli kullanılır. Özel renk ve aksesuarlar bu sırada görünmez, seçim saklanır. Finalde normal 3D ve hareket azaltma davranışı geri gelir. Öğretmen, avatar seçimi, oda protokolü ve puanlama değişmedi. Geri dönüş için bu tek commiti geri al.

## 950 ms kontrolü

Tek işçi, kurulu Chrome varsayılan başsız profil ve Chromium başsız SwiftShader. Orijinal tests/cdc-ready.spec.js iki profilde de 5/5. Arşivdeki aynı test de aynı yeni derlemeye 5 kez koştu, ayrı sürüm karşılaştırması sayılmadı. WebGL kapatılmadı. Ayrı ölçümde her profil için bir soğuk ve dört sıcak koşu, GLB isteği yok. Taklit WebSocket katılım yanıtı gönderiminden itibaren ms. İlk görünüm ilk seçeneğin pozitif genişliği, ikinci kare çizim için yaklaşık göstergedir.

| Profil | Onay | Soru RPC yanıtı | 4 seçenek DOM | İlk görünüm | İkinci kare |
|---|---|---|---|---|---|
| Chrome | 7–16 | 18–35 | 23–40 | 58–81 | 63–85 |
| SwiftShader | 7–24 | 22–71 | 27–76 | 71–126 | 76–130 |

Birim 36/36, Pages profilleri 14 klasik + 1 kapalı + 1 güvenli SezAc + 1 CDC + 18 V3 + 9 tam = 44/44. Vite üretim derlemesi sentetik uçla geçti. Altı karakter seçimi ve kayıt, 390/1366 statik soru portresi, kazananın kişiselleştirilmiş görünümü, 1366 final tuvali ve podyum kontrol edildi.

## Ayrı gerçek yerel ağ provası

Boş V3 kümesi, sentetik GoTrue, PostgREST ve Realtime. rehearsal-stack.mjs start --base-only ardından rehearsal-http.mjs --p1 --diagnose --wait-cdc, sonunda stop ve clean=true. Bu ölçüm tarayıcı çizim süresini içermez.

| Katılım | Cevap + tekrar | CDC | Özel Broadcast | Puan toplamı | Cevap p95 ms |
|---|---|---|---|---|---|
| 25 | 50 + 50 | 75/75 | 75/75 | 32000 | 167 |
| 50 | 100 + 100 | 150/150 | 150/150 | 66000 | 248 |
| 75 | 150 + 150 | 225/225 | 225/225 | 100000 | 305 |

150 sonuç doğrulandı. Yetkisiz özel abonelik reddedildi. Bildirim almayan kontrol istemcileri en geç 5245 ms içinde güncellendi. Saha için bu gecikme riski sürüyor. Fiziksel düşük güçlü telefon, okul WiFi, gerçek Google ve üretim doğrulanmadı. Yerel kanıtlar .test-output/poster-*.log, poster-*.png ve arena-final1-*.png.
