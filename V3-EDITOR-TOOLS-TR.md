# Quizoo V3 · Editör araçları

Başlangıç 554e93e, yerel v3/competition-safe. Yalnız V3 editörü değişti. Studio, oyun, oda, oturum, sunucu, yayın ve mevcut veri biçimleri korunuyor.

- Soruyu mevcut sürükleme, yukarı/aşağı ve Alt+Shift+yön kısayollarına ek olarak **Yeni sıra** seçip **Taşı** ile doğrudan konumlandır.
- Aktif sorunun 5–600 saniye aralığındaki süresini **Araçlar** menüsünden tüm sorulara uygula. Tek işlem olarak geri alınabilir. Yeni soruların varsayılanı hâlâ 20 saniye.
- **Quizi kopyala** geçerli içeriği yeni bir yerel taslağa yazar. Kaydetmeden önce sunucu kimliği yoktur. İlk kayıtta quiz_id null gider. Yerel yazma başarısızsa eski taslak açık kalır.
- Önizleme oyuncu ve oda sahibi görünümlerini sunar. Oyuncu seçimi yalnız yereldir. Doğru cevap ve açıklama açıkça istenene kadar gizlidir. Soru veya görünüm değiştiğinde tekrar gizlenir. Dış görsellerin yerine bilgi metni gösterilir.
- Geri al / yinele için Ctrl veya Cmd + Z, Shift + Z ya da Ctrl + Y. Aynı alandaki 850 ms içindeki ardışık yazılar gruplanır. Geçmiş en fazla 24 adım ve yaklaşık iki milyon JSON karakteridir. Yeni gerçek düzenleme yinelemeyi temizler. Geçmiş bellektedir. Taslak veya hesap geçişi, yenileme ve başarılı sunucu kaydında sıfırlanır. Taslak kurtarma önceki yerel mekanizmayı kullanır.
- **JSON indir** editördeki tek quizin güncel halini ve cevap anahtarını içerir. Kullanıcı, oda ve quiz kimlikleri dışa aktarılmaz. Dosyayı öğrencilerle paylaşmayın. İçeriği geri içe aktarma bu turda eklenmedi.

## Yerel sonuçlar

- 36/36 birim ve SQL testi, Vite üretim derlemesi geçti. Derleme .test-output/editor-build içinde sentetik adrese bağlıdır.
- Yeni Chromium testleri 3/3 geçti. 360 KA, 390 TR ve 1366 AZ görünümünde 44 px, sıralama, toplu süre, geri alma, dal değiştirme, kopya, kota hatası, yeniden yükleme, ilk kayıt, asıl taslağın korunması ve indirilen JSON incelendi. Önizleme sırasında harici görsel ve ek RPC isteği görülmedi. Gerçek hesap kullanılmadı.
- Mevcut tarayıcı profilleri 43/44. Klasik 14, P1 kapalı 1, güvenli SezAc 1, V3 18 ve tam profil 9 başarılı. tests/cdc-ready.spec.js satır 35, dört seçenek için 950 ms sınırını aştı. İlk koşu ve tekrar başarısız. Ayrı arşiv 554e93e kontrolü 1/2, aynı koşullarda aday 0/2. Adayın iki hata anlık görüntüsünde de dört seçenek mevcut. Nedeni belirlenmedi. Eşik ve oda kodu değiştirilmedi. Bu koşu tam yeşil değil.
- 4 kat CPU yavaşlatmasında beş soru, 11 otomatik tıklama. 390 px 4020 ms, 1366 px 6298 ms. Girdi p95 sırasıyla 23 ve 35 ms, en uzun görev 142 ve 136 ms. Fiziksel cihaz ölçümü değildir.

Yerel kanıtlar .test-output/kit-*.log ve kit-{edit,tools,player,host}-{360,390,1366}.png. Yeni test için QUIZ_MOCK_ONLY=true, VITE_QUIZ_SCHEMA=v1, VITE_QUIZ_V3=true, VITE_VERIFIED_HOSTS=true, VITE_TIMED_ROOMS=true, QUIZOO_URL=http://127.0.0.1:43898, QUIZOO_PUBLISHABLE_KEY=sb_publishable_synthetic ile tests/editor-kit.spec.js çalıştırılır. Mevcut Pages profilleri değiştirilmedi. Geri dönüş için yalnız editör commitini geri almak yeterlidir.
