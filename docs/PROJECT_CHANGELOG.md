# KELTOŞ — PROJE DEĞİŞİKLİK VE OTURUM KAYIT DEFTERİ

Bu dosya `signal-magic-grab` deposunun kalıcı işlem günlüğüdür. Her kod, yapılandırma, test, deployment, veri tabanı, PR ve karar değişikliği işlem anında Türkiye saatiyle kaydedilir. Kayıtlar geriye dönük uydurulmaz; bilinmeyen alanlar açıkça belirtilir.

## Zorunlu kayıt formatı

Her kayıt aşağıdaki alanları içerir:
- **Tarih/saat:** ISO 8601, Europe/Istanbul (+03:00).
- **İşlem türü:** inceleme / kod / yapılandırma / test / PR / deploy / veri / karar.
- **Kapsam:** branch, commit, PR, dosya veya servis.
- **Önceki durum:** doğrulanmış başlangıç durumu.
- **Yapılan işlem:** değişen dosyalar ve mümkünse tam diff/commit bağlantısı.
- **Gerekçe ve beklenen fayda.**
- **Test/kanıt:** komut, sonuç, CI veya gerçek kullanıcı testi. Çalıştırılmadıysa açıkça yaz.
- **Risk/etki alanı:** main, production, Supabase, secrets, env, cron, maliyet.
- **Sonuç/durum:** tamamlandı / kısmi / bekliyor / başarısız.
- **Sonraki adım.**

## Değişmez çalışma kuralları

1. `main` ve production üzerinde kullanıcı açık onayı olmadan değişiklik/merge/deploy yapılmaz.
2. İnceleme ile değişiklik birbirinden ayrılır. Yalnızca okunan dosya değiştirilmiş sayılmaz.
3. Deployment READY, HTTP 200 veya build başarılı olması tek başına uygulama fonksiyonlarının çalıştığını kanıtlamaz.
4. Gerçek tarayıcı, auth, veri akışı, hesaplama ve bildirim testleri ayrı ayrı kaydedilir.
5. Secret/API key değerleri günlüğe yazılmaz.
6. Ücretli servis/API/abonelik/kredi kullanılmaz; önce açık onay alınır.
7. Her yeni oturumda önce ana proje rehberi ve bu günlük okunur; sonra repo/PR/deployment durumu yeniden doğrulanır.
8. Her oturum sonunda bu günlük ve ana proje rehberi güncellenir. İşlem başarısız olsa bile başarısızlık kayda girer.

---

## Kayıt 0001 — Proje günlüğünün oluşturulması ve oturum devam talimatı

- **Tarih/saat:** 2026-12-13 15:38:46 +03:00
- **İşlem türü:** dokümantasyon / süreç
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`
- **Branch:** `docs/keltos-project-audit-log`
- **Başlangıç commit (main):** `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`
- **Önceki durum:** Depoda bu oturumda doğrulanmış kalıcı bir işlem günlüğü henüz bulunmadı. Kullanıcının ana proje rehberi Library'de `MASTER_PROJECT_GUIDE.md` olarak bulundu ve okundu. Rehberin son kayıt tarihi 13 Aralık 2026 idi.
- **Kullanıcı talimatı:** Yapılan her değişiklik proje dosyasına harfi harfine, saat saat kaydedilecek; kullanıcı projeyi yeni sohbette tekrar anlatmak zorunda kalmayacak.
- **Yapılan işlem:** Ana dal `main` değiştirilmeden bu dokümantasyon branch'i oluşturuldu. Bu dosya, değişikliklerin ve oturumların zaman damgalı kaydı için eklenecek.
- **Gerekçe/fayda:** Oturumlar arası bilgi kaybını, tekrar anlatma ihtiyacını ve yapılan/yapılmayan işlerin karışmasını önlemek.
- **Test/kanıt:** GitHub branch oluşturma işlemi başarılı yanıt verdi. Bu kayıt dosyasının commit edilmesi ve PR oluşturulması henüz yapılmadı.
- **Risk/etki:** Yalnızca yeni dokümantasyon branch'i; `main`, production, Vercel, Supabase, secrets, env ve cron değiştirilmedi.
- **Durum:** Branch oluşturuldu; kayıt dosyasının commit edilmesi sıradaki adımdır.
- **Sonraki adım:** Dosyayı bu branch'e commit et; ardından PR'ları, Supabase URL hatasını ve mevcut kripto route açılış problemini güncel kaynak kod üzerinden teşhis et. Kod düzeltmesine geçmeden önce kök nedeni kanıtla.

## Kayıt şablonu

### Kayıt NNNN — Kısa başlık
- **Tarih/saat:**
- **İşlem türü:**
- **Repo / branch / commit / PR:**
- **Dosya(lar) / servis:**
- **Önceki durum:**
- **Yapılan işlem (tam):**
- **Gerekçe / fayda:**
- **Test / kanıt:**
- **Risk / etki:**
- **Durum:**
- **Sonraki adım:**

## Kayıt 0002 — İlk teknik durum tespiti (salt okunur)

- **Tarih/saat:** 2026-12-13 15:39–15:41 +03:00
- **İşlem türü:** GitHub/uygulama kodu incelemesi
- **Repo / branch:** `semihtoktas2018-byte/signal-magic-grab`; inceleme `main` üzerinden, kayıt branch'i `docs/keltos-project-audit-log`.
- **PR durumu:** #82, #83 ve #84 yeniden sorgulandı. Üçü de açık, merge edilmemiş; head SHA'ları sırasıyla `6dcf3d727b906e241b7051582aeecee5fc8ad89f`, `896780529271c4776dea5b5f34dc00fc97425e16`, `61df50e1f6fab4486b1d138d09085d71b6f07a4f`.
- **İncelenen dosyalar:** `src/integrations/supabase/client.ts`, `client.server.ts`, `auth-middleware.ts`, `src/lib/config.server.ts`, `vite.config.ts`.
- **Doğrulanan kod davranışı:** Tarayıcı Supabase client URL için `import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL` kullanıyor; publishable key için `VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY`. Server client ve auth middleware yalnızca `process.env.SUPABASE_URL` ile `SUPABASE_PUBLISHABLE_KEY` okuyor.
- **Önemli ayrım:** `VITE_KELTOS_DATA_SUPABASE_URL` bu incelenen genel Supabase client dosyasında kullanılmıyor. Bunun başka client/adapter içinde kullanılıp kullanılmadığı henüz tüm repo çapında doğrulanmadı. Bu nedenle yalnızca bu isimden hareketle env ayarı değiştirmek doğru değil.
- **Teşhis durumu:** Kodda URL formatı doğrulaması yok; değişken mevcut fakat geçersiz URL string'i ise Supabase SDK `Invalid supabaseUrl` hatası verebilir. Gerçek Vercel env değerleri gizli tutulmalı; bu oturumda hiçbir env değeri okunmadı veya değiştirilmedi.
- **Test:** Bu aşamada kod okuması yapıldı; build, browser, auth ve network testi çalıştırılmadı.
- **Risk/etki:** Salt okunur inceleme. `main`, production, Vercel, Supabase, secrets, env ve cron değişmedi.
- **Sonuç:** Kök neden henüz kanıtlanmadı. Bir sonraki inceleme, bu değişkenlerin build-time/runtime erişim biçimini, diğer Supabase client kurulumlarını ve Preview env target/branch kapsamını secret değerlerini açığa çıkarmadan doğrulamak.
- **Sonraki adım:** Repo genelinde Supabase URL client kullanımını ve env örneklerini tarayıp hatalı değerin hangi client'ta tüketildiğini izole et.

## Kayıt 0003 — İkinci Supabase client ayrımı bulundu

- **Tarih/saat:** 2026-12-13 15:42 +03:00
- **İşlem türü:** salt okunur kod incelemesi
- **Repo / branch:** `signal-magic-grab`; inceleme `main`, kayıt `docs/keltos-project-audit-log`.
- **İncelenen dosya:** `src/lib/data-client.ts`; ayrıca `.env.example` (yalnızca örnek şablon).
- **Doğrulanan bulgu:** Uygulamada iki ayrı public Supabase client var. Ana auth client `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` okuyor. Ayrı data client `VITE_KELTOS_DATA_SUPABASE_URL` ve `VITE_KELTOS_DATA_SUPABASE_KEY` okuyor.
- **Teşhis etkisi:** `Invalid supabaseUrl` hatası bu iki istemciden herhangi biri oluşturulurken tetiklenebilir. Önceki env müdahalesinin yalnızca publishable key değişkenlerine mi yoksa URL değişkenlerine de mi uygulandığı doğrulanmadan sorunun çözüldüğü söylenemez. `.env.example` içindeki çift tırnaklar dotenv örnek sözdizimidir; Vercel env arayüzündeki gerçek değerlerin başında/sonunda literal tırnak olup olmadığı ayrı konudur.
- **Test:** Yalnızca statik kaynak kodu incelemesi ve GitHub code search. Build, tarayıcı, auth ve veri isteği testi çalıştırılmadı.
- **Risk/etki:** Salt okunur. Gerçek env değerleri okunmadı, secret'lar açığa çıkarılmadı; Vercel/Supabase/main değişmedi.
- **Sonuç:** İki ayrı URL değişkeni ve iki farklı Supabase client kesinleşti. Hangi client'ın kullanıcıdaki stack trace'i ürettiği henüz kesin değil.
- **Sonraki adım:** Route bağımlılıklarını ve Vercel Preview env değişkenlerinin isim/target/branch metadata'sını gizli değerleri göstermeden kontrol et; ardından hatanın hangi client'tan geldiğini doğrula.

## Kayıt 0004 — Vercel Preview env kapsamı ve erişim sınırı

- **Tarih/saat:** 2026-12-13 15:45 +03:00
- **İşlem türü:** Vercel yapılandırma metadata incelemesi
- **Proje:** keltos-borsa-analytics; branch feat/unified-market-navigation.
- **İncelenen işlem:** Vercel proje env listesini decrypt=false ile filtreleme; Preview branch kapsamı feat/unified-market-navigation.
- **Doğrulanan branch'e özel env kayıtları:** SUPABASE_PUBLISHABLE_KEY, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_KELTOS_DATA_SUPABASE_KEY. Üçü de yalnızca Preview hedefli ve feat/unified-market-navigation branch'ine bağlı.
- **Önemli bulgu:** Bu üç branch'e özel override arasında URL değişkeni yok. URL değişkenleri VITE_SUPABASE_URL, SUPABASE_URL, VITE_KELTOS_DATA_SUPABASE_URL ise metadata listesinde Production, Preview ve Development hedeflerinde ortak env kayıtları olarak görünüyor; branch'e özel override görünmüyor. Önceki oturum kaydında bu üç URL değişkeninin değerlerinden dış tırnakların kaldırılmasına yönelik global target'lı düzenlemeler yapıldığı yazılı.
- **Değer doğrulaması:** Vercel get_project_env ile tek env değerini okuma isteği 403 Forbidden döndürdü. Bu nedenle gerçek URL değerinin protokolü/host'u/başında-sonunda tırnak olup olmadığı bu oturumda doğrulanamadı. Değerleri gizli tutma ilkesi gereği başka yoldan ifşa edilmeye çalışılmadı.
- **Deployment doğrulaması:** Preview deployment kartını açma isteği de 403 Forbidden döndürdü. Güncel deployment durumu bu oturumda yeniden doğrulanamadı; önceki READY bilgisi güncel kabul edilmemeli.
- **Test:** Env metadata listesi okundu; runtime/browser/auth testi çalıştırılmadı. Tekil env value ve deployment sorguları yetki engeline takıldı.
- **Risk/etki:** Salt okunur. Hiçbir env değişkeni değiştirilmedi; Production, Preview, Supabase ve GitHub main'e yazma yapılmadı.
- **Sonuç:** Preview branch'ine özel URL override bulunmadığı kesin. Fakat global URL env değerinin doğru olup olmadığı Vercel erişim engeli nedeniyle bilinmiyor. Invalid supabaseUrl hatasının nihai kök nedeni henüz kanıtlanmadı.
- **Sonraki adım:** Vercel env read/deployment read yetkisi tekrar kullanılabilir olduğunda üç URL değişkeninin formatını güvenli şekilde doğrula. Önceki branch override'lardan birini kullanarak veya yeni URL override ekleyerek tahminle ayar değiştirme. Mevcut 403 engeli çözülmeden env yazma/deploy işlemi yapma.


## Kayıt 0005 — Oturum devamı ve BIST entegrasyon sırasının teyidi

- **Tarih/saat:** 2026-12-13T16:12:46 +03:00
- **İşlem türü:** salt okunur GitHub/proje rehberi kontrolü ve karar kaydı
- **Repo / branch:** `semihtoktas2018-byte/signal-magic-grab`; kaynak kontrolü `main`; günlük branch'i `docs/keltos-project-audit-log`.
- **Main commit:** `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3` (GitHub commits/main yanıtı).
- **PR kontrolü:** #82, #83, #84 ve #85 yeniden kontrol edildi; hepsi açık ve merge edilmemiş.
- **Kod kontrolü:** `src/integrations/supabase/client.ts` ana auth client için `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` okuyor. `src/lib/data-client.ts` ayrı data client için `VITE_KELTOS_DATA_SUPABASE_URL` / `VITE_KELTOS_DATA_SUPABASE_KEY` okuyor. Her iki client lazy Proxy ile ilk erişimde oluşturuluyor.
- **BIST durum teyidi:** Mevcut BIST modülü finansal analiz ve CSV/manual veri girişini destekliyor. Otomatik canlı BIST fiyatı ve KAP bildirim entegrasyonu tamamlanmış olarak doğrulanmadı.
- **Kullanıcıya verilen sıra:** Önce Preview'daki Supabase URL hatasının kesin teşhisi ve kripto route doğrulaması; sonra mevcut Bybit arşivini kullanan backtest/kripto doğrulaması; ardından BIST canlı veri kaynağı araştırması ve mevcut BIST modülüne entegrasyon. BIST modülü sıfırdan yazılmayacak.
- **Test/kanıt:** GitHub PR metadata, main commit ve iki client dosyası okundu. Bu oturumda build, tarayıcı, auth, canlı fiyat veya KAP testi çalıştırılmadı.
- **Risk/etki:** Salt okunur inceleme. Kod, main, production, Vercel env/deployment, Supabase, secrets ve cron değiştirilmedi.
- **Durum:** Sıra ve mevcut durum kayda alındı; Supabase URL hatasının kök nedeni hâlâ çözülmedi. Vercel env value/deployment read erişimindeki önceki 403 nedeniyle gerçek URL değerleri doğrulanmış değil.
- **Sonraki adım:** Vercel yetkisi erişilebilir olduğunda URL değişkenlerinin formatını güvenli biçimde doğrula; tahminle env değiştirme. Sonra Preview route smoke test ve kripto backtest.


## Kayıt 0006 — Preview ortamı yeniden doğrulandı; URL yapılandırması ve route erişimi

- **Tarih/saat:** 2026-12-13T16:17:18 +03:00
- **İşlem türü:** Vercel yapılandırma ve Preview HTTP incelemesi
- **Proje:** `keltos-borsa-analytics`; deployment `dpl_4uuxSUQ7bDJopTiM4zB3DMxFsTzT`; branch `feat/unified-market-navigation`; commit `61df50e1f6fab4486b1d138d09085d71b6f07a4f`.
- **Önceki durum:** Önceki oturumda Vercel tekil env ve deployment GET çağrıları 403 döndürmüştü. Bu kontrolde doğru team ID ile erişim sağlandı. Önceki 403 notu bu yeni erişim için geçerli değil.
- **Env metadata:** `SUPABASE_URL`, `VITE_SUPABASE_URL`, `VITE_KELTOS_DATA_SUPABASE_URL` kayıtları mevcut. Değerler yalnızca araç içinde incelendi; günlükte veya kullanıcı yanıtında açıklanmadı. Üç değer de HTTPS Supabase project URL biçimi için yapılan regex doğrulamasını geçti (`https://[project-ref].supabase.co`); literal baş/son tırnak veya boşluk yok. Bu yalnızca format kontrolüdür; erişilebilirlik, doğru Supabase projesine işaret etme ve tarayıcı build'ine gömülme doğrulanmış değildir.
- **Deployment:** Vercel API deployment durumunu `READY` olarak döndürdü; commit ve branch metadata eşleşti.
- **HTTP route smoke check:** Vercel protected URL fetch ile `/`, `/signals`, `/performance`, `/whale`, `/radar`, `/exchange`, `/borsa` yollarının tamamı HTTP 200 ve HTML yanıtı döndürdü. Bu, yalnızca server/route yanıtıdır; gerçek tarayıcıda JavaScript hydration, Supabase auth, veri sorguları, hesaplama ve interaktif işlevleri kanıtlamaz.
- **CLI fallback:** Projede mevcut Vercel sandbox session listesi boş döndü; CLI fallback çalıştırılmadı. GET erişimi doğru team ID ile başarılı olduğundan buna ihtiyaç kalmadı.
- **Test/kanıt:** Env metadata/value formatı için salt-okunur kontroller; deployment GET; yedi Preview route için HTTP fetch. Gerçek browser automation, kullanıcı login, Supabase sorgu ve veri akışı testi yapılmadı.
- **Risk/etki:** Salt okunur. Hiçbir env değeri değiştirilmedi, deployment oluşturulmadı, alias atanmadı, Supabase veya main'e yazılmadı.
- **Durum:** Önceki Invalid supabaseUrl hatasına bağlanan üç URL değişkeninin formatı şu an geçerli görünüyor ve route'lar HTTP 200 dönüyor. Hatanın tarayıcıda tamamen çözüldüğü henüz ispatlanmadı; browser/client runtime testi açık.
- **Ek mimari bulgu:** `docs/HISTORICAL_DATA_ARCHIVE_PLAN.md` mevcut 400 sinyal kaydının geçmiş sinyal denetimine imkân verdiğini, fakat her 5 dakikalık taramadaki eksiksiz özellik değerleri saklanmadığından geçmişte üretilmeyen kararların yeniden oynatılamayacağını söylüyor. Güvenilir V1/V2 replay için append-only feature snapshot tablosu ve cron yazımı gerekiyor. Whale event tablosu eksik/sparse olduğundan tam tarihsel whale-flow arşivi gibi kullanılamaz.
- **Sonraki adım:** Önce browser/runtime doğrulaması; ardından mevcut PR #82 Bybit arşivini, feature snapshot ihtiyacını ve backtest pipeline'ını ayrı ayrı değerlendirmek. Snapshot migration/cron kodu izole PR olarak hazırlanabilir; canlı Supabase migration veya cron deployment açık kullanıcı onayı olmadan uygulanmaz.


