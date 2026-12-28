# Quizoo Studio — tamamlanan oyun raporları (HOLD)

**Kaynak taban:** Jalilovi/Quiz Studio `a0bd7659fc2b05ea971dca786e39e7d633939843`.
Bu paket yalnızca yerel karşılaştırma ve test adayıdır. Gerçek Supabase, OAuth, DNS, Cloudflare veya Quizoo main üzerinde değişiklik YOK.

## Dört görünüm

- Genel bakış: katılımcı, ortalama puan, tüm sorular üzerinden doğruluk, doğru cevaplarda ölçülen ortalama süre, doğru/yanlış/boş toplamları.
- Oyuncular: sunucunun mevcut gerçek puanı ve sırası, doğru/yanlış/boş, doğruluk ve yalnızca ölçülmüş doğru cevap süresi. Aynı isimli iki kişi ayrı oda-kapsamlı UUID ile işlenir; listede 100 kişinin üzerinde sayfalama vardır.
- Sorular: tüm soruların doğruluğu, yanlış/boş sayısı, doğru seçenek ve A–D dağılımı, ölçüm kapsamı.
- Cevap inceleme: seçilen seçenek, doğru seçenek, sunucunun verdiği soru puanı, doğru cevap süresi (ölçülmediyse açıkça bilinmiyor); yanlış ve boş süzgeci. Puan 0 ile ölçüm yokluğu ayrı gösterilir.

Doğruluk = doğru / (doğru + yanlış + boş), yüzde. Cevap süresi = sadece gerçek ölçüm bulunan doğru cevapların ortalaması; ölçülen/toplam doğru gösterilir. V3 mevcut `quiz_answer` geçmişte süreyi kaydetmemişse geriye dönük süre tahmini yok. Lobby takımının ayrı additive nullable timing migrasyonu gelecekte server-authoritative süre kaydedebilir; eski kayıtlar NULL kalır.

## Güvenlik ve release sözleşmesi

- Review migration sırası: lobby 00100, nullable timing 00200, Studio report 00300 (`20261228000300_studio_report_candidate.sql`).
- Yeni `public.quiz_studio_report(room uuid, player_offset integer default 0, participant uuid default null)` yalnızca authenticated room owner ve phase=finished; mevcut may_drain_v3 gate, exact auth.uid(), guest exclusion; anonymous, service_role, diğer host/admin, canlı/kapalı oyun erişimi reddedilir.
- Room UUID dışında URL'de PIN, token, kullanıcı ID, cevap veya isim yok. Oda sahibi bitiş bağlantısı: `https://studio.quizoo.sezarlabs.com/#/studio-report/<room UUID>`. Studio'da aynı exact deep-link, ayrı Google PKCE işlemi; mevcut Quizoo tokenı veya taslağı kopyalanmaz. Eski Quizoo raporuna dönüş yalnız başarılı owner-only RPC ardından görünür; exact canonical `/#/host/<room UUID>`, noreferrer; main hesabı ayrıca kontrol edilir, kullanıcı/cevap/token gönderilmez.
- Server summary/players/questions + isteğe bağlı tek katılımcı detail; 100 oyuncu/offset, 100 soru; katılımcı ID'nin odaya ait olduğu tekrar kontrol edilir. Auth değişiminde report state anında silinir; geç gelen RPC route+revision+owner+request id üzerinde doğrulanır. Veri localStorage'a veya query string'e yazılmaz.
- Auth hazır değilse veya `VITE_STUDIO_REPORTS` OFF ise var olan Studio ve host route aynen kullanılır. Main Quizoo'da rapor route hiç etkinleşmez. Yeni RPC çağrısı ve CTA OFF.
- Üretim derlemesinde reports=true ancak `VITE_STUDIO_AUTH_READY=true` ve `QUIZOO_STUDIO_REPORTS_REVIEWED=true` ile izinli. Artifact manifest reportsReady ve authReady taşır; deployment gate her ikisini doğrular.
- OAuth exact allowlist hâlâ engel. Supabase Dashboard → Authentication → URL Configuration → Redirect URLs, yalnız `https://studio.quizoo.sezarlabs.com/` EKLE (existing Site URL ve iki exact entry korunur). Geniş CLI config push (14 ilgisiz ayar) kullanma. Mevcut connector auth config aracı içermez, Opera tab inventory 30s UNAVAILABLE; kullanıcı bilgileri/secret okunmadı.
- Canlı release sırası: önce exact OAuth allowlist ve gerçek bağımsız Google PKCE/çıkış/owner/migration kontrolü. Ayrı timing migration (known future only) ve report RPC SQL için root, live function/schema preflight, backup/rehearsal. Eski quiz ve host skor parity, gerçek iki test owner, guest/live/closed denial; sonra reports gate/CTA aç. Eski Quizoo editor ve host rapor fallback korunmalı. 
- Rollback: Studio reports flag OFF, root CTA OFF, eski Cloudflare Pages artifact. Yalnız yeni rapor fonksiyonunu kaldır: `drop function public.quiz_studio_report(uuid,integer,uuid)`; mevcut skor/cevap/timing verisine dokunma. Existing allowlist kaldırılacaksa sadece eklenen exact Studio URL. Root izni olmadan hiçbir production işlemi yapılmadı.

