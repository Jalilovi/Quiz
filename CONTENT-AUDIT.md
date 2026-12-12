# Quizoo V2 içerik envanteri

11 Aralık 2026

## Pratik havuzu

| Ders | Sınıfa göre | Kolay | Normal | Zor | Soru | İçerik dili |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Matematik | 6 (32), 7 (31), 8 (31), 9 (31) | 42 | 42 | 41 | 125 | 125 AZ özgün metin ve 125'er TR ve KA sürüm |
| Gürcüce | 5 (14), 6 (13), 7 (12), 8 (12) | 17 | 18 | 16 | 51 | KA |
| İngilizce | 5 (13), 6 (13), 7 (13), 8 (13) | 17 | 18 | 17 | 52 | EN |

228 farklı soru var. Bunların 12'si önceki demo, 216'sı Quizoo için yazıldı. Çeviriler ayrı soru olarak sayılmaz. Matematikte sayılar, geometri ve cebir. Dil derslerinde dil bilgisi ve kelime bilgisi yer alır. Sınıflar pedagojik seviye gruplarıdır. Bakanlık müfredatı onayı iddiası yoktur.

Başlangıçtaki 12 soru içinde bazı ders, sınıf ve konu kesişimlerinde yalnızca bir kayıt vardı. Pratik oturumu yalnız seçili maddeleri içerir. Yeni katalog, eşleşen ve seçilen sayılarını ayrı gösterir. Belirli bir içerik dili seçildiğinde başka dilde metin eklemez. Dil dersleri özgün dillerinde sunulur.

### Son içerik kontrolü

228 kayıt ve tüm seçenek kümeleri yeniden denetlendi. 125 matematik sorusunun sonucu özgün metindeki işlemlerden yeniden hesaplandı ve AZ, TR, KA cevaplarıyla karşılaştırıldı. Aynı soru kökünü kullanan bir matematik ve bir Gürcüce maddesi düzeltildi. İngilizcede bir bağlaç sorusuna hangi ilişkinin sorulduğu açıkça yazıldı. Mevcut soru kimlikleri ve soru sayıları korundu.

Karışık seviye, seçili filtredeki Normal, Zor ve Kolay soruları dönüşümlü sıralar. Bir grupta soru kalmadığında kalan gruplar kullanılır. Tek bir zorluk seçildiğinde yalnızca o gruptaki sorular gösterilir.

## IPS ve SezAc

| Kaynak | İncelenen adaylar | Karar |
| --- | --- | --- |
| IPS `c8d6a7c` | 72 özgün matematik, 5 Gürcüce, 7 İngilizce | Adaylar soru kimlikleri ve cevaplarıyla kaynakta duruyor. Quizoo içinde yeniden yayımlama izni ve sınıf eşlemesi doğrulanmadığı için metinler aktarılmadı. |
| SezAc `11a1c5e` | 78 matematik, 12 Gürcüce, 18 İngilizce ders ve tekrar sorusu | Matematikte 18 soru dört seçenekli. Diğer 90 soru üç seçenekli. SezAc içeriği mevcut Core Phase 1 ders bağlantısıyla açılır. Metinler Quizoo havuzuna aktarılmadı. |

IPS kaynak dosyaları `03_naec_soru_bankasi.json`, `additional-original-practice.json` ve `02_naec_gecmis_sinavlar_2024-2026.json`. SezAc kaynakları `public/lessons.js` ve `public/curriculum-humanities.js`.

## NAEC arşivi

| Yıl | Matematik | Gürcüce | İngilizce | Quizoo etkileşimli sınav |
| --- | ---: | ---: | ---: | ---: |
| 2024 | 3 | 6 | 6 | 0 |
| 2025 | 3 | 5 | 5 | 0 |
| 2026 | 2 | 4 | 4 | 0 |

Sayılar NAEC sunucusunda kitapçık ve puanlama belgesi bağlantısı bulunan oturumları gösterir. Bunlar tüm yayınların eksiksiz olduğu anlamına gelmez. Kayıtlar IPS arşivinden alınmıştır. 38 oturumdaki 77 benzersiz kaynak URL'si HTTP ile kontrol edildi. 62 PDF ile 15 ses dosyası yanıt verdi. Belgeler NAEC sunucusundan açılır. Böylece özgün şekiller, matematik gösterimleri, cevap anahtarları, sesler ve değerlendirme ölçütleri kendi belgelerinde korunur. NAEC soru metinlerinin yeniden yayımlanması için doğrulanmış izin ve her oturum için eksiksiz bir soru–anahtar eşlemesi gerekli.

- [2024 yayın dizini](https://edu.aris.ge/news/2024-wlis-ertian-erovnul-gamocdebze-gamoyenebuli-testebi.html)
- [2025 yayın dizini](https://edu.aris.ge/news/2025-wlis-ertian-erovnul-gamocdebze-gamoyenebuli-testebi.html)
- [2026 yayın dizini](https://edu.aris.ge/news/2026-wlis-ertian-erovnul-gamocdebze-gamoyenebuli-testebi.html)
- [NAEC resmî sitesi](https://www.naec.ge/)
