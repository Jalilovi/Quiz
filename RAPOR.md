# Quizoo V2 · Teknik teslim ve test raporu

12 Aralık 2026 · Sezar Labs

## Kaynak ve kapsam

Gotham V2.1 inceleme betiğinin gösterdiği `D:\FAZ'S WEB\Quizoo-V2-Polish-Windows\Quizoo-V2` dizinindeki Windows-Kurulum.txt, 88520b0 derlemesini doğruluyor. Bu paket derlenmiş JS, CSS, marka dosyaları ve yerel Supabase yapılandırması içeriyor. Özgün geliştirme deposu ve kaynak haritaları bulunamadı. Düzenlenebilir src/app.js ve src/base.css bu paketten geri kazanıldı. Üst düzey işlevler adlandırıldı. Bazı yerel değişkenler hâlâ kısa, Supabase istemcisi ve KaTeX hazır modüller. Orijinal paket ayrı Git geçmişinde korundu. Mascots veya yayındaki Canlı Quiz kullanılmadı.

Gotham 865b852 altındaki src/motion belgeleri ve bağımsız modül esas alındı. İmza yükleyicisi modül, oturum ve profil hazırlığını izliyor. Veri bekleyen sayfalarda iskelet kullanılıyor. Bekleme süresi eklenmedi. AZ, TR, KA ile açık/koyu tema korunuyor.

## Modeller

D:\Quizoo-3D altındaki GLB ve stüdyo görselleri incelendi. tests/models.json kaynak konumlarını, SHA-256 değerlerini ve klipleri içerir. Raven güncel exports sürümüdür. Velis-Fix ve Zyne-Fix kullanıldı. Altı GLB'de Khronos doğrulaması sıfır hata ve sıfır uyarı verdi. 48 klip dokuzar zaman noktasında Three.js ile örneklendi. Kemik hareketleri ve sonlu geometri sınırları kontrol edildi. Önemli bir yeni kusur saptanmadı. Orijinaller değiştirilmedi.

| Profil anahtarı | Karakter | Seçim | Başarı |
|---|---|---|---|
| book | Orion | Select | Victory |
| calculator | Kairo | Greet | Victory |
| pen | Lynx | Select | Victory |
| eraser | Raven | Select | Acknowledge |
| lamp | Velis | Select | Celebrate |
| globe | Zyne | Select | Celebrate |

Raven için bağımsız zafer klibi bulunmadığından onay jesti seçildi. Eski compass, telescope ve knight değerleri korunur. Kayıt mevcut RPC üzerinden yapılır. Canlı yanıtta yalnızca teslim durumu gösterilir. Öğretmen ekranındaki doğruluk ve puan bilgileri sonuç aşamasına bırakıldı. Bireysel pratikte geri bildirim sunucunun değerlendirmesinden sonra gelir. SQL, puan hesabı, oda saati ve SezAc bağlantı kuralları değiştirilmedi.

Three.js ayrı ve isteğe bağlı yüklenir. Kürsüde üç karakter tek WebGL bağlamından çizilir. Önbellek mobilde iki, masaüstünde üç model hedefler. Görünmeyen sahneler durur. Hareket azaltma, veri tasarrufu veya WebGL hatasında statik görsel kullanılır.

## Doğrulama

- Değişiklik öncesinde 1366 ve 390 pikselde giriş, ana sayfa ve bağlantısız pratik hata ekranı denendi. Hazır test paketi yoktu.
- Vite üretim derlemesi başarılı. Node model testlerinin 6/6'sı geçti. Son Chrome koşusu docs/regression.txt içindedir. Satırlarda belge genişliği, ekran genişliği ve istenen WebGL bağlamı sayısı bulunur. Test komutu `python tests/regression.py home:1366 guest:1366 home:390 guest:390 profile:1366 practice:390 teacher:390 fallback:390`.
- İzole tarayıcıda dil, tema, ses menüsü, örnek e-posta oturumu, yapılandırılmamış Google uyarısı, profil ve çerçeve kaydı, eski avatar, misafir PIN, lobi, sayaç, tek cevap, sonuç, SezAc yönlendirme adresi, öğretmen paneli, soru ekleme, oda açma, iptal penceresi, kürsü ve analiz denendi. Gerçek servisler yerine sentetik HTTP yanıtları kullanıldı. WebSocket dış bağlantıları engellendi.
- Mobil pratikteki 31 piksel taşma, profil platformunun konumu ve kaynak adlandırması sırasında oluşan ana sayfa hatası düzeltildi. Son koşuda sayfa ve konsol hatası görülmedi. İlk yazılımsal WebGL çekiminde ReadPixels performans uyarıları çıktı. İlk masaüstü profil video çekimi zaman aşımına uğradı. Altı karakter yeniden ekran görüntüleriyle doğrulandı. Misafir ve kürsü WebM kayıtları FFmpeg ile çözüldü. Kayıtlar son görsel düzeltmelerden önceki test koşusuna aittir.

## Açık kalan doğrulamalar

Docker motoru çalışmadığından gerçek Supabase, çok cihazlı Realtime, bağlantı sonrası oda kurtarma, kalıcı kayıt, öğretmen onayı, Google OAuth ve posta teslimi uçtan uca doğrulanmadı. Tüm 228 soru, CSV, gerçek SezAc oturumu, düşük donanım FPS/bellek ölçümü, fiziksel telefon, Safari, Firefox ve her animasyon karesinin elle kontrolü kapsam dışında kaldı. Temiz makinede npm ci denenmedi. Yerel bağımlılıklar önbellekten kuruldu. Üretim verisine erişilmedi, dağıtım ve uzak Git işlemi yapılmadı.

## Kurtarma

Yerel Git etiketleri polish-88520b0 ve living-final. Orijinal paket 09e7768, kaynak ve varlıklar cba9d4d, 3B entegrasyon ea3670e, hareket ve görsel katman 83b4607. Arşivdeki Quizoo.bundle dosyasından ayrı klasöre `git clone Quizoo.bundle Quizoo-Recovered` ile dönülebilir. Çalıştırma ve gelecek dağıtım adımları README.md içindedir.