## Kayıt 0007 — Preview JavaScript bundle statik kontrolü ve performans riski notu

- **Tarih/saat:** 2026-12-13T16:18:01 +03:00
- **İşlem türü:** Preview statik artifact incelemesi ve risk değerlendirmesi
- **Deployment:** dpl_4uuxSUQ7bDJopTiM4zB3DMxFsTzT; /signals HTML içindeki JS asset /assets/index-Dmu6_73f.js.
- **Yapılan işlem:** Preview JS asset'i HTTP 200 ile alındı. Bundle içinde iki Supabase HTTPS URL eşleşmesi bulundu; ikisi de https://[project-ref].supabase.co biçimine uyuyor. Bundle'da VITE_SUPABASE_URL literal env placeholder'ı bulunmuyor; bu, Vite build-time substitution ile uyumlu. Gerçek URL/ref değerleri kayda yazılmadı.
- **Kanıt sınırı:** Statik bundle kontrolü Supabase URL'nin build'e gömüldüğünü ve URL biçiminin geçerli olduğunu gösterir; tarayıcıda JavaScript hydration, Supabase bağlantısı, auth, veri sorgusu veya etkileşimlerin çalıştığını kanıtlamaz. Invalid supabaseUrl hatasının kullanıcı tarayıcısında tamamen çözüldüğü henüz kesinleştirilmedi.
- **Performans riski:** SALES_HANDOVER.md içindeki 2026-11-19 tarihli tarihsel satıcı veritabanı denetimi 343 sinyal, 307 kapanmış sinyalde %44,3 hit rate ve sabit TP +2,5% / SL -2% ile yaklaşık -%0,01 brüt teorik EV/sinyal raporluyor. BUY 98 kapanmışta %19,4; SELL 209 kapanmışta %56,0. Bu eski snapshot güncel performans veya geleceğe yönelik tahmin değildir; fakat mevcut sinyal motorunun doğrulanmadan sermayeyle kullanılmaması gerektiğini gösteren önemli bir uyarıdır.
- **Yatırım kullanım sınırı:** Spot piyasada SELL sinyali tek başına short pozisyon anlamına gelmez; mevcut satış sinyali çıkış/kaçınma bağlamında ele alınmalıdır. Sistem otomatik emir göndermez ve kazanç garantisi yoktur.
- **Risk/etki:** Salt okunur. Kod, main, production, Vercel env/deployment, Supabase, secrets, cron veya veri değiştirilmedi.
- **Durum:** Preview HTTP/asset katmanı olumlu; gerçek tarayıcı ve canlı veri kabul testi hâlâ açık. Backtest ve immutable snapshot ihtiyacı devam ediyor.
- **Sonraki adım:** Tarayıcı/oturum testini destekleyen erişim sağlanınca client runtime ve Supabase auth/data sorgularını doğrula. Ardından Bybit arşivini kullanarak tarihsel replay'in hangi özellikleri gerçek tarihsel veriden üretilebileceğini belirle; geçmiş whale/funding/sentiment verisi olmayan dönemlerde bu faktörleri varmış gibi varsayma. Gerekirse feature snapshot migration/cron kodunu ayrı PR'da hazırla; canlı migration/cron rollout açık onay gerektirir.

## Kayıt 0008 — Kullanıcının SİNYALCİ-AI örnek ekranlarından KELTOŞ ürün gereksinimleri

- **Tarih/saat:** 2026-12-13 (Türkiye saati); görsellerin paylaşım dakikası araç kaydında bulunmadığından saat uydurulmadı.
- **İşlem türü:** ürün kararı / UX gereksinimi kaydı
- **Kaynak:** Kullanıcının bu sohbette yüklediği üç SİNYALCİ-AI ekran görüntüsü ve açık talimatı.
- **Önceki durum:** KELTOŞ için kripto + BIST birleşik piyasa ekranı, sinyal/performans/risk motoru ve bildirim hedefleri tanımlıydı. Anlık sinyalin kullanıcıya nasıl sunulacağına dair bu görsellerdeki etkileşim akışı henüz kalıcı gereksinim olarak yazılmamıştı.
- **Görsellerden çıkarılan gereksinimler:**
  1. Ana sayfada canlı piyasa fiyatları tablosu: enstrüman, alış, satış, son sinyal/yön.
  2. Sinyal yakalandığında gecikmeyi azaltan anlık bildirim; yalnızca sayfa içi toast değil, uygun izin ve kanal varsa uygulama dışı bildirim (Web Push/e-posta/Telegram seçenekleri teknik ve maliyet açısından ayrıca doğrulanacak).
  3. Bildirimden sinyal detayına geçiş: varlık, piyasa, yön, üretim zamanı, fiyat, veri tazeliği, sinyal gerekçeleri, risk seviyesi, geçersizleşme koşulu ve varsa hedef/stop.
  4. Üyelik ve yetkilendirme: canlı sinyal özetleri ile detay/özellik erişimini hesap ve abonelik yetkisine göre yönetme. Önce güvenli auth/erişim doğrulanmalı; ödeme sistemi varmış gibi gösterilmemeli.
  5. Kontrol paneli, canlı sinyaller, performans, haberler ve abonelik alanları arasında açık gezinme.
  6. Mobil ve masaüstünde okunabilir, müdahalesiz, güncel veri durumunu belirten arayüz.
- **KELTOŞ'a özgü güvenilirlik farkı:** Örnek ekrandaki %92 başarı ve 1.770.329 fırsat yakalandı gibi sayaçlar doğrulanmış veri/hesaplama olmadan kopyalanmayacak. KELTOŞ'ta hit rate, net getiri, fırsat sayısı ve başarı iddiaları yalnızca tanımlı örneklem, zaman aralığı, maliyet varsayımları ve denetlenebilir kayıtlarla gösterilecek.
- **Sinyal teslimat kabul ölçütleri (planlanan, henüz uygulanmış değil):** Sinyal veritabanına tekil/idempotent kayıt; aynı sinyal için tekrar bildirim önleme; oluşma zamanı ve teslim zamanı kaydı; retry/backoff ve hata günlüğü; kullanıcı tercihleri/izinleri; veri eskimişse canlı etiketi vermeme; bildirim bağlantısının doğru detay sayfasını açması. Gecikme hedefi mevcut cron/scheduler ve sağlayıcı sınırları incelendikten sonra ölçülebilir şekilde belirlenecek; şu aşamada saniye garantisi verilmez.
- **Gerekçe/fayda:** Kullanıcının hedeflediği ürün deneyimini kalıcı hale getirmek; gerçek zamanlı erken uyarı ve denetlenebilir performansı tasarımın merkezine koymak.
- **Test/kanıt:** Üç ekran görüntüsü görsel olarak incelendi. Bu kayıt bir ürün gereksinimi/kararıdır; kod, bildirim, auth, push veya UI değişikliği yapılmadı ve test edilmedi.
- **Risk/etki:** Salt okunur ürün analizi. main, production, Vercel, Supabase, env, cron, secret ve ücretli servis değişmedi.
- **Durum:** Gereksinimler kaydedildi; uygulanma aşamasında değil.
- **Sonraki adım:** Önce mevcut KELTOŞ sinyal üretim ve teslimat zincirini (cron -> kayıt/dedup -> notification adapter -> kullanıcı/kanal -> detay sayfası) kod üzerinden denetle. Eksik parçaları küçük, izole PR'lara böl; ücretli servis ve production/DB/cron rollout için açık onay al. Öncelik mevcut Preview runtime kabul testi ve kripto doğrulamasını atlamamak.
## Kayıt 0009 — Sinyal üretimi, Telegram ve ana sayfa bildirim akışı denetimi

- **Tarih:** 2026-12-13 (Europe/Istanbul); bu denetim için dakika düzeyinde güvenilir araç zaman damgası alınmadığından saat uydurulmadı.
- **İşlem türü:** salt okunur kod denetimi
- **Repo/ref:** `semihtoktas2018-byte/signal-magic-grab`, varsayılan branch `main` üzerinden dosya okuması.
- **İncelenen dosyalar:** `supabase/functions/kpk-signals-cron/index.ts`, `supabase/functions/_shared/signal-math.ts`, `src/routes/index.tsx`, `src/routes/signals.tsx`, `src/lib/data-client.ts`, `src/integrations/supabase/client.ts`, `docs/HISTORICAL_DATA_ARCHIVE_PLAN.md`.
- **Sinyal üretim zincirinde doğrulananlar:** Supabase Edge Function `kpk-signals-cron` içinde 9 kripto sembolü taranıyor; Bybit Spot 15 dakikalık mumları kapalı mum filtresinden geçiriliyor; V1/V2 teknik metrikleri hesaplanıyor; kayıt eşiği 75, her cron turunda en fazla 2 aday; aynı coin/yön için UTC gününde tekrar sinyal engelleme sorgusu var; `kpk_signals` kaydı sonrasında Telegram `sendMessage` çağrısı yapılıyor.
- **Telegram kapsamı:** Yeni sinyal ve TP/SL sonucu için mesaj fonksiyonları mevcut. Bot token ve chat ID Supabase Edge Function secrets/env üzerinden okunuyor. Bu statik kod denetimi gerçek secret varlığını, Telegram chat eşleşmesini, teslimat başarısını veya kullanıcıya özel aboneliği kanıtlamaz.
- **Whale kapsamı:** Her sembol için Bybit recent-trade uç noktası çağrılıyor; Spot ve Linear ayrı izleniyor. Kod, her taramada yalnızca en büyük uygun işlemi `whale_events` tablosuna yazıyor; bu tam işlem akışı arşivi değildir. Hata durumunda sıfır akış fallback'i ile birlikte teşhis alanları tutuluyor.
- **Ana sayfa bildirim bulgusu:** `src/routes/index.tsx` `public_signal_feed` görünümünden sinyalleri okuyor; görünür sekmede 60 saniyelik `setInterval` ile yeniliyor. Sekme görünür değilken polling duruyor. Zil açılır menüsü son 3 sinyali listeliyor; yeni sinyal için browser notification/Web Push/Supabase Realtime aboneliği bu incelenen akışta görülmedi. Bu nedenle ana sayfa zilini gerçek zamanlı veya arka plan bildirimi olarak nitelendirmek doğru değil.
- **Spot yön etiketleme riski:** Ana sayfadaki açık sinyal kartı `signal === BUY` değilse `SHORT` etiketi gösteriyor. Oysa incelenen motor Bybit Spot sinyali üretiyor ve SELL sinyali tek başına short pozisyon değildir. Bu, kullanıcıya yanlış işlem türü izlenimi verebilir; ayrı, küçük ve testli UI düzeltmesi gerektirir.
- **Veri/performans sınırı:** Ana sayfada canlı fiyat için Binance Spot ticker çağrısı, sinyal giriş fiyatı için Bybit kullanılıyor; arayüzde kaynak farkı not edilmiş. `signal-math.ts` performans özeti TP/SL sabit yüzdeleri üzerinden brüt teorik EV hesaplıyor; ücret/spread/slippage/funding/pozisyon büyüklüğü içeren net P&L değildir.
- **Sinyal ayrıntısı:** `src/routes/signals.tsx` dosyası mevcut terminal ekranı olarak bulundu; bu kayıt sırasında dosyanın tamamı ve detay/modal etkileşimleri henüz incelenmedi. Auth, RLS, `public_signal_feed` view tanımı ve gerçek tarayıcı davranışı ayrıca doğrulanmalı.
- **Test/kanıt:** Yalnızca GitHub kaynak dosyaları okundu. Build, CI, browser runtime, Supabase auth/query, Telegram teslimat veya mobil test çalıştırılmadı.
- **Risk/etki:** Salt okunur. Kod, branch, main, PR, Vercel, Supabase, secrets, env, cron ve ücretli servis değiştirilmedi.
- **Sonuç:** Mevcut motor sinyal kaydı ve tek chat ID'ye Telegram bildirimi için altyapı içeriyor; ana sayfa zil bildirimi 60 saniyelik polling. Kullanıcının istediği kullanıcıya özel, gecikmesi ölçülen, tarayıcı kapalıyken de çalışan çok kanallı bildirim sistemi tamamlanmış değil.
- **Sonraki adım:** `public_signal_feed` view/RLS, auth/abonelik tablosu ve `/signals` detay akışını incele; ardından mevcut Telegram teslimatını gerçek test olmadan başarı kabul etme. Bildirim geliştirmesini mevcut cron ve veri modeline uyumlu küçük PR'lara böl. Spot SELL etiketini SHORT yerine SELL/ÇIKIŞ olarak düzeltmek için izole UI patch'i hazırla ve test et; main/production'a kullanıcı onayı olmadan dokunma.
## Kayıt 0010 — Signal Terminal ve ortak ana sayfa veri yenileme aralığı

