# Quizoo V2 · The Living Classroom

**Hızlı görünüm** — Node.js 22.12+ ile ZIP'i tamamen çıkarın ve Onizleme.cmd dosyasını açın. http://127.0.0.1:4190/ adresinde ana sahne, altı karakter, dil, tema ve giriş ekranı incelenebilir. Bu mod ağ üzerinden veritabanı bağlantılarını engeller. Hesap, PIN ve soru havuzu için yerel Supabase gerekir. Ctrl+C ile kapatın.

**Yerel uygulama** — Docker Desktop ve önbellekte Supabase CLI gerekir. Çalışan yerel Quizoo projesinde önce `node serve-local.mjs` kullanın. http://127.0.0.1:3000/ adresine gidin. İlk kurulumda orijinal Baslat.cmd, quizoo-v2-windows yerel projesini başlatır ve bekleyen eski SQL dosyalarını yalnızca yerelde uygular. Mevcut yerel veriniz varsa önce yedekleyin. Bu sürüm yeni SQL gerektirmez. Google ve e-posta teslimi sağlayıcı ayarlarına bağlıdır.

**Geliştirme** — `npm.cmd ci`, `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build`. Dev sunucusundaki anahtar yer tutucudur. Çalışan yerel API için derlemeden sonra serve-local.mjs kullanın. Testler için Python 3, Playwright ve Chrome gerekir. `python -m pip install playwright` ardından `python tests/regression.py` çalıştırın. Sonuçlar .test-output altındadır. Gerçek ağ istekleri test verileriyle karşılanır.

**İleride yayınlama** — Yetkili hazırlık ortamında QUIZOO_URL değişkenine son eğik çizgi olmadan HTTPS Supabase kökenini, QUIZOO_PUBLISHABLE_KEY değişkenine yalnızca sb_publishable_ ile başlayan açık istemci anahtarını verin. Yönetici anahtarı kullanmayın. Derlemeyi yeniden oluşturun. RLS, RPC, Realtime, anonim giriş, izinli OAuth dönüş adresleri ve öğretmen rollerini hazırlık ortamında sınayın. Onay sonrası yalnız dist içeriği HTTPS statik sunucuda kullanılmalıdır. GLB için model/gltf-binary ve WebP için image/webp sunun. Eski veritabanına SQL dosyalarını topluca uygulamayın.

Kaynak kökeni, test sınırları ve kurtarma için RAPOR.md dosyasına bakın. docs/media görselleri ve videoları sentetik veri kullanır.
