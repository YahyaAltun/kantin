-- =====================================================================
--  Örnek menü (isteğe bağlı). schema.sql'den SONRA çalıştır.
--  Kantin daha sonra panelden düzenleyebilir; fiyatlar örnektir.
--  Tekrar çalıştırırsan var olan ürünlere dokunmaz.
-- =====================================================================

insert into public.categories (id, name, emoji, sort) values
  ('c-sicak', 'Sıcak İçecekler', '☕', 1),
  ('c-soguk', 'Soğuk İçecekler', '🥤', 2),
  ('c-tost', 'Tost & Sandviç', '🥪', 3),
  ('c-unlu', 'Unlu Mamuller', '🥐', 4),
  ('c-atis', 'Atıştırmalık', '🍫', 5)
on conflict (id) do nothing;

insert into public.products (id, category_id, name, description, price, emoji, available, options, sort) values
  ('p-cay', 'c-sicak', 'Çay', 'İnce belli bardakta taze demlenmiş çay', 15, '🍵', true, '[]', 1),
  ('p-turk-kahvesi', 'c-sicak', 'Türk Kahvesi', 'Yanında lokum ile', 55, '☕', true,
    '[{"id":"tk-seker","name":"Şeker","required":true,"multiple":false,"choices":[
      {"id":"tk-sade","name":"Sade","priceDelta":0},{"id":"tk-az","name":"Az şekerli","priceDelta":0},
      {"id":"tk-orta","name":"Orta","priceDelta":0},{"id":"tk-sekerli","name":"Şekerli","priceDelta":0}]}]', 2),
  ('p-filtre', 'c-sicak', 'Filtre Kahve', '300 ml', 65, '☕', true,
    '[{"id":"fk-sut","name":"Süt","required":true,"multiple":false,"choices":[
      {"id":"fk-sutsuz","name":"Sütsüz","priceDelta":0},{"id":"fk-sutlu","name":"Sütlü","priceDelta":5}]}]', 3),
  ('p-sicak-cikolata', 'c-sicak', 'Sıcak Çikolata', '', 60, '🍫', true, '[]', 4),
  ('p-bitki', 'c-sicak', 'Bitki Çayı', 'Ihlamur, adaçayı veya yeşil çay', 25, '🌿', true, '[]', 5),
  ('p-ayran', 'c-soguk', 'Ayran', '300 ml', 25, '🥛', true, '[]', 6),
  ('p-su', 'c-soguk', 'Su', '0,5 L', 10, '💧', true, '[]', 7),
  ('p-meyve-suyu', 'c-soguk', 'Meyve Suyu', 'Vişne, şeftali veya karışık', 35, '🧃', true, '[]', 8),
  ('p-kola', 'c-soguk', 'Kola', '330 ml kutu', 45, '🥤', true, '[]', 9),
  ('p-ice-tea', 'c-soguk', 'Soğuk Çay', 'Şeftali veya limon aromalı', 45, '🍹', true, '[]', 10),
  ('p-kasarli-tost', 'c-tost', 'Kaşarlı Tost', 'Bol kaşarlı, kızarmış tost ekmeğinde', 80, '🧀', true,
    '[{"id":"kt-ekstra","name":"Ekstra","required":false,"multiple":true,"choices":[
      {"id":"kt-domates","name":"Domates","priceDelta":5},{"id":"kt-biber","name":"Biber","priceDelta":5},
      {"id":"kt-kasar","name":"Ekstra kaşar","priceDelta":15}]}]', 11),
  ('p-karisik-tost', 'c-tost', 'Karışık Tost', 'Kaşar ve sucuk', 100, '🥪', true,
    '[{"id":"kr-ekstra","name":"Ekstra","required":false,"multiple":true,"choices":[
      {"id":"kr-domates","name":"Domates","priceDelta":5},{"id":"kr-biber","name":"Biber","priceDelta":5},
      {"id":"kr-kasar","name":"Ekstra kaşar","priceDelta":15}]}]', 12),
  ('p-sucuklu-tost', 'c-tost', 'Sucuklu Tost', 'Bol sucuklu', 110, '🥪', true,
    '[{"id":"st-ekstra","name":"Ekstra","required":false,"multiple":true,"choices":[
      {"id":"st-domates","name":"Domates","priceDelta":5},{"id":"st-biber","name":"Biber","priceDelta":5},
      {"id":"st-kasar","name":"Ekstra kaşar","priceDelta":15}]}]', 13),
  ('p-ayvalik', 'c-tost', 'Ayvalık Tostu', 'Sucuk, kaşar, salam, turşu ve sos', 140, '🥖', true, '[]', 14),
  ('p-tavuklu', 'c-tost', 'Tavuklu Sandviç', 'Izgara tavuk, marul, domates', 120, '🥖', true, '[]', 15),
  ('p-simit', 'c-unlu', 'Simit', 'Günlük taze', 20, '🥯', true, '[]', 16),
  ('p-pogaca-peynir', 'c-unlu', 'Peynirli Poğaça', '', 25, '🥐', true, '[]', 17),
  ('p-pogaca-zeytin', 'c-unlu', 'Zeytinli Poğaça', '', 25, '🥐', true, '[]', 18),
  ('p-acma', 'c-unlu', 'Açma', '', 22, '🥐', true, '[]', 19),
  ('p-borek', 'c-unlu', 'Su Böreği', 'Porsiyon', 70, '🥧', true, '[]', 20),
  ('p-cikolata', 'c-atis', 'Çikolata', '', 35, '🍫', true, '[]', 21),
  ('p-kek', 'c-atis', 'Kek', 'Kakaolu veya limonlu', 30, '🧁', true, '[]', 22),
  ('p-cips', 'c-atis', 'Cips', '', 40, '🥔', true, '[]', 23),
  ('p-kuruyemis', 'c-atis', 'Kuruyemiş', 'Karışık paket', 50, '🥜', true, '[]', 24)
on conflict (id) do nothing;