- **Tarih:** 2026-12-13 (Europe/Istanbul); dakika düzeyinde zaman damgası doğrulanmadı.
- **İşlem türü:** salt okunur UI/veri kaynağı incelemesi
- **İncelenen dosyalar:** `src/routes/signals.tsx`, `src/routes/index.tsx`, `src/lib/typed-supabase.ts`, `src/components/AISignalIntelligence.tsx`, `src/routes/performance.tsx`.
- **Doğrulanan yenileme davranışı:** `/signals` terminali `public_signal_feed` verisini 30 saniyede bir polling ile yeniliyor; yalnızca document görünürken yenileme yapıyor. Ana sayfa zil/özet akışı 60 saniyede bir yenileniyor. `AISignalIntelligence` sinyal/balina verisini 60 saniyede bir yeniliyor; bu incelenen dosyalarda Supabase Realtime `.channel().on(...).subscribe()` akışı görülmedi.
- **Veri mimarisi:** `src/lib/typed-supabase.ts` managed auth client'ını (`src/integrations/supabase/client.ts`) ayrı tutuyor; `dataSupabase` ise `src/lib/data-client.ts` üzerinden `VITE_KELTOS_DATA_SUPABASE_URL` ve `VITE_KELTOS_DATA_SUPABASE_KEY` ile farklı public data client'a bağlanıyor. Bu iki Supabase projesinin doğru ve beklenen projeler olduğunu yalnızca statik koddan doğrulamak mümkün değil; güvenli env/project mapping ve runtime testi gerekli.
- **Public feed erişimi:** UI `public_signal_feed` view'ını okuyor; TypeScript tipi bu view'ın `kpk_signals` tablosundan `entry_snapshot_at` alanı çıkarılmış sanitized projection olduğunu belirtiyor. Gerçek SQL view tanımı, RLS/grant ve anonim/oturumlu kullanıcı erişim davranışı henüz bu denetimde açılmadı.
- **Sinyal terminali:** `/signals` son 60 feed satırını alıyor, coin başına son kaydı ve tüm bekleyen kayıtları birleştiriyor; sinyal ve fiyat verilerini birlikte yükleyip 30 saniyede bir güncelliyor. Detay modal/route davranışının tamamı ve kullanıcı yetki kontrolü bu aşamada tam incelenmedi.
- **Sonuç:** Mevcut sistemde sinyal listesi güncel tutuluyor ancak polling esaslı. İstenen hızlı bildirim için önce data project, feed view, realtime yetkileri ve bildirim teslimat mekanizması netleştirilmeli; doğrudan polling süresini düşürmek yerine Realtime veya güvenli server-side event/notification mimarisi değerlendirilmeli.
- **Test/kanıt:** GitHub kaynak kodu salt okunur incelendi. Build, browser, auth, Supabase SQL/RLS veya gerçek realtime testi yapılmadı.
- **Risk/etki:** Salt okunur. Kod, main, PR, production, Supabase, env, secrets, cron ve ücretli servis değiştirilmedi.
- **Sonraki adım:** `public_signal_feed` SQL migration tanımını ve grants/RLS'yi bulup incele; iki Supabase URL'nin hangi projelere işaret ettiğini gizli değerleri ifşa etmeden eşleştir. Sonra `/signals` detay akışını tamamla. Bildirim tasarımında önce mevcut Telegram kanalını test et; Web Push ancak tarayıcı izinleri, service worker, kullanıcı abonelik kaydı ve güvenli gönderim altyapısı doğrulandıktan sonra ele alınmalı.
## Kayıt 0011 — Canlı Supabase public feed ve tablo izinleri denetimi

- **Tarih:** 2026-12-13 (Europe/Istanbul); dakika düzeyinde araç zaman damgası alınmadı.
- **İşlem türü:** canlı Supabase salt okunur katalog/migration incelemesi
- **Hedef proje:** Supabase `keltos`, project ref `gmwlkkebwpenocatlmty`, Primary bağlantısı. Başka Supabase projelerine dokunulmadı.
- **Migration durumu:** Supabase `list_migrations` çıktısında `20261206170000_public_signal_feed` migration kaydı görünmedi. Buna rağmen aşağıdaki view canlı katalogda bulundu. Bu, view'ın migration history dışında uygulanmış olabileceğini veya migration metadata drift'i olabileceğini gösterir; kök neden henüz belirlenmedi.
- **Canlı view:** `public.public_signal_feed` mevcut (`relkind=v`), owner `postgres`. `pg_get_viewdef` allowlist alanları doğruladı: id, coin, signal, score, quality, price, result, created_at, closed_at, entry_snapshot, score_band ve components içinden yalnızca rsi, emaTrend, macdHist, bbPct, fundingRate. ACL: anon ve authenticated SELECT; service_role SELECT yok.
- **Kritik canlı erişim bulgusu:** `public.kpk_signals` tablosu RLS açık olmasına rağmen `Public can read signals` policy `SELECT USING (true)` olarak mevcut. `has_table_privilege` sorgusu anon ve authenticated rollerinin `kpk_signals` tablosuna doğrudan SELECT yetkisi olduğunu doğruladı. ACL: `anon=rxtm`, `authenticated=rxtm` (ayrıca owner/service_role yetkileri). Dolayısıyla public projection view, temel tablonun doğrudan okumasını şu anda engellemiyor. Ham `components` ve `entry_snapshot_at` gibi view'da çıkarılan alanlar tablo üzerinden erişilebilir durumda olabilir.
- **Realtime:** `pg_publication_tables` sorgusunda `supabase_realtime` publication içinde `kpk_signals` veya `public_signal_feed` için satır bulunmadı. Realtime aboneliği bu tablolar için katalogdan doğrulanmadı.
- **Canlı şema:** `kpk_signals` 547 satır; RLS enabled. `market_sentiment` 30, `exchange_prices` 9, `whale_events` 1021 satır; bunlar yalnızca anlık tablo sayılarıdır. `bist_analysis_records` RLS enabled ve şu an 0 satır.
- **Migration listesi:** canlı Supabase migration geçmişinde görülen sürümler: `20261113175139`, `20261113175141`, `20261118235838`, `20261122071439`, `20261125123742`, `20261125132918`, `20261212202537`. `20261206170000` listede yok.
- **Güvenlik değerlendirmesi:** public feed view tasarımı alan allowlist'i bakımından doğru yönde; ancak temel tablonun anon/authenticated SELECT yetkisi bu korumayı etkisiz bırakıyor. Canlı RLS/grant değişikliği erişimi bozabileceği veya uygulamanın beklediği sorguları etkileyebileceği için kullanıcı onayı olmadan yapılmadı.
- **Test/kanıt:** Supabase Management API ile proje, migration ve tablo metadatası okundu; `pg_class`, `pg_policies`, `pg_publication_tables`, `has_table_privilege` üzerinde yalnızca SELECT sorguları çalıştırıldı. Gerçek anon HTTP/PostgREST isteği, tarayıcı testi veya Realtime bağlantısı yapılmadı.
- **Risk/etki:** Yalnızca okuma. Canlı DB, schema, RLS, grants, migration, data, Edge Function, cron, secrets, env veya deploy değiştirilmedi.
- **Sonraki adım:** `kpk_signals` tablosu için anon/authenticated SELECT yetkisinin kaldırılmasının güvenli rollout planını hazırla: önce tüm frontend sorgularının `public_signal_feed` view'ına taşındığını doğrula, view owner/security semantics ve PostgREST davranışını kontrol et, preview'da anonim ve oturumlu testleri yap. Sonra kullanıcı onayıyla izole migration PR'ı hazırla; canlı DB'ye uygulama ayrıca onay gerektirir. Realtime gerekiyorsa view yerine güvenli event mekanizması tasarla; mevcut tabloları publication'a ekleme kararı ayrı değerlendirilsin.
## Kayıt 0012 — Ham sinyal tablosu erişim kısıtlaması için izole PR

- **Tarih:** 2026-12-13 16:26:09 +03:00 (GitHub PR oluşturma zamanı UTC 13:26:09).
- **İşlem türü:** izole migration branch'i ve PR oluşturma; canlı DB değişikliği yok.
- **Branch:** `security/restrict-public-kpk-signals-table`
- **Base:** `main` @ `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`.
- **Commit:** `485c4f42bef23e73db3e4317e742282d41590986`.
- **Dosya:** `supabase/migrations/20261213150000_restrict_public_kpk_signals_table.sql`.
- **Değişiklik:** `anon` ve `authenticated` rollerinden `public.kpk_signals` üzerindeki tüm tablo ayrıcalıklarını REVOKE; eski `Public can read signals` SELECT policy DROP. `public_signal_feed` view grants korunur; `service_role` yetkileri değiştirilmez.
- **Gerekçe:** canlı katalog doğrudan raw table SELECT erişimini ve herkese açık SELECT policy'yi doğruladı. Browser tarafında bulunan sinyal sorguları `public_signal_feed` kullanıyor; cron tarafı server-side `service_role` ile `kpk_signals` kullanıyor.
- **PR:** #86 https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/86 — açık, merge edilmedi. Oluşturulurken GitHub `mergeable=false` döndürdü; bunun conflict mi yoksa hesaplanmamış durum mu olduğu henüz doğrulanmadı. CI/check sonucu henüz alınmadı.
- **Test:** migration henüz izole DB'de uygulanmadı; SQL syntax, view read, anon/authenticated direct table denial ve service_role cron erişimi çalıştırılarak test edilmedi. PR açılmış olması test/uygulama başarısı değildir.
- **Risk/etki:** yalnızca GitHub branch ve PR değişti. Canlı Supabase migration, DB grants/policy, cron, Edge Function, secrets, env, Vercel veya production değiştirilmedi.
- **Sonraki adım:** PR #86 mergeability ve CI durumunu kontrol et; migration'ı production dışı test DB'sinde uygulayıp şu kabul kriterlerini doğrula: anon/authenticated `kpk_signals` SELECT reddedilir; anon/authenticated `public_signal_feed` SELECT başarılı; service_role cron read/write başarılı. Production uygulama için ayrıca Semih'in açık onayı gerekir.
## Kayıt 0013 — Vercel Supabase URL eşlemesi ve PR #86 CI durumu

- **Tarih:** 2026-12-13 (Europe/Istanbul); araç yanıtında dakika düzeyinde güvenilir yerel zaman damgası yok.
- **Vercel projesi:** `keltos-borsa-analytics` (`prj_7Dw1qo32gDfJ8yvTVmZgoidSCWtk`).
- **URL değişkeni doğrulaması:** Vercel'den değerleri yalnızca okuma yoluyla aldım; `SUPABASE_URL`, `VITE_SUPABASE_URL` ve `VITE_KELTOS_DATA_SUPABASE_URL` üçü de `https://gmwlkkebwpenocatlmty.supabase.co` adresine işaret ediyor. Supabase `keltos` projesinin yönetim API'sinden alınan URL de aynı. Bu üç URL değişkeni için proje eşleşmesi doğrulandı; publishable key içerikleri okunmadı/açığa çıkarılmadı.
- **Env kapsamı:** Preview branch override'ları `feat/unified-market-navigation` branch'ine ait; PR #86 branch'i için ayrıca override tanımlanmadı. URL değişkenleri global target kapsamındadır. Bu yüzden PR #86 Preview build'inin env ile çalışması CI ve runtime testinden sonra ayrıca doğrulanmalı.
- **PR #86:** Vercel CI status `pending` olarak gözlendi. Henüz başarılı build veya migration testi yok.
- **Diğer açık PR'lar tekrar kontrol edildi:** #82, #83, #84 ve #85 hâlâ open, unmerged; base `main`. PR #85 log branch'inin head commit'i bu kayıtların işlendiği güncel commit'tir.
- **Risk/etki:** Yalnızca Vercel env değerleri, Supabase proje URL'si, GitHub PR ve CI metadata okundu. Env değerleri değiştirilmedi; secrets/decrypted key okunmadı; DB/production/main değiştirilmedi.
## Kayıt 0014 — Balina olaylarının çoklu işlem arşivine geçirilmesi için PR