## Test sonuçları

- Tam Node suite 46/46; PGlite production-equivalent fixture ile iki aynı isimli oyuncunun skor parity, 2 doğru/1 yanlış/1 boş, kişi bazlı puan toplamı, owner-only finished, foreign teacher/admin/guest denial, missing response_ms schema NULL ve optional 2500ms measurement, RPC drop sonrası eski host roster parity. Anon ve service-role EXECUTE yok.
- Chromium enabled 6/6: 320 px Georgian light, 390 px Turkish dark, 1366 px Azerbaijani light; summary/players/questions/detail, wrong/blank filter, option distribution, exact calls; anonim login, denied owner, cross-tab stale auth, gerçek tarayıcı token flow **synthetic intercepted PKCE** ile intended room route resume. Flag-off build 1/1, yeni RPC çağrısı yok; finished link existing host room.
- 12 gerçek Chromium screenshot (tamamen kurgusal oyuncu/quiz fixture), 0 yatay taşma ve uygulama hatası. 320 mobile metric wrap iyileştirildi. Bunlar gerçek kullanıcı verileri veya gerçek provider login'i DEĞİL.
- Gerçek Google, gerçek prod RPC, physical mobile, gerçek yüksek oyuncu yükü, actual deployment yok. Auth gate ve report gate hâlâ OFF.
- Sadece değişen kaynak dosyaları, SQL adayı, testler ve patch gönderilir. `source.patch` exact a0bd765 bazında; başka branch'e kör overwrite etme, app.js/quiz-studio.css merge konumlarını ekip ile koordine et.

### 00300 / eski rapora dönüş takip düzeltmesi
- Migration adı çakışması çözüldü: 00100 lobby, 00200 timing, **00300 Studio report**. SQL içeriği değişmedi; test doğru dosya sırasını kullanır.
- Yetkili tamamlanmış raporda sabit ana Quizoo `https://quizoo.sezarlabs.com/#/host/<room UUID>` dönüşü var, noreferrer. Anonim ve reddedilen oturumda görünmez.
- İlk temel aday tam Node 46/46 idi. Bu takipte parallel tam suite 45/46 (existing ownership test worker-level failed, hata ayrıntısı yok); hemen tek-işçi Studio ownership + report + release tekrar testi 3/3 geçti. Dolayısıyla her test geçti, fakat takip full parallel koşusu kusursuz olarak etiketlenmez.
- Chromium enabled yeniden 6/6; fallback link yalnız authorized report'ta var. 12 ekran görüntüsü yeniden alındı, 320/390 görselleri gözle kontrol edildi. Önceki disabled 1/1 (enable-only UI değişimi).
