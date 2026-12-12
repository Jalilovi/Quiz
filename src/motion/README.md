# Sezar Motion

Bağımsız tarayıcı modülü ve CSS. Başlangıç örneğini proje kökünde `npm.cmd run dev` ile açın ve /src/motion/demo.html yoluna gidin. Başka bir statik uygulamada bu klasörü HTTP üzerinden sunup demo.html dosyasını açabilirsiniz. TypeScript bildirimleri isteğe bağlı.

```html
<link rel="stylesheet" href="./sezar.css" />
<button class="sm-toggle" aria-label="Menü" aria-controls="links" aria-expanded="false">
  <i></i><i></i>
</button>
<nav id="links" hidden><a href="/">Ana sayfa</a></nav>
<script type="module">
  import { disclosure, transition } from './sezar.mjs';
  const detach = disclosure(document.querySelector('button'), document.querySelector('nav'));
  const cancel = transition(document.body, 'enter');
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      cancel();
      detach();
    }
  });
</script>
```

- `loader(root)` için örnekteki özgün SVG, progress, durum metni ve isteğe bağlı data-skip düğmesini kullanın. Tamamlanan gerçek işleri `update(biten, toplam)` ile bildirin. Hatalarda `fail(metin)`, kaldırırken `destroy()` çağırın. Atlamak yalnızca yükleme görünümünü kapatır.
- `disclosure` basit açılır gezinmedir. Modal için yerleşik dialog veya Gotham’daki odak döngüsünü kullanın. `transition` enter, leave, dialog, success ve error hareketlerini çalıştırır. Dönen işlev animasyonu iptal eder. İşlemin kendisini animasyonun bitişine bağlamayın.
- `data-sm` değeri ips, sezac, quizoo veya line olabilir. --sm-color, --sm-reveal ve --sm-press değişkenleri kapsayıcıda değiştirilebilir. sm-button, sm-reveal, sm-scroll ve sm-skeleton örnekte yer alır. Azaltılmış harekette içerik görünür kalır.
- `continuity(location.search)` yalnızca continuity=1 görsel ipucunu okur. Kimlik doğrulamaz. Kullanıcı, öğrenci verisi, anahtar veya dönüş adresi taşımaz. Gotham bu ipucuyla açılışı atlar. Ürün bağlantıları değişmedi.
- Gotham menüsü ve yükleme katmanı React ile durumu, paylaşılan modül zamanları ve CSS ile hareketi yönetir. Ağır 3D kodu bu pakete dahil değildir. Diğer projelere kurulmadı.