- **Tarih:** 2026-12-13 16:28:45 +03:00 (GitHub PR oluşturma zamanı UTC 13:28:45).
- **İşlem türü:** izole Edge Function değişikliği ve PR; canlı dağıtım yok.
- **Branch:** `feat/whale-trade-archive`
- **Base:** `main` @ `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`.
- **Head commit:** `be156f77c8665635cdf1c13f14048802b0864ef0`.
- **Dosya:** `supabase/functions/kpk-signals-cron/index.ts`.
- **Önceki davranış:** Bybit recent-trade cevabında her coin/market için yalnızca 250.000 USD ve üzerindeki en büyük işlem `whale_events` tablosuna yazılıyordu. Spot limit 60, Linear limit 1000 işlem olarak çekiliyordu; spot/linear ayrı taranıyordu.
- **Yeni önerilen davranış:** dönen sınırlı API penceresindeki tüm eşik üstü işlemler doğrulanıp tek batch upsert ile saklanıyor; mevcut unique `source_trade_id` ile tekrar kayıt engelleniyor. Spot sinyal skorlaması ve eşikler değişmedi. Hatalı fiyat/miktar/notional/side/zaman/execId kayıt dışı kalıyor.
- **Kapsam sınırı:** Bu tam tarihçe değildir. 5 dakikalık sorgular arasında API'nin son işlem penceresinden düşen olaylar kaçabilir. Cüzdan kimliği, cüzdan kümeleri, on-chain transfer, borsa geneli akış, likidasyon veya order-book analizi bu PR'da yoktur. Dashboard son 8 olayı göstermeye devam eder.
- **Şema:** `20261110090000_create_whale_events.sql` mevcut tabloda `source_trade_id`, `category`, `coin`, `side`, `amount_usd`, `price`, `created_at` alanlarını zaten tanımlıyor; bu nedenle yeni migration eklenmedi.
- **PR:** #87 https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/87 — open, not merged. PR açılışında GitHub `mergeable=false` bildirdi; mergeability ve CI ayrıca doğrulanmalı.
- **Test:** kaynak kodda değişiklik yapıldı ve tekrar okundu; otomatik test/build veya gerçek Bybit ingest testi bu kayıtta henüz çalıştırılmadı. PR açılması doğrulama yerine geçmez.
- **Risk/etki:** yalnızca GitHub branch/PR değişti. Canlı DB, Edge Function deployment, cron, secrets, Vercel env, main veya production değiştirilmedi.
- **Sonraki adım:** PR #87 CI ve mergeability kontrolü; sonra unit test ekle/çalıştır ve örnek Bybit response fixture'larıyla bütün eşik üstü işlemlerin yazıldığını, duplicate'lerin engellendiğini, hatalı kayıtların reddedildiğini doğrula. Dashboard kategori, piyasa, işlem sayısı ve coverage diagnostics görünümünü ayrı UI PR'ında ele al.
## Kayıt 0015 — Balina işlem ayrıştırıcısı için birim testleri ve CI doğrulaması

- **Tarih:** 2026-12-13 (Europe/Istanbul); bu işlem için güvenilir dakika düzeyinde yerel zaman damgası alınmadı.
- **PR:** #87, branch `feat/whale-trade-archive`; head commit bu kayıtta `556bef3b65380f606ff099145dcf6369a45edf3c`.
- **İlk CI sonucu:** PR'ın ilk head commit'i `be156f77c8665635cdf1c13f14048802b0864ef0` için Edge Function Check, Signal math verification ve Build Check başarılıydı. Edge Function Check job'unda `deno check supabase/functions/kpk-signals-cron/index.ts` adımı başarılı tamamlandı. Vercel status success olarak raporlandı.
- **Ek test edilebilirlik değişikliği:** `_shared/whale-trades.ts` içine saf trade parser/validator çıkarıldı; cron bu fonksiyonu kullanıyor. `signal-math.test.ts` içine eşik dahil tüm uygun işlemlerin tutulması, hatalı fiyat/miktar/zaman/side/execId reddi, en büyük işlem ve tekrar eden trade ID davranışına yönelik testler eklendi.
- **Güncel CI:** test ekleyen son commit için Build Check run #592 başlatıldı ve kontrol sırasında `in_progress` durumundaydı. Yeni parser testleri için başarılı Deno test sonucu henüz alınmadı; PR ilk CI yeşil sonucunu son test değişiklikleriyle karıştırma.
- **PR durumu:** #87 açık, merge edilmedi. GitHub ilk PR oluşturma yanıtında `mergeable=false` verdi; henüz nedenini kesinleştiren güncel mergeability sonucu alınmadı. PR'da review thread/review kaydı yok.
- **Güvenlik sınırı:** hiçbir canlı Supabase veritabanı, Edge Function deployment, cron, Vercel env, secret, main veya production değişmedi.
- **Sonraki adım:** son commit için Build Check ve PR event kontrollerini bekle; Deno testleri geçmezse düzelt. Ardından Bybit bounded-window coverage sınırlamalarını koruyarak Whale Radar UI'ında Spot/Linear ayrımı, zaman/coin filtreleri ve scan coverage durumunu ele al. Gerçek API ingestion doğrulaması için deploy/cron değişikliği ayrıca onay gerektirir.


## Kayıt 0016 — Balina arşiv CI doğrulaması ve Whale Radar filtre PR'ı

