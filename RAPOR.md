# Quizoo V2 Polished · The Living Classroom

12 Aralık 2026

## Sürümün kapsamı

Gotham V2.1 incelemesinin işaret ettiği Quizoo-V2-Polish-Windows paketindeki Windows-Kurulum.txt, 88520b0 derlemesini doğruluyor. Paket derlenmiş JavaScript ve CSS içeriyordu. Uygulama kodu bu dağıtımdan geri kazanıldı. Bazı yerel değişken adları kısa kaldı. Supabase ve KaTeX dağıtım modülleri kullanılıyor. GitHub ana dalındaki Core v1 bağlantısı ve isteğe bağlı e-posta kodu akışı korundu. Sezar Motion kaynağı Gotham 865b852 sürümüdür.

## Altı karakter ve performans

Orion, Kairo, Lynx, Raven, Velis ve Zyne için GLB, WebP ve doğrulama özeti depodadır. Velis ve Zyne için düzeltilmiş dosyalar alındı. tests/models.json içerisinde kaynak yolları, SHA-256 değerleri ve 48 klibin adları yer alır. Kairo seçimde Greet, Raven ödül anında Acknowledge kullanır. Diğer karakterler uygun Select, Victory veya Celebrate kliplerini oynatır.

Three.js ayrı yüklenir. GLB yüklemesi sahne görünür olduğunda başlar. Kartlar statik görselle açılır, aynı anda tek WebGL bağlamı kullanılır. Gizli sekmelerde çizim durur. Mobil önbellek, çözünürlük ve kare hızı sınırlıdır. Hareket azaltma ve WebGL yokluğu durumunda statik görsel kalır. Dosyalar görsel ve iskelet bütünlüğünü korumak için yeniden sıkıştırılmadı. Gerçek telefonlarda FPS, pil ve ısınma ölçülmedi.

## Şema uyumluluğu

Pages yapılandırması VITE_QUIZ_SCHEMA=v1 ile mevcut sunucuyu kullanır. Üretim kataloğunda 12 soru görüldü. 228 soruluk V2 veri kümesi yalnızca ayrı SQL arşivinde bulunur. Üretime yeni SQL uygulanmadı.

Mevcut şemada Orion, Lynx ve Velis değerleri sunucuda tutulur. Kairo, Raven ve Zyne için eski servise book gönderilir. Bu üç seçimin ayrıntısı ve çerçeveler hesaba göre yalnız o tarayıcıda saklanır. Farklı cihazda veya öğretmen kürsüsünde Orion görünebilir. Eski compass, telescope ve knight değerleri kabul edilir. Eski sunucuda V2 profil geçmişi ve ayrıntılı analiz RPC'leri çağrılmaz. Öğretmen oda geçmişi, mevcut bitiş raporu ve puanlar korunur. Canlı oyunda yanıtın doğruluğu sonuç ekranına kadar gösterilmez.

## Doğrulama sınırları

Model doğrulama ve hareket örnekleme, PGlite rol ve oda testleri, Chromium masaüstü ve telefon emülasyonu, AZ/TR/KA, temalar, profil, PIN, geri sayım, cevap kilidi, sonuçlar ve SezAc yönlendirmesi sınandı. SezAc Core dosyaları aynı SHA-256 değerine sahipti. Tarayıcı kontrolleri sentetik hesaplar, yerel SQL ve taklit API yanıtları kullandı. Docker çalışmadığından gerçek Realtime, Google hesabıyla başarılı giriş, posta teslimi ve fiziksel sınıf ağı doğrulanmadı. OAuth iptal dönüşü, kod doğrulama ve bağlantı yeniden kurma akışları yerelde sınandı. Yayın durumu bu dosyanın tarihinden sonra GitHub Actions ve çalışan Pages adresinden kontrol edilmelidir.