- **Tarih/saat:** 2026-12-13 16:37:34 +03:00 (PR #88 oluşturma zamanı UTC 13:37:34).
- **İşlem türü:** CI doğrulaması, izole UI/i18n geliştirmesi ve PR.
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`.
- **PR #87 doğrulaması:** Head `556bef3b65380f606ff099145dcf6369a45edf3c` için PR event kontrolleri: Edge Function Check run #51, Signal math verification run #47, Build Check run #593 — üçünün de conclusion `success`. Push event Build Check run #592 de `success`. PR #87 güncel metadata: open, unmerged, mergeable=true. Bu CI statik/build/test başarısıdır; gerçek Bybit ingestion veya canlı Edge Function deploy testi değildir.
- **Yeni branch:** `feat/whale-radar-filters`, main başlangıç SHA `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`.
- **Değişen dosyalar:** `src/routes/whale.tsx`, `src/i18n.ts`.
- **Commitler:** UI `12a998ea96ad47ba9d13671e07ddbfa9e9eaa12f`; çeviri `3f6339963ddbee497a5da95b51c80773a6513aba`.
- **Yapılanlar:** Spot/Linear piyasa filtresi ve coin filtresi; seçili örnek içindeki BUY/SELL adetleri ve notional toplamları; filtrelenmiş örnek adedi ve son olay zamanı. TR/EN/DE/FR/AR çevirileri eklendi. Coverage açıklaması PR #87'deki tüm uygun trade'leri saklama hedefiyle güncellendi; Bybit recent-trade pencerelerinin sınırlı olduğu ve arada kaçan işlemler olabileceği açıkça korunuyor.
- **Ölçüm sınırı:** Sayfa hâlâ son 100 saklanmış olayı çeker. Buy/sell notional ve adetleri yalnızca bu yüklenmiş/filtrelenmiş örnek için geçerlidir; tüm borsa akışı, tüm zamanlar veya cüzdan takibi değildir.
- **PR #88:** https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/88 — open, unmerged. PR açılışında mergeability geçici false döndü; sonraki metadata sorgusunda true oldu. Build Check run #597 (push event) kontrol anında `in_progress`; PR event run listesi henüz boştu. Başarılı test sonucu henüz iddia edilmez.
- **Risk/etki:** Yalnızca iki izole GitHub branch/PR ve dokümantasyon kaydı. `main`, production, Vercel deploy/env, Supabase DB/schema/data, Edge Function deployment, cron, secrets veya ücretli servis değiştirilmedi.
- **Sonraki adım:** PR #88 Build Check tamamlanınca sonucunu doğrula; başarısızsa düzelt. Ardından PR #87 ve #88'i ayrı ayrı gözden geçir. Hiçbir PR kullanıcı onayı olmadan merge/deploy edilmez.


## Kayıt 0017 — Whale Radar kapsam metni düzeltmesi ve SELL etiket PR'ı

- **Tarih/saat:** 2026-12-13 16:46:33 +03:00 (PR #89 oluşturma zamanı UTC 13:46:33).
- **PR #88 güncel head:** `6f19f7cc9b856bbad9f49c1b79b1c90f9abf55be`. Coverage çevirileri, PR #87 henüz merge/deploy edilmediği için her uygun işlemin arşivlendiğini olmuş bitmiş gibi söylemeyecek şekilde düzeltildi. Metin, bunun PR #87 merge ve server deployment sonrasına bağlı olduğunu belirtiyor.
- **PR #88 CI:** Build Check run #600 başarıyla tamamlandı. PR #88 açık, merge edilmedi, mergeable=true. Bu bir build kontrolüdür; tarayıcıda görsel/işlevsel test değildir.
- **Yeni PR #89:** https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/89 — branch `fix/homepage-sell-label`, commit `60203265b35de2f260e0cd6f908762851ef294ca`. `src/routes/index.tsx` ana sayfa canlı sinyal kartında BUY olmayan yönün etiketi `SHORT` yerine `SELL` olarak değiştirildi. Sinyal üretimi, TP/SL, P&L ve işlem mantığına dokunulmadı. Gerekçe: kartta Spot SELL/çıkış ile türev short pozisyon ayrımı yok; SHORT etiketi bu verinin desteklemediği bir iddia oluşturuyor.
- **PR #89 CI:** Build Check run #603 kontrol anında `in_progress`; başarı iddia edilmez. PR açık, merge edilmedi, mergeable=true.
- **Güvenlik:** Hiçbir PR merge edilmedi. Main, production, Vercel deploy/env, Supabase DB/schema/data, Edge Function deployment, cron veya secrets değiştirilmedi.
- **Açık iş:** PR #89 CI sonucunu doğrula. Ardından PR #87/#88/#89 için ayrı review ve kullanıcı onayı bekle. Özellikle PR #87 merge/deploy olmadan balina arşiv iyileştirmesi canlı kabul edilmez.


## Kayıt 0018 — PR #89 CI tamamlandı; ana sayfa SELL hesaplama riski doğrulandı

- **Tarih/saat:** 2026-12-13T16:49:23+03:00 (Europe/Istanbul).
- **İşlem türü:** GitHub PR/CI doğrulaması ve salt okunur kaynak kodu incelemesi.
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`.
- **PR durumları:** #87 açık, merge edilmemiş, mergeable=true; head `556bef3b65380f606ff099145dcf6369a45edf3c`. #88 açık, merge edilmemiş, mergeable=true; head `6f19f7cc9b856bbad9f49c1b79b1c90f9abf55be`. #89 açık, merge edilmemiş, mergeable=true; head `60203265b35de2f260e0cd6f908762851ef294ca`. #86 güvenlik migration PR'ı da açık ve merge edilmemiş; head `485c4f42bef23e73db3e4317e742282d41590986`.
- **CI kanıtı:** PR #87 head için Vercel Preview Comments, build, typecheck, deno-tests ve ikinci build check tamamlandı; hepsi success. PR #88 head için Vercel Preview Comments ve iki build check success. PR #89 head için iki build check success (run id 49117305934 ve ilişkili ikinci build check). Bunlar CI/build/test kontrolleridir; canlı ingestion, gerçek tarayıcı davranışı veya production kabul testi değildir.
- **Kod incelemesi:** `src/routes/index.tsx` main branch'inde `MergedSignal` arayüzü yalnızca coin/signal/price/date/result/score içeriyor. `fetchMergedSignals()` `public_signal_feed` içinden `coin,signal,price,created_at,result,score` seçiyor; piyasa türü (spot/linear) taşınmıyor. `computeLive()` ise BUY dışındaki her sinyali short gibi ele alarak ters P&L, hedef, stop ve ilerleme hesaplıyor. Ana sayfa kartı bu değeri yüzde/P&L gibi gösteriyor. Bu nedenle PR #89'un etiket değişikliği SHORT ifadesini düzeltse de SELL için short yönlü P&L/TP/SL semantiğini düzeltmiyor.
- **Değerlendirme:** KELTOŞ sinyal üretiminin ilgili akışı Bybit Spot OHLCV temelli olduğundan SELL'i otomatik olarak short pozisyon saymak güvenli değil. Ancak mevcut public feed şeması piyasa türünü taşımadığından karttaki her kaydın spot/linear bağlamı bu dosyadan tek başına kesinleştirilemiyor. Bu nedenle bu oturumda hesaplama kodu değiştirilmedi. Takip işi: sinyal kaynağı/market type veri sözleşmesini doğrula; SELL için gerçek getiri yerine tarafsız fiyat değişimi göster veya short metriklerini gizle; ancak kanıt ve test sonrası ayrı izole PR hazırla.
- **Test/kanıt:** GitHub PR metadata ve commit check-runs API okundu; main `src/routes/index.tsx` kaynak kodu okundu. Bu oturumda yerel build veya browser testi çalıştırılmadı.
- **Risk/etki:** Salt okunur inceleme. Hiçbir PR merge edilmedi; main, production, Vercel env/deployment, Supabase DB/schema/data, Edge Function, cron veya secret değiştirilmedi.
- **Durum:** PR #87/#88/#89 CI yeşil ve review için hazır; PR #89 için ek semantik düzeltme ihtiyacı bulundu. Canlı sistemde hiçbir değişiklik yok.
- **Sonraki adım:** Sinyal üretim ve `public_signal_feed` view şemasını karşılaştırarak market type bilgisinin kaynağını doğrula; ardından SELL kartı için güvenli gösterim değişikliğini ayrı branch/PR olarak hazırla. PR merge/deploy öncesi kullanıcı onayı al.


## Kayıt 0019 — SELL sinyalinin üretim kaynağı ve performans semantiği incelendi

- **Tarih/saat:** 2026-12-13T16:49:23+03:00 (aynı inceleme oturumu; dakika düzeyinde ayrı zaman kaydı alınmadı).
- **İşlem türü:** salt okunur Edge Function ve ortak sinyal matematiği incelemesi.
- **Dosyalar:** `supabase/functions/kpk-signals-cron/index.ts`, `supabase/functions/kpk-signals-cron/_shared/signal-math.ts`, `supabase/migrations/20261206170000_public_signal_feed.sql`.
- **Doğrulanan üretim kaynağı:** `fetchKlines(symbol)` Bybit V5 `category=spot`, 15 dakikalık mum uç noktasını kullanıyor. Cron her coin için bu Spot mumlarıyla `analyzeCoin` çağırıyor. Linear perpetual işlemleri ayrı whale diagnostics/whale_events akışında tutuluyor ve kaynak yorumunda Spot sinyal puanlamasını etkilemediği açıkça yazıyor.
- **Doğrulanan sonuçlandırma semantiği:** `resolveTPSLWithKlines` aynı Bybit Spot mum geçmişini alıp `resolveSignalFromCandles(signal,...)` çağırıyor. `signal-math.ts` içindeki `getTradeLevels` SELL için hedefi girişin altında, stop'u üstünde kuruyor; `evaluateCandleOutcome` SELL için low <= target ve high >= stop kontrolleri yapıyor. Böylece SELL, performans motorunda düşüş yönlü/short-benzeri teorik işlem olarak ölçülüyor. `calculatePerformanceSummary` de BUY ve SELL'i bu sonuç etiketleri üzerinden ayrı grupluyor.
- **Veri sözleşmesi açığı:** `public_signal_feed` view allowlist'i `coin, signal, score, quality, price, result, created_at, closed_at, entry_snapshot, score_band, components` alanlarını veriyor; market type yok. Ana sayfanın `MergedSignal` modeli ve select listesinde de market type yok. Mevcut üretim akışı Spot olsa da public view üzerinden ürünün gelecekteki piyasa türü ayrımını gösterecek alan taşınmıyor.
- **Yorum / belirsizlik:** Bu bulgu otomatik olarak hesaplama hatası demek değildir: motor SELL'i Spot fiyat serisi üzerinde bearish paper-trade tahmini olarak modellemiş olabilir. Ancak kullanıcıya gösterilen metin ve ürün vaadi SELL'i Spot çıkış/kaçınma sinyali olarak tanımlıyorsa, short-benzeri TP/SL ve getiri bu anlamla çelişir. Mevcut kod tek başına hangi ürün semantiğinin kullanıcı tarafından onaylandığını kanıtlamaz. Bu nedenle bu oturumda sinyal math, resolver, performans veya UI hesaplaması değiştirilmedi.
- **Gerekli karar öncesi çalışma:** Kayıtlı sinyallerin gerçek strateji tanımını ve mevcut performans raporlarının BUY/SELL hesaplama varsayımını ürün rehberiyle karşılaştır. İki seçenek açıkça ayrıştırılmalı: (a) bearish paper-trade/short simülasyonu; veya (b) spot SELL/çıkış-önleme sinyali ve yalnızca fiyat değişimi/kaçınılan düşüş metriği. Karar olmadan geçmiş performans rakamlarını yeniden etiketleme.
- **Test/kanıt:** Kaynak kodu okundu; bu oturumda Deno testleri tekrar çalıştırılmadı, build veya canlı DB sorgusu yapılmadı.
- **Risk/etki:** Salt okunur. Kod, migration, main, production, Supabase, Vercel, cron, secrets ve veri değişmedi.
- **Durum:** SELL semantiğinin UI ile performans motoru arasında açıkça belgelenmesi gerektiği doğrulandı; davranışın yanlış olduğu kesin hükme bağlanmadı.
- **Sonraki adım:** Ürün semantiğini mevcut KELTOŞ ana rehberindeki kararlarla karşılaştır; sonra kullanıcıya onaylatılacak tek bir tutarlı SELL davranışı öner ve gerekiyorsa ayrı PR hazırla.


## Kayıt 0020 — Spot SELL ana sayfa gösterimi için izole PR #90 hazırlandı

- **Tarih/saat:** 2026-12-13T16:54:44+03:00 (Europe/Istanbul).
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`.
- **Branch:** `fix/spot-sell-neutral-live-display`, başlangıç commit'i PR #89 head `60203265b35de2f260e0cd6f908762851ef294ca`.
- **Commit:** `282614765c9044852ff07999c5eb4ca92ee9e47b`.
- **PR:** #90 — https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/90. Açık, merge edilmedi. Base branch bilerek `fix/homepage-sell-label` (PR #89); PR #89 merge edilmeden #90 main'e alınamaz.
- **Dosya:** `src/routes/index.tsx`.
- **Değişiklik:** BUY kartlarının mevcut long P&L/TP/SL/progress gösterimi korundu. SELL için ters yönlü short P&L/TP/SL/progress kaldırıldı; bunun yerine Bybit giriş fiyatı ile mevcut Binance Spot referans fiyatı arasındaki tarafsız fiyat değişimi yüzdesi, giriş ve güncel fiyat gösteriliyor. Giriş ve güncel fiyat finite/pozitif değilse hesaplama yapılmıyor. Sinyal üretimi, tarihsel resolver ve performans özeti değiştirilmedi.
- **Önemli açıklama:** SELL kartındaki yüzde getiri, kâr veya kaçınılan zarar değildir; yalnızca iki borsa arasındaki referans fiyat değişimidir. Bybit giriş fiyatı/Binance güncel Spot fiyatı farkı nedeniyle yaklaşık karşılaştırmadır.
- **Diff kontrolü:** GitHub compare sonucu base `60203265b35de2f260e0cd6f908762851ef294ca` → head `282614765c9044852ff07999c5eb4ca92ee9e47b`; 1 commit, yalnızca `src/routes/index.tsx`, 31 ekleme / 18 silme.
- **CI:** Build check run `49118100088` (job `151092926357`) kontrol anında in_progress. Başarılı olduğu iddia edilmedi; tekrar kontrol edilmeli.
- **Test sınırı:** Tarayıcı görsel/işlev testi yapılmadı. CI build bekleniyor.
- **Güvenlik:** PR #90 açık ve merge edilmedi. Main, production, Vercel deployment/env, Supabase DB/schema/data, cron, secrets ve ücretli servislerde değişiklik yok.
- **Sonraki adım:** PR #90 build sonucunu tekrar kontrol et; başarılıysa PR #89 bağımlılığıyla birlikte diff'i incele. #89 ve #90 için merge/deploy öncesi kullanıcı onayı al.


## Kayıt 0021 — PR #90 build doğrulandı; SELL performans test sözleşmesi incelendi

- **Tarih/saat:** 2026-12-13T16:56:32+03:00 (Europe/Istanbul).
- **PR #90:** `fix/spot-sell-neutral-live-display`, head `282614765c9044852ff07999c5eb4ca92ee9e47b`; PR açık ve merge edilmedi.
- **CI sonucu:** Build Check run `49118100088`, job `build`; tüm adımlar tamamlandı. Production build, deterministik finansal analiz/import testleri, Deno kurulumu ve historical kline loader testleri başarılı. Bu, PR branch'inin CI/build doğrulamasıdır; tarayıcıda görsel/işlev testi veya canlı veri testi değildir.
- **SELL semantiği için test dosyası:** `supabase/functions/kpk-signals-cron/signal-math.test.ts` incelendi. Mevcut testler SELL hedefini girişin %2,5 altında, stop'u %2 üstünde doğruluyor; SELL mum testleri de düşüş yönlü TP ve yükseliş yönlü SL davranışını doğruluyor. Performans testi BUY ve SELL sonuçlarını aynı TP/SL yüzdeleriyle brüt teorik EV'ye dahil ediyor. Dolayısıyla short-benzeri SELL yaklaşımı yalnızca üretim kodunda değil, otomatik test sözleşmesinde de yerleşik.
- **Karar sınırı:** Testlerin yeşil olması, bu ürün semantiğinin kullanıcı hedefi açısından doğru olduğunu kanıtlamaz. Spot SELL'in çıkış/kaçınma uyarısı mı yoksa bearish paper-trade simülasyonu mu olduğu belirlenmeden resolver, geçmiş kayıtlar veya performans metrikleri değiştirilmedi.
- **Değişiklik/etki:** Bu kayıt oturumunda yalnızca GitHub kaynak ve CI verileri okundu; uygulama kodu, migration, main, production, Supabase, Vercel, cron, secrets veya kullanıcı verisi değiştirilmedi.
- **Durum:** PR #90 CI başarılı; PR #89 bağımlılığı sürüyor. PR #90 için merge/deploy yapılmadı. SELL tarihsel performans semantiği ürün kararı bekliyor.
- **Sonraki adım:** PR #89/#90 diff ve bağımlılık durumunu güncel kontrol et; ardından KELTOŞ ana rehberindeki SELL tanımını doğrula. Rehberde açık karar yoksa kullanıcıdan tek bir ürün semantiği kararı al; ondan önce tarihsel hesaplamaya dokunma.


## Kayıt 0022 — Ana rehber ve white-label devir dosyasıyla SELL kapsamı karşılaştırıldı

- **Tarih/saat:** 2026-12-13T17:02:00+03:00 (Europe/Istanbul; oturum kontrol zamanı).
- **Kaynaklar:** Library `MASTER_PROJECT_GUIDE.md`; `KELTOS_WhiteLabel_Urun_ve_Devir_Dosyasi.pdf` (özellikle sayfa 1–3); GitHub PR #89 ve #90 güncel metadata/diff/comment.
- **Ana rehberdeki ürün hedefi:** BUY ve SELL yönlerini değerlendirmek; olası düşüşleri gerçekleşmeden önce tespit etmeye çalışmak; erken uyarı, risk/karar desteği. Ancak ana rehber SELL'in pozisyon kapatma/kaçınma sinyali mi yoksa short paper-trade mi olduğunu açıkça tanımlamıyor.
- **White-label devir dosyası:** Ürün BUY/SELL/WAIT sinyalleri, giriş fiyatı, skor, hedef/stop ve teorik TP/SL sonuç geçmişi olarak tanımlanıyor. Performansın teorik TP/SL kurallarına dayandığı ve komisyon, spread, kayma, fonlama ve gerçek emir gerçekleşmesini hesaba katmadığı açıkça yazıyor. Bu tanım mevcut short-benzeri SELL TP/SL testleriyle uyumlu; fakat tek başına SELL'in gerçek short işlem önerisi olduğunu kanıtlamıyor.
- **Sonuç:** İki doküman birlikte okunduğunda SELL'in düşüş/risk uyarısı olduğu açık; fakat tarihsel performans motorunda düşüş yönlü teorik TP/SL olarak modellenmesi de mevcut devir dokümanıyla çelişmiyor. Bu nedenle performans resolver'ını değiştirmek için yeterli dayanak yok. PR #90 yalnızca ana sayfadaki SELL kartının short P&L/TP/SL gibi sunulmasını önlüyor; tarihsel teorik performansı değiştirmiyor.
- **PR durumu:** #89 ve #90 açık, merge edilmemiş; #90 base'i #89 branch'i. Her ikisi de mergeable=true olarak döndü. PR #90 CI Build Check başarılı (run `49118100088`).
- **Vercel kontrolü:** PR #89 ve #90 yorumlarında Vercel botu Preview deployment'ın `api-deployments-free-per-day` nedeniyle başarısız olduğunu bildirmiş: günlük 100'den fazla deployment, “try again in 24 hours”. Bu bir Preview deployment kısıtıdır; GitHub CI build başarısını geçersiz kılmaz. Ücretli plana geçiş veya ücretli işlem yapılmadı.
- **Değişiklik/etki:** Salt okunur kaynak/doküman incelemesi ve changelog güncellemesi. Uygulama kodu, main, production, Supabase, Vercel env, cron, secrets veya kullanıcı verisi değiştirilmedi.
- **Durum:** SELL semantiğinin ürün düzeyinde eksik tanımı tespit edildi; teorik performans modeli dokümante edilen kapsamla uyumlu görünüyor. PR #89/#90 için Vercel Preview doğrulaması kota nedeniyle bekliyor. Merge/deploy yok.
- **Sonraki adım:** Vercel'in ücretsiz deployment kotası yeniden açılınca Preview'ı tekrar dene; ücretli yükseltme önermeden önce mevcut ücretsiz limit penceresini bekle. PR #89 ve #90'ı kullanıcı onayı olmadan birleştirme.


## Kayıt 0023 — Supabase URL ortam değişkenleri ve PR #83/#84 yeniden kontrol edildi

- **Tarih/saat:** 2026-12-15T00:20:00+03:00 (Europe/Istanbul; oturum kontrol zamanı).
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`.
- **Kaynaklar:** KELTOŞ `MASTER_PROJECT_GUIDE.md`; Vercel proje metadata, environment-variable metadata/decrypted URL validation, deployment metadata; GitHub PR #83/#84, ilgili CI kontrolleri ve `feat/unified-market-navigation` branch kaynakları.
- **PR durumu:** #83 `fix/bist-auth-middleware-import` açık, merge edilmedi, mergeable=true. #84 `feat/unified-market-navigation` açık, merge edilmedi, mergeable=true. PR #84 build kontrolleri başarılı.
- **Preview:** #84 commit `61df50e1f6fab4486b1d138d09085d71b6f07a4f` için deployment `dpl_4uuxSUQ7bDJopTiM4zB3DMxFsTzT` READY ve preview hedefli olarak döndü. Deployment metadata/READY durumu tarayıcıdaki uygulama davranışını kanıtlamaz.
- **Environment metadata:** `SUPABASE_URL`, `VITE_SUPABASE_URL` ve `VITE_KELTOS_DATA_SUPABASE_URL` değişkenleri mevcut. Decrypted değerler yalnızca bellekte doğrulandı; üçü de `https://<project-ref>.supabase.co` biçimine uyuyor, boşluk veya çevreleyen tırnak yok. Kullanıcıya hiçbir secret/key değeri aktarılmadı. URL değişkenlerinde bu oturumda hiçbir değişiklik yapılmadı.
- **Kod incelemesi:** Auth client `VITE_SUPABASE_URL` (SSR fallback `SUPABASE_URL`) kullanıyor; public data client `VITE_KELTOS_DATA_SUPABASE_URL` kullanıyor. Her iki client'ın kaynak kodu incelendi. İncelenen URL değerlerinin biçimi geçerli olduğundan, önceki `Invalid supabaseUrl` hatasının mevcut kök nedeni yalnızca Vercel env metadata'sından kesinleştirilemedi. Preview route'larının gerçek tarayıcı/console testi bu oturumda yapılamadı; genel web erişim aracı Vercel preview URL'sini açamadı ve mevcut bağlı araçlarda bağımsız browser otomasyonu bulunamadı.
- **Önemli ayrım:** URL env değişkenleri şu an biçim olarak doğru görünse de bu, ilgili deployment'ın build sırasında aynı değerleri aldığı veya uygulamanın çalıştığı anlamına gelmez. #84 preview'da `/`, `/signals`, `/performance`, `/whale`, `/radar`, `/exchange`, `/borsa` route smoke testleri hâlâ bekliyor.
- **Değişiklik/etki:** Yalnızca salt okunur inceleme ve bu changelog kaydı. Uygulama kodu, main, production, Vercel environment variables, Supabase DB/schema/data, cron, secrets veya ücretli servis değiştirilmedi. Merge/deploy tetiklenmedi.
- **Sonraki adım:** Kullanıcı tarafında mevcut #84 Preview URL'sinde route/console doğrulaması yapılmalı veya gerçek browser otomasyonu erişilebilir olduğunda aynı testler yürütülmeli. Hata tekrar ederse console stack ile hangi Supabase client'ın çağrıldığı belirlenmeden env değerleri değiştirilmemeli. Kripto route'ları doğrulanmadan yeni özellik veya BIST entegrasyon genişletmesi yapılmamalı.


## Kayıt 0024 — Supabase URL hatası için deployment/env zaman sırası ve runtime kayıtları

- **Tarih:** 2026-12-15 (oturum devamı; kesin saat kaydedilmedi).
- **Repo:** `semihtoktas2018-byte/signal-magic-grab`; changelog branch'i `docs/keltos-project-audit-log`.
- **Rehber:** Library'deki MASTER_PROJECT_GUIDE.md baştan sona yeniden okundu. Öncelik kripto route hatasını çözmek; main/production, env, Supabase ve ücretli işlemler için açık onay olmadan değişiklik yok.
- **Vercel deployment listesi:** feat/unified-market-navigation branch'inde üç READY deployment bulundu; en yenisi dpl_4uuxSUQ7bDJopTiM4zB3DMxFsTzT, commit 61df50e1f6fab4486b1d138d09085d71b6f07a4f. Bunlar yalnızca deployment durumunu kanıtlar, uygulama smoke testini değil.
- **Env/deployment zaman korelasyonu:** SUPABASE_URL, VITE_SUPABASE_URL, VITE_KELTOS_DATA_SUPABASE_URL için Vercel kayıtlarındaki son güncelleme zamanları sırasıyla 1797163537684, 1797163536157, 1797163539506 ms epoch. En yeni #84 deployment 1797164937615 ms epoch'ta oluşturulmuş; yani bu env kayıtlarının son güncellenmesinden sonra. Üç değişkenin decrypted içerikleri kullanıcıya gösterilmeden doğrulandı: geçerli https://<project-ref>.supabase.co biçimi, boşluk/tırnak yok, preview target dahil. Bu bulgu eski env ile build edildi hipotezini zayıflatır; deployment'ın efektif build-time env snapshot'ını tek başına kanıtlamaz.
- **Runtime gözlemi:** Vercel runtime error sorgusunda seçilen 24 saatlik pencerede hata kümesi bulunmadı. Preview deployment'a özel son 30 dakika error/warning log sorgusunda kayıt bulunmadı. Daha eski 24 saatlik log sorgusu Hobby planının runtime-log retention sınırı nedeniyle reddedildi; bu hata yok kanıtı değildir. Tarayıcı hatası client-side olabileceği için Vercel runtime loglarının boş olması çözüm kanıtı değildir.
- **Erişim kısıtı:** Web aracı preview URL'sini açamadı. Bu oturumda ücretli Vercel desktop/sandbox açılmadı; bağımsız tarayıcı testi yapılmadı. Dolayısıyla ana sayfa, /signals, /performance, /whale, /radar, /exchange ve /borsa route'larının gerçek kullanıcı tarayıcısında açıldığı doğrulanmadı.
- **Değişiklik/etki:** Sadece salt okunur Vercel/GitHub/Library kontrolleri ve bu kayıt. Uygulama kodu, main, production, environment variables, Supabase DB/schema/data, cron, secrets veya deployment değiştirilmedi; ücretli kaynak kullanılmadı.
- **Sonuç/sonraki adım:** Üç URL'nin mevcut Vercel kayıtları biçimsel olarak doğru ve en yeni #84 deployment env güncellemelerinden sonra oluşturulmuş. Buna rağmen geçmişte kullanıcı tarafından bildirilen Invalid supabaseUrl hatasının kök nedeni henüz kanıtlanmadı. Yeni env değişikliği veya tahmini kod düzeltmesi yapılmamalı. Bir sonraki kesin teşhis için aynı deployment üzerinde tarayıcı Console stack'inin tam dosya/satır bilgisi ve hangi client init'e girdiği görülmeli; ardından sadece ilgili client'a hedefli düzeltme/test uygulanmalı.


## Kayıt 0025 — Mobil oturumda Preview adresi ve Supabase client kaynak kodu yeniden incelendi

- **Tarih/saat:** 2026-12-15T15:51:00+03:00 (Europe/Istanbul).
- **Kullanıcı testi:** Kullanıcı yanlışlıkla açılan `f0.vercel.app` adresinin 404 ekranını paylaştı; doğru #84 Preview bağlantısı verildi ve kullanıcı doğru bağlantının açıldığını bildirdi. Bu yalnızca adresin açıldığını doğrular; uygulama içi route ve Supabase fonksiyonları henüz test edilmedi.
- **Vercel:** `feat/unified-market-navigation` için deployment listesi yeniden sorgulandı. #84 commit `61df50e1f6fab4486b1d138d09085d71b6f07a4f` için üç READY deployment bulundu; en yenisi `dpl_4uuxSUQ7bDJopTiM4zB3DMxFsTzT`. Deployment statüsü uygulama smoke testi değildir.
- **Kod incelemesi:** #84 branch'inde `src/integrations/supabase/client.ts`, `src/lib/data-client.ts`, `src/lib/typed-supabase.ts` ve `vite.config.ts` okundu. Auth client URL kaynağı `import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL`; public data client URL kaynağı `import.meta.env.VITE_KELTOS_DATA_SUPABASE_URL`. İki client ayrı proxy ile lazy-init ediliyor. Auth client'ta eksik env kontrolü var, fakat URL biçim doğrulaması yok; public data client'ta da yalnızca boşluk kontrolü var, URL biçim doğrulaması yok. Geçmişteki Invalid supabaseUrl hatasının hangi client'tan geldiği henüz kanıtlanmadı.
- **Önemli:** Bu inceleme, geçersiz URL hatası için client ayrımının yapılması gerektiğini netleştirdi; fakat tahmini kod değişikliği yapılmadı. Hata stack'inin tam dosya/satır bilgisi veya ilgili route'un hangi client'ı ilk kullandığı tespit edilmeden düzeltme yapmak güvenli değil.
- **Kısıt:** Kullanıcı mobilde. Bu oturumda masaüstü tarayıcı/DevTools veya bağımsız browser otomasyonu kullanılmadı. Doğru preview adresi açıldı bilgisi kullanıcıdan alındı; /, /signals, /performance, /whale, /radar, /exchange, /borsa için route smoke test sonucu yok.
- **Değişiklik/etki:** Salt okunur GitHub/Vercel/Library incelemesi ve bu changelog kaydı. Uygulama kodu, main, production, Vercel env, Supabase DB/schema/data, cron veya secrets değiştirilmedi; ücretli kaynak kullanılmadı.
- **Sonraki adım:** Kodda iki client'ın hangi route/component tarafından ilk çağrıldığını takip et; hatanın tam kaynağına göre yalnızca ilgili client'ta güvenli URL doğrulaması/hata mesajı tasarla ve ayrı PR'da test et. Kullanıcıdan telefonda DevTools açmasını isteme.


## Kayıt 0026 — Vercel Google OAuth 404 için Supabase OAuth PR'ı açıldı

- **Tarih/saat:** 2026-12-15T22:25:00+03:00 (Europe/Istanbul).
- **Kanıt:** Kullanıcının ekran görüntüsünde Vercel origin üzerinde `/~oauth/initiate?provider=google...` isteği 404 dönüyor. #84 branch'indeki `src/routes/login.tsx` Google giriş handler'ı `lovable.auth.signInWithOAuth("google", { redirect_uri: ... })` çağırıyordu. `src/integrations/lovable/index.ts` bu çağrıyı `@lovable.dev/cloud-auth-js` ile Lovable OAuth başlatıcısına iletiyor. Vercel'de bu Lovable başlangıç rotası bulunmadığından 404 gözlemiyle kaynak kodu uyumlu.
- **Değişiklik:** İzole branch `fix/google-oauth-supabase-vercel`, base `feat/unified-market-navigation` commit `61df50e1f6fab4486b1d138d09085d71b6f07a4f` üzerinden açıldı. Yalnızca `src/routes/login.tsx` değiştirildi: Lovable auth import'u kaldırıldı; Google butonu Supabase `auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/login" } })` kullanacak şekilde değiştirildi. E-posta/şifre, kayıt ve şifre sıfırlama akışlarına dokunulmadı.
- **PR:** #91 — https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/91; branch `fix/google-oauth-supabase-vercel`; commit `9df7452c30d7dc3c318cdc476fdeb71f21f8b2a2`; base `feat/unified-market-navigation`; açık ve merge edilmemiş. Commit workflow sorgusunda henüz workflow run dönmedi; CI sonucu bekleniyor.
- **Sınırlar:** Supabase Auth Google provider etkinliği ve Google Cloud'daki Supabase callback URI ayarları dış sistem konfigürasyonudur; bu PR bunları değiştirmez ve OAuth round-trip henüz test edilmedi. Preview deployment ve gerçek Google giriş testi olmadan düzeldi denemez.
- **Etki/güvenlik:** Yalnızca izole feature branch ve PR. `main`, production, Vercel environment variables, Supabase DB/schema/settings, Google Cloud ayarları, cron, secrets ve kullanıcı verisi değiştirilmedi. Ücretli araç kullanılmadı.
- **Sonraki adım:** PR CI sonucunu kontrol et. Preview açılabildiğinde Supabase OAuth redirect URL ve provider ayarlarını doğrula; ardından Google girişini uçtan uca test et. Kullanıcı onayı olmadan merge/production deploy yok.


## Kayıt 0027 — Google OAuth düzeltmesi CI ve Vercel Preview aşamalarını geçti

- **Tarih/saat:** 2026-12-15T22:27:00+03:00 (Europe/Istanbul).
- **PR:** #91 `fix/google-oauth-supabase-vercel` → `feat/unified-market-navigation`; commit `9df7452c30d7dc3c318cdc476fdeb71f21f8b2a2`. PR yeniden okundu; diff yalnızca `src/routes/login.tsx` dosyasında Lovable OAuth helper yerine Supabase Auth `signInWithOAuth` kullanıldığını doğruluyor. PR açık, merge edilmemiş, mergeable=true.
- **CI:** Commit için GitHub Actions `Build Check` run #617 (run ID `49627175678`) tamamlandı, conclusion `success`. PR event sorgusunda workflow görünmedi; push event run başarıyla tamamlanmış.
- **Vercel Preview:** Vercel bot PR yorumunda deployment READY bildirdi: `https://keltos-borsa-analytics-git-fix-91c887-semihs-projects-2c0554f0.vercel.app`, deployment `CViAJp7qxETmsYHQRi58xVXrSZME`. Bu build'in deploy edildiğini doğrular; OAuth round-trip'i doğrulamaz.
- **Doğrulama sınırı:** Henüz gerçek Google buton tıklaması, Google consent ekranı, Supabase callback ve uygulamaya geri dönüş test edilmedi. Supabase Google provider ayarı ve Google Cloud redirect URI kontrol edilmedi/değiştirilmedi. Bunlar hatanın kalan olası konfigürasyon bağımlılıklarıdır.
- **Değişiklik/etki:** Bu kayıt dışında yalnızca GitHub/Vercel salt okunur kontrolleri. PR #91'deki mevcut feature branch değişikliği korunuyor; main, production, Supabase, Google Cloud, env, secrets ve kullanıcı verisi değiştirilmedi. PR merge edilmedi.
- **Sonraki adım:** Kullanıcı PR #91 Preview üzerinde Google ile devam et butonunu tıklayarak uçtan uca testi yapsın; açılan ekran/URL veya hata metniyle kalan callback/provider konfigürasyonunu teşhis et. Test geçmeden merge yok.


## Kayıt 0028 — KELTOŞ kimlik doğrulama akışları iki dalda ayrı ayrı güçlendirildi

- **Tarih/saat:** 2026-12-15T22:45:00+03:00 (Europe/Istanbul; oturum kontrol zamanı).
- **Proje ayrımı:** Canlı Vercel Production'ın `main` commit'i `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`; birleşik navigasyon Preview tabanı `feat/unified-market-navigation` commit'i `61df50e1f6fab4486b1d138d09085d71b6f07a4f`. Kod bu iki tabanda ayrı incelendi. İkisi de aynı eski login implementasyonunu taşıyordu; her biri için ayrı PR hazırlandı.
- **Kod incelemesinden doğrulanan sorunlar:** (1) İki dalın `src/routes/login.tsx` dosyası Google girişini `@lovable.dev/cloud-auth-js` üzerinden Lovable OAuth başlatıcısına gönderiyordu; Vercel origin üzerinde `/~oauth/initiate` 404 ekranıyla uyumlu. (2) Şifre sıfırlama yalnızca `resetPasswordForEmail(... redirectTo: /login)` çağrısı yapıyordu; `PASSWORD_RECOVERY` callback UI'si veya `auth.updateUser({password})` ekranı yoktu. (3) `src/routes/signals.tsx` çıkış handler'ı `signOut()` hatasını kontrol etmeden login'e yönlendiriyordu. (4) Sinyal terminalindeki oturum kontrolü tek seferlik `getSession()` idi; `SIGNED_OUT` olayı dinlenmiyordu. (5) E-posta/şifre giriş ve kayıt zaten Supabase Auth çağrılarını kullanıyordu; bunların sağlayıcı değişimi yapılmadı.
- **Düzeltme kapsamı — her iki dalda aynı davranış:** Google girişini native Supabase `signInWithOAuth({provider:"google"})` akışına taşı; Google callback'i `/login` olarak tut. Şifre sıfırlama e-postasının dönüş adresini `/login?flow=recovery` yap; URL işareti ve `PASSWORD_RECOVERY` event'iyle kurtarma ekranını göster; yeni şifre ve tekrarını doğrula; `auth.updateUser({password})` ile kaydet. E-posta girişinde başarılı navigasyonu await et. Sinyal terminalinde `SIGNED_OUT` olayını dinle; çıkış hatasında login'e yönlendirme, kullanıcıya hata göster.
- **Preview PR:** #91 https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/91; branch `fix/google-oauth-supabase-vercel`; base `feat/unified-market-navigation`; head commit `ceaed9264478e8e63f71c5903d101fa91d320c03`; açık, merge edilmedi, mergeable=true. Vercel Preview deployment `dpl_FBJRj56156XM1LourhTtqBbGxk59` READY; URL `https://keltos-borsa-analytics-git-fix-91c887-semihs-projects-2c0554f0.vercel.app`. Son commit için GitHub workflow run sorgusu henüz run döndürmedi; CI başarı iddiası yok.
- **Production tabanı PR:** #92 https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/92; branch `fix/auth-lifecycle-production`; base `main`; head commit `054b208dbe3fc498ebf5bb4335e48b07fc020868`; açık, merge edilmedi, mergeable=true. GitHub Actions Build Check run #633 / run ID `49629075047` başarılı; install, production build, deterministic analysis/import tests, Deno setup, historical kline tests ve dataset downloader check adımları başarılı. Vercel branch deployment `dpl_gbr4NWRw11DMrApCfqn8NytmW5Ui` son kontrolde BUILDING; production hedefli değil, yalnızca Preview.
- **Test sınırları:** CI build/test başarıları gerçek Google OAuth, e-posta doğrulama, password recovery e-postası, session persistence/refresh ve logout round-trip testlerinin yerine geçmez. #91 için son head commit CI sonucu henüz görünmedi. #91 Preview READY; #92 Preview build'i devam ediyor. Tarayıcı E2E testi henüz yapılmadı.
- **Dış konfigürasyon:** Supabase Auth Google provider etkinliği, Google Cloud'da Supabase callback URL ve Supabase redirect allow-list ayarları salt okunur/henüz doğrulanmadı; hiçbir ayar değiştirilmedi. Bunlar Google OAuth'un uçtan uca tamamlanması için gerekli.
- **Değişiklik/etki:** Sadece ayrı feature branch'ler ve PR'lar. `main`, production alias/deployment, Supabase DB/schema/settings/data, Vercel env, secrets, Google Cloud, cron veya kullanıcı hesapları değiştirilmedi. PR'lar merge edilmedi. Ücretli araç kullanılmadı.
- **Sonraki adım:** PR #91 Preview'da Google giriş, e-posta giriş/kayıt, şifre sıfırlama ve çıkış E2E testlerini yap; #92 CI/Preview sonucunu takip et. Dış sağlayıcı ayarları gerekiyorsa kullanıcı onayı olmadan değiştirme. Her iki PR da test tamamlanmadan merge edilmemeli.


## Kayıt 0029 — Production sayfası kullanıcıda yükleme hatası gösterdi; Vercel HTTP/SSR kontrolleri 200

- **Tarih/saat:** 2026-12-15T22:58:00+03:00 (Europe/Istanbul).
- **Kullanıcı kanıtı:** Kullanıcı `https://keltos-borsa-analytics.vercel.app` adresinde “This page didn't load / Something went wrong on our end” ekranını paylaştı. Bu ekran gerçek tarayıcıdaki kullanıcı deneyiminde hata olduğunu gösterir; tek başına kök nedeni veya auth hatası olduğunu göstermez.
- **HTTP/SSR kontrolleri:** Vercel'in korumalı URL fetch aracı Production `/` ve `/login` yollarına HTTP 200 / HTML döndürdü. Ayrıca `/signals`, `/performance`, `/whale`, `/radar`, `/exchange`, `/borsa`, `/news` yollarının her biri HTTP 200 HTML döndürdü. Bu yalnızca HTTP ve sunucu tarafı route render'ını doğrular; tarayıcı JS bundle yüklenmesi, hydration, API/Supabase çağrıları veya etkileşimleri doğrulamaz.
- **Vercel telemetry:** Son 1 saatlik Runtime Errors sorgusu hata kümesi döndürmedi. Son 30 dakikalık Production runtime logs sorgusu hata/fatal log döndürmedi. Bu sonuçlar tarayıcı taraflı hatayı dışlamaz; runtime log kaydı yokluğu uygulamanın sorunsuz olduğunu kanıtlamaz.
- **Production kimliği:** `keltos-borsa-analytics.vercel.app` şu anda READY Production deployment `dpl_4EKcjhqrFwAYDv6RGM2EEFrQt9g4`, commit `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3` (`main`) alias'ına bağlı.
- **PR #92 güncel durum:** Production/main tabanlı auth onarım PR'ı #92 açık, merge edilmemiş, head `054b208dbe3fc498ebf5bb4335e48b07fc020868`. Vercel Preview deployment `dpl_gbr4NWRw11DMrApCfqn8NytmW5Ui` READY, URL `https://keltos-borsa-analytics-35mal6194-semihs-projects-2c0554f0.vercel.app`. Bu Production alias değildir.
- **Supabase URL ayarları:** Kullanıcı Site URL'yi `https://keltos-borsa-analytics.vercel.app` yaptı ve Redirect URLs listesine Production, PR #91 Preview, önceki #84 Preview adreslerini ekledi; ekran görüntüsü toplam 5 URL'yi ve eski Lovable URL'lerinin korunduğunu gösteriyor. Google provider etkin, Client ID ve Secret alanları dolu; Google Cloud Web Client Authorized redirect URI içinde `https://gmwlkkebwpenocatlmty.supabase.co/auth/v1/callback` mevcut. Bu ayarlar kullanıcı tarafından yapıldı; Google uçtan uca giriş henüz başarılı test edilmedi.
- **Kısıt / sonraki adım:** Browser GUI/DevTools testi yapılmadı; Vercel sandbox desktop açılmadı çünkü sandbox kullanımı takıma ücretli olabilir ve kullanıcı onayı yok. Kök nedeni bulmak için gerçek tarayıcı Console/Network hatası gerekli. PR #92 Preview linkinde de browser E2E testleri yapılmalı. Kod, main, production deployment, Vercel env, Supabase DB/schema veya Google Cloud ayarları bu inceleme sırasında değiştirilmedi.


## Kayıt 0030 — OAuth dönüşünde access_token fragment'i gözlendi; Production auth fix PR #92 Preview hazır

- **Tarih/saat:** 2026-12-15T23:05:00+03:00 (Europe/Istanbul).
- **Kullanıcı kanıtı:** İkinci ekran görüntüsünde Production alias `keltos-borsa-analytics.vercel.app` adresinde URL hash parçasında `access_token` parametresi ve JWT biçimli değer görünüyor; sayfa yine Vercel “This page didn't load” hata ekranında kalmış. Token değeri dokümana kopyalanmadı. Bu, OAuth/Auth dönüşünün token fragment'ini tarayıcı URL'sine eklediğini gösterir; fakat uygulamanın token'ı başarıyla sakladığını, session oluşturduğunu veya Google girişinin tamamlandığını kanıtlamaz.
- **Güvenlik:** Ekran görüntüsünde hassas oturum belirtecinin bir bölümü görünür. Kullanıcıya URL/token'ı paylaşmaması, bu oturumu hassas kabul etmesi ve Supabase Auth üzerinden mevcut oturumları geçersizleştirme/revoke etme adımını uygulaması gerektiği bildirildi. Token değerleri log veya changelog'a yazılmadı.
- **PR #92 doğrulaması:** #92 açık ve merge edilmemiş; base `main`, head `054b208dbe3fc498ebf5bb4335e48b07fc020868`. GitHub Actions Build Check run `49629075047` başarılı. Vercel Preview deployment `dpl_gbr4NWRw11DMrApCfqn8NytmW5Ui` READY; URL `https://keltos-borsa-analytics-35mal6194-semihs-projects-2c0554f0.vercel.app`. Preview `/login` HTTP 200 döndürüyor.
- **PR #91:** Ayrı Preview dalı `fix/google-oauth-supabase-vercel`, base `feat/unified-market-navigation`, head `ceaed9264478e8e63f71c5903d101fa91d320c03`; açık, merge edilmemiş. Preview `/login` HTTP 200 döndürüyor. #91 ve #92 için gerçek tarayıcı Google OAuth E2E round-trip testi henüz yapılmadı.
- **Teknik yorum:** URL fragment'i OAuth dönüşüyle uyumlu; hata sonrası token'ın uygulamada işlenmesi/hydration veya yönlendirme adımında sorun olabileceği araştırılmalı. Bu ekran tek başına kesin kök neden belirlemez. HTTP 200 ve build başarısı tarayıcı taraflı hatayı dışlamaz.
- **Değişiklik/etki:** Sadece GitHub PR/Preview okumaları yapıldı. Kod, main, Production alias/deployment, Supabase Auth ayarları/oturumları, Vercel env veya Google Cloud ayarları değiştirilmedi. Ücretli sandbox/desktop açılmadı.
- **Sonraki adım:** Kullanıcıya mevcut oturumları Supabase Auth üzerinden geçersizleştirme/revoke etme; ardından #92 Preview üzerinde test yapma. Production'a merge/deploy, kullanıcı onayı olmadan yapılmayacak.


## Kayıt 0031 — Lovable dağıtımında çıkış sorunu da doğrulandı

- **Tarih/saat:** 2026-12-15T23:15:00+03:00 (Europe/Istanbul).
- **Kullanıcı kanıtı:** Kullanıcı `https://keltos-signal-importer.lovable.app/signals` adresinde oturum açılmış sinyal terminali ve `Çıkış Yap` düğmesini gösteren ekran görüntüsü paylaştı; kullanıcı bu sürümde de çıkış yapamadığını belirtti. Bu, Vercel'den ayrı bir Lovable dağıtımında da auth lifecycle sorunu bulunduğunu gösterir.
- **Main kod incelemesi:** `src/routes/signals.tsx` içindeki mevcut `handleLogout` yalnızca `await supabase.auth.signOut(); navigate({to:"/login"});` yapıyor. Hata yakalama, kullanıcıya hata bildirimi veya `SIGNED_OUT` oturum olayı dinleyicisi yok. signOut hata fırlatırsa yönlendirme çalışmaz; Supabase hata nesnesi döndürüp kontrol edilmezse uygulama gerçekte çıkış yapmamışken login'e yönlendirme riski de vardır.
- **Google akışı:** Main `src/routes/login.tsx` hâlâ `lovable.auth.signInWithOAuth("google", {redirect_uri: window.location.origin + "/login"})` kullanıyor. Bu, Lovable sürümünün kendi auth başlatıcısını kullanmaya devam ettiğini doğrular; Vercel PR #91/#92'deki native Supabase OAuth düzeltmesi main'e henüz taşınmamıştır.
- **Ayrı dağıtım notu:** PR #91 Preview tabanlı `feat/unified-market-navigation`; PR #92 Production/main tabanlı `main`. Her ikisi açık ve merge edilmemiş. PR #92 logout handler'ı hata kontrolü, hata mesajı ve SIGNED_OUT dinleyicisi ekliyor. Bu değişiklikler Lovable dağıtımına kendiliğinden uygulanmış sayılmaz; Lovable yayın/bağlantı akışı ayrıca doğrulanmalıdır.
- **Sonuç:** Kullanıcının iki sürümde de giriş/çıkış sorunu olduğu bildirimiyle uyumlu kod kanıtı bulundu. Lovable dağıtımı için ayrı canlı test ve yayın doğrulaması gereklidir. Henüz hiçbir PR merge edilmedi; Lovable publish, Vercel Production, Supabase ayarları/oturumları, main veya kullanıcı hesabı değiştirilmedi.
- **Sonraki adım:** PR #92'nin logout lifecycle düzeltmesini ve Google/email flow düzeltmelerini gözden geçir; kullanıcı onayıyla ana sürüme taşıma/dağıtım planını netleştir. Ardından Lovable ve Vercel dağıtımlarında Google, email sign-in/register, recovery, session persistence ve logout için ayrı E2E test yap.


## Kayıt 0032 — Supabase istemcisi ayrımı düzeltildi; Lovable logout hatasının gerçek kod nedeni netleştirildi

- **Tarih/saat:** 2026-12-15T23:30:00+03:00 (Europe/Istanbul).
- **Önceki değerlendirme düzeltmesi:** Önceki oturum mesajında `signals.tsx` ve `login.tsx` farklı Supabase istemcileri kullanıyor olabilir denmişti. Lovable kaynak kodu incelendi: `src/lib/typed-supabase.ts` içindeki `export const supabase = generatedClient` ve `generatedClient` doğrudan `@/integrations/supabase/client` dosyasından import ediliyor. Dolayısıyla auth için iki ayrı Supabase client yok; aynı singleton/proxy kullanılıyor. Bu şüphe doğrulanmadı ve önceki varsayım geri alındı. `dataSupabase` yalnızca harici public-data client'ıdır, auth client değildir.
- **Gerçek logout kod bulgusu:** Lovable `src/routes/signals.tsx` içinde `handleLogout` hâlâ `await supabase.auth.signOut(); navigate({to:"/login"});` şeklinde. Hata kontrolü ve kullanıcıya hata bildirimi yok. Supabase `signOut()` hata döndürürse kod yine de login'e yönlendirebilir; işlem/depoda hata olursa hata yakalanmadığı için UI error boundary'ye düşebilir veya kullanıcı ekranında işlem başarısız görünebilir. Buton doğrudan `onClick={handleLogout}` ile bağlı.
- **PR #92 doğrulaması:** PR #92 aynı logout handler'ını güvenli şekilde değiştiriyor: hata varsa login'e yönlendirmiyor, hata mesajı gösteriyor; SIGNED_OUT olayını dinliyor. PR #92 GitHub Build Check run `49629075047` başarılı; tüm adımlar (Bun install, production build, financial analysis/import tests, Deno setup, historical kline tests, dataset downloader check) successful.
- **PR #92 güncel Preview:** Deployment `dpl_gbr4NWRw11DMrApCfqn8NytmW5Ui` READY; deployment URL `https://keltos-borsa-analytics-35mal6194-semihs-projects-2c0554f0.vercel.app`; güncel Vercel alias `https://keltos-borsa-analytics-git-fix-01ace5-semihs-projects-2c0554f0.vercel.app`. `/login` HTML endpoint HTTP 200; bu browser E2E veya hydration testi değildir. PR #92 açık, main'e merge edilmemiş.
- **Lovable proje durumu:** Lovable proje `984c0451-4eb3-4420-8cfb-fba99bbb94e9` (Keltos Signal Importer), published; latest commit `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3` (main) ile GitHub main eşleşiyor. Lovable API proje durumu `needs_attention`, `out_of_credits`; agentFinished true. Bu nedenle bu oturumda Lovable'a kod değişikliği gönderilmedi ve deploy yapılmadı. Kaynak dosyalar read-only incelendi.
- **Kök neden sınırı:** Logout handler'ın hata kontrolü olmaması kesin kod kusurudur; kullanıcının tıklamasında neden çıkış gerçekleşmediğini (Supabase hata mı döndürdü, storage remove mu başarısız, network mü kesildi) browser console/network veya auth log olmadan ayırt edemiyoruz. İki farklı Supabase auth client bulunduğu iddiası doğru değildir.
- **Güvenlik/etki:** Kod, main, Production, Supabase oturumları/config/DB, Vercel env, Lovable yayın veya Google Cloud ayarları değiştirilmedi. PR #92 yalnızca Preview'da hazır; merge/deploy yok.
- **Sonraki adım:** PR #92 Preview'da email login/logout E2E; Google OAuth callback ve logout; password recovery; session refresh testlerini gerçek tarayıcıda yap. Lovable sürümü için kullanıcı onayı ve yeterli Lovable kredisi olmadan edit/deploy yapılmasın; mevcut out_of_credits durumu nedeniyle kodu henüz taşımadık.


## Kayıt 0033 — Auth Preview anahtarları incelendi; branch override yazımı yetki engeline takıldı

- **Tarih/saat:** 2026-12-15 (Europe/Istanbul; işlem oturumu).
- **Kullanıcı onayı:** Kullanıcı yalnızca iki Supabase publishable-key değişkenindeki baştaki/sondaki literal çift tırnakların kaldırılmasına, Preview kapsamıyla ve Production'a dokunmadan açıkça onay verdi.
- **Önemli kapsam düzeltmesi:** Kullanıcının test ettiği Preview URL fix/auth-lifecycle-production dalına ait. Vercel'de önceden var olan tırnaksız iki branch override ise feat/unified-market-navigation dalına bağlı; bunlar kullanıcının test ettiği fix/auth-lifecycle-production dağıtımına uygulanmıyor. Bu nedenle önceki tırnaksız değer kontrolü yanlış Preview dalına aitti.
- **İlgili proje genelindeki değerler:** Salt okunur Vercel incelemesinde VITE_SUPABASE_PUBLISHABLE_KEY ve VITE_KELTOS_DATA_SUPABASE_KEY proje genelindeki değerlerinin başında/sonunda literal çift tırnak bulunduğu doğrulandı. İlgili fix/auth-lifecycle-production Preview dalı için bu iki değişkeni tırnaksız değerlerle ayrı branch-scoped override olarak oluşturmak istendi.
- **Yazma sonucu:** Vercel POST /v10/projects/{idOrName}/env isteği 403 forbidden / Not authorized döndürdü. Vercel'in önerdiği CLI fallback için mevcut ve önceden yetkilendirilmiş bir CLI oturumu bulunmadığından ücretli sandbox/desktop açılmadı. Yetki hatası sonrası aynı API isteği tekrar edilmedi.
- **Değişiklik/etki:** Hiçbir environment variable oluşturulmadı veya değiştirilmedi. Proje genelindeki değerler, mevcut feat/unified-market-navigation branch override'ları, Production, kod, Supabase ayarları/DB ve kullanıcı oturumları değiştirilmedi. Yeni deployment tetiklenmedi.
- **Sonuç:** Kullanıcının fix/auth-lifecycle-production Preview'ında 401 hatalarının bu anahtar tırnaklarından kaynaklandığı güçlü bir olasılıktır; ancak onaylı düzeltme Vercel yetkisi nedeniyle uygulanamadı ve 401 kök nedeni henüz canlı testle doğrulanmadı.
- **Sonraki adım:** Vercel proje environment-variable yazma yetkisi sağlandığında yalnızca fix/auth-lifecycle-production Preview kapsamına iki branch-scoped override ekle; sonra yeni Preview build ve Google/e-posta giriş, session persistence ve logout E2E testlerini gerçekleştir. Production'a dokunma.

## Kayıt 0034 — KELTOŞ Production environment key tırnakları kaldırıldı ve Production redeploy tamamlandı

- **Tarih/saat:** 2026-12-15 (Europe/Istanbul).
- **Kullanıcı onayı:** Kullanıcı Production ortamındaki iki publishable-key değişkeninin yalnızca dış tırnaklarının kaldırılmasını ve yeni Production deployment başlatılmasını açıkça onayladı.
- **Environment değişikliği:** Vercel projesi keltos-borsa-analytics (prj_7Dw1qo32gDfJ8yvTVmZgoidSCWtk) üzerinde VITE_SUPABASE_PUBLISHABLE_KEY ve VITE_KELTOS_DATA_SUPABASE_KEY değerleri önceden salt okunur kontrolle dış çift tırnaklı bulundu. Her değerin yalnızca ilk ve son çift tırnak karakteri kaldırıldı. İçerik, anahtar isimleri ve mevcut hedefler (production, preview, development) korundu. Secret değerler loga veya changelog'a yazılmadı.
- **Deployment:** Mevcut Production deployment dpl_4EKcjhqrFwAYDv6RGM2EEFrQt9g4 (main, commit d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3) redeploy edildi. Yeni deployment dpl_5xupd8VLfT4ivDGBKB36kP6Wh16T, URL https://keltos-borsa-analytics-r51k9jk1d-semihs-projects-2c0554f0.vercel.app, state READY, target production. Production alias https://keltos-borsa-analytics.vercel.app yeni deployment'a bağlandı. Build logunda "Build Completed in /vercel/output [20s]" ve Nitro build success görüldü.
- **Kapsam:** Kaynak kod/commit değiştirilmedi; yalnızca mevcut main commit'i yeniden build edildi. Supabase Dashboard/DB/auth config, Google Cloud, Lovable yayını ve NeArıyosan projesi değiştirilmedi.
- **Test sınırı:** Vercel build ve alias READY doğrulandı. Gerçek tarayıcıda Google login, email login, session persistence ve logout henüz test edilmedi; girişin kesin düzeldiği iddia edilmez.
- **Sonraki adım:** Kullanıcı Production URL'de yeni oturum açarak Google ve e-posta girişini, sayfa yenileme sonrası oturumu ve logout'u test etsin. Yeni hata olursa console/network kayıtlarıyla izole et.


## Kayıt 0035 — Production /borsa SSR hatasının kök nedeni doğrulandı

- **Tarih/saat:** 2026-12-16T01:55:00+03:00 (Europe/Istanbul; oturum zamanı).
- **İşlem türü:** Production runtime log incelemesi ve GitHub kod karşılaştırması.
- **Kullanıcı kanıtı:** Production alias `https://keltos-borsa-analytics.vercel.app/borsa` adresinde Vercel genel hata ekranı görüldü.
- **Deployment:** Production alias sorgusu READY deployment `dpl_5xupd8VLfT4ivDGBKB36kP6Wh16T` döndürdü; main commit `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`.
- **Kesin runtime kanıtı:** Production runtime logunda `GET /borsa` isteği için `Error in renderToReadableStream: ReferenceError: requireSupabaseAuth is not defined` kaydı bulundu. Hata SSR sırasında `/var/task/_ssr/borsa-Cv2FylXW.mjs:35:16` noktasında oluşuyor. Bu, kullanıcının ekranındaki Vercel genel hata sayfasının doğrudan nedenidir.
- **Kaynak kod karşılaştırması:** Main `src/lib/api/bist.functions.ts` dosyasında `requireSupabaseAuth` importu yok; aynı dosya middleware'i `.middleware([requireSupabaseAuth])` ile çağırıyor. Branch `fix/bist-auth-middleware-import` dosyasında `import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";` satırı mevcut.
- **PR:** #83 — https://github.com/semihtoktas2018-byte/signal-magic-grab/pull/83. GitHub araması PR'ı açık olarak döndürdü. PR açıklaması da bu eksik importu tek satırla eklediğini belirtiyor. Merge veya Production deploy yapılmadı.
- **Ayrım:** Bu hata Google OAuth akışından bağımsızdır. Google OAuth için açık PR #91/#92 incelemesi ayrı konudur. Kullanıcının e-posta ile giriş yapabilmesi bu SSR import hatasını ortadan kaldırmaz.
- **Test/kanıt:** Vercel runtime error logu, Production deployment metadata'sı, GitHub main ve fix branch dosyalarının karşılaştırması. Bu oturumda PR #83 CI sonucu yeniden kontrol edilmedi; browser testi yapılmadı.
- **Risk/etki:** Salt okunur teşhis. Kod, PR durumu, main, Production deployment/alias, Vercel env, Supabase ve Google Cloud ayarları değiştirilmedi.
- **Durum:** `/borsa` SSR hatasının kök nedeni kesin olarak bulundu; düzeltme PR #83'te mevcut ancak henüz main'e alınmadı.
- **Sonraki adım:** Kullanıcının açık onayı olmadan PR #83 merge edilmez veya Production deploy başlatılmaz. Onay sonrası PR/CI son kez kontrol edilip yalnızca bu minimal import düzeltmesi Production'a taşınır; ardından `/borsa` gerçek tarayıcıda doğrulanır.


## Kayıt 0025 — Lovable / Vercel kimlik doğrulama mimarisi karşılaştırmalı denetimi

- **Tarih/saat:** 2026-12-16T10:06:00+03:00
- **İşlem türü:** salt okunur kod, branch, deployment ve environment denetimi; dokümantasyon kaydı.
- **Repo / kaynak:** `semihtoktas2018-byte/signal-magic-grab`; Lovable project `984c0451-4eb3-4420-8cfb-fba99bbb94e9`; Vercel project `keltos-borsa-analytics`; Supabase project ref `gmwlkkebwpenocatlmty`.
- **Kaynak eşleşmesi:** Lovable projesinin son commit'i `d71590f88a21ad3fb4bfb53ebed7aaa9e5a594e3`; Vercel Production deployment da aynı `main` commit'inden oluşturulmuş. Bu nedenle iki arayüz, bu denetimde ayrı kod tabanları değil; aynı main kaynak kodunun Lovable ve Vercel çalışma/yayın ortamlarıdır.
- **Lovable kimlik doğrulama bulgusu:** `src/routes/login.tsx` e-posta/şifre, kayıt ve şifre sıfırlamayı Supabase Auth ile yürütürken Google girişini `lovable.auth.signInWithOAuth` üzerinden başlatıyor. `src/integrations/lovable/index.ts`, `@lovable.dev/cloud-auth-js` kullanıp dönen tokenları Supabase `setSession` ile kaydediyor. Bu platforma bağlı OAuth akışı bağımsız Vercel yayını için uygun tek kimlik doğrulama yolu değil; Google butonunun Vercel'de Google ekranına gidip uygulamaya sağlıklı dönmemesiyle tutarlı bir mimari hata.
- **Oturum/çıkış bulgusu:** `src/integrations/supabase/client.ts` Lovable'a özel `brokeredPreviewStorage()` kullanıyor; `previewAuthStorage.ts` Lovable preview iframe'inde oturumu editör ile postMessage üzerinden paylaşmayı, diğer durumlarda localStorage kullanmayı amaçlıyor. `src/routes/signals.tsx` main sürümündeki çıkış işlemi `signOut()` sonucundaki `error` alanını kontrol etmeden `/login` rotasına gidiyor. `/login` mevcut oturumu bulursa tekrar `/signals` rotasına yönlendiriyor. Böylece signOut başarısız olduğunda kullanıcının çıkış yapamayıp tekrar panele dönmesi mümkün. Main sürümde signals ekranında `SIGNED_OUT` dinleyicisi de yok.
- **Şifre kurtarma bulgusu:** Main `login.tsx` reset e-postasını yalnızca `/login` adresine gönderiyor; recovery modunu ayırmıyor ve `auth.updateUser({password})` ile yeni şifre belirleme ekranı sağlamıyor. Bu nedenle reset bağlantısı akışı tamamlanmış değil.
- **Vercel env bulgusu:** Production/Preview/Development ortak `VITE_SUPABASE_URL` ve `VITE_KELTOS_DATA_SUPABASE_URL` değerleri aynı Supabase project URL'sine işaret ediyor. Ortak `VITE_SUPABASE_PUBLISHABLE_KEY` ve `VITE_KELTOS_DATA_SUPABASE_KEY` değerleri denetim anında Supabase projesinin aktif legacy anon key'iyle birebir eşleşti; değerler günlüğe yazılmadı. Bu iki ortak key 2026-12-15 20:50:54Z ve 20:50:56Z'de güncellenmiş.
- **Stale Preview bulgusu:** Kullanıcının paylaştığı `git-fix-01ace5` alias'ı Vercel'de `fix/auth-lifecycle-production` branch'inin `054b208dbe3fc498ebf5bb4335e48b07fc020868` commit'ine ait Preview deployment'a çözülüyor; deployment 2026-12-15 19:35:27Z'de oluşturulmuş. Bu, ortak API key güncellemesinden yaklaşık 75 dakika önce. Bu nedenle söz konusu Preview deployment'ın önceki/bozuk API key değerini build-time bundle'a almış olması kuvvetle muhtemel; ekrandaki `Invalid API key` ile tutarlı. Bu Preview deployment için yeniden build/deploy henüz doğrulanmadı.
- **Production bulgusu:** `keltos-borsa-analytics.vercel.app` Production deployment'ı `main` / `d71590f...` commit'inden, 2026-12-15 20:52:48Z'de, ortak key güncellemelerinden sonra oluşturulmuş ve READY. Ancak bu commit hâlâ Lovable-hosted Google OAuth kodunu ve main çıkış/recovery kusurlarını içeriyor. Dolayısıyla Production Google giriş ve çıkış sorunu, Preview'daki eski key probleminden ayrı bir konudur.
- **Düzeltme PR'ları:** #91 (`fix/google-oauth-supabase-vercel`, base `feat/unified-market-navigation`) ve #92 (`fix/auth-lifecycle-production`, base `main`) aynı kapsamda Google OAuth'u Supabase native OAuth'a taşıma, recovery callback ve parola güncelleme, signOut hata kontrolü ve oturum dinleyicisi ekleme değişikliklerini içeriyor. İkisi de açık ve merge edilmemiş. #92 Build Check başarılı; #91 için bu sorguda workflow run dönmedi. Hiçbir gerçek tarayıcı E2E testi doğrulanmadı.
- **Test/kanıt:** Lovable kaynak kodu ve edit geçmişi, GitHub main/PR diff'leri, Vercel deployment metadata ve env metadata, Supabase aktif publishable/anon key listesi salt okunur incelendi. Gerçek Google OAuth, e-posta kayıt/doğrulama, parola sıfırlama, oturum yenileme ve çıkış tarayıcı testi çalıştırılmadı.
- **Risk/etki:** Bu denetimde main, PR branch'leri, Vercel env/deployment, Supabase Auth ayarları/veritabanı/secrets ve Lovable projesi değiştirilmedi. API key/secret değerleri kayda alınmadı.
- **Sonuç:** Birden fazla bağımsız hata var: (1) Lovable'a bağlı Google OAuth akışı Vercel'de kullanılmış; (2) main'de signOut hatası kontrol edilmediği için oturum açık kalınca login ekranı tekrar panele yönlendiriyor; (3) recovery UI/şifre güncelleme akışı eksik; (4) kullanıcıya gösterilen PR #92 Preview deployment'ı env key güncellemesinden önce build edildiğinden stale key taşıyor olabilir. Production'ın key yapılandırması güncelleme sonrası yeniden build edilmiştir, fakat OAuth kodu hâlâ eski main'dedir.
- **Sonraki adım:** Önce PR #91 ve #92 kapsamlarını ayrı base branch'lerinde gözden geçir; Vercel Preview için key güncellemesi sonrası yeniden build gerektiğini doğrula; sonra test hesaplarıyla Google OAuth, e-posta kayıt/doğrulama, login, reset/update, refresh ve logout E2E senaryolarını her ortamda ayrı çalıştır. Kullanıcı onayı olmadan merge, production değişikliği veya Supabase ayar değişikliği yapma.
