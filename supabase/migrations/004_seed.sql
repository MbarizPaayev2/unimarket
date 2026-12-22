-- UniMarket Schema Migration 004
-- Seed universities (empty email_domains for admin to configure), categories, and 12 demo listings.

-- Universities (email_domains intentionally left empty)
INSERT INTO public.universities (name, short_name, city, email_domains, is_active) VALUES
  ('Azərbaycan Dövlət Neft və Sənaye Universiteti', 'ADNSU', 'Bakı', '{}', true),
  ('Azərbaycan Dövlət İqtisad Universiteti', 'UNEC', 'Bakı', '{}', true),
  ('Bakı Dövlət Universiteti', 'BDU', 'Bakı', '{}', true),
  ('Azərbaycan Texniki Universiteti', 'AzTU', 'Bakı', '{}', true),
  ('Azərbaycan Tibb Universiteti', 'ATU', 'Bakı', '{}', true),
  ('Azərbaycan-Fransız Universiteti', 'UFAZ', 'Bakı', '{}', true),
  ('Azərbaycan Memarlıq və İnşaat Universiteti', 'AzMİU', 'Bakı', '{}', true),
  ('Bakı Mühəndislik Universiteti', 'BMU', 'Xırdalan', '{}', true),
  ('Milli Aviasiya Akademiyası', 'MAA', 'Bakı', '{}', true),
  ('Azərbaycan Universiteti', 'AU', 'Bakı', '{}', true)
ON CONFLICT (short_name) DO NOTHING;

-- Categories
INSERT INTO public.categories (name_az, name_en, slug, icon) VALUES
  ('Kitablar', 'Books', 'books', 'book-open'),
  ('Texnika', 'Tech', 'tech', 'laptop'),
  ('Konspektlər', 'Notes', 'notes', 'file-text'),
  ('Digər', 'Other', 'other', 'package')
ON CONFLICT (slug) DO NOTHING;

-- 12 Demo Listings (is_demo = true, seller_id = NULL so no fake auth users are required)
DO $$
DECLARE
  v_adnsu uuid;
  v_unec uuid;
  v_bdu uuid;
  v_aztu uuid;
  v_atu uuid;
  v_ufaz uuid;
  v_azmiu uuid;
  v_bmu uuid;
  v_maa uuid;
  v_au uuid;
  v_books uuid;
  v_tech uuid;
  v_notes uuid;
  v_other uuid;
  v_id uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.listings WHERE is_demo = true) THEN
    RETURN;
  END IF;

  SELECT id INTO v_adnsu FROM public.universities WHERE short_name = 'ADNSU';
  SELECT id INTO v_unec  FROM public.universities WHERE short_name = 'UNEC';
  SELECT id INTO v_bdu   FROM public.universities WHERE short_name = 'BDU';
  SELECT id INTO v_aztu  FROM public.universities WHERE short_name = 'AzTU';
  SELECT id INTO v_atu   FROM public.universities WHERE short_name = 'ATU';
  SELECT id INTO v_ufaz  FROM public.universities WHERE short_name = 'UFAZ';
  SELECT id INTO v_azmiu FROM public.universities WHERE short_name = 'AzMİU';
  SELECT id INTO v_bmu   FROM public.universities WHERE short_name = 'BMU';
  SELECT id INTO v_maa   FROM public.universities WHERE short_name = 'MAA';
  SELECT id INTO v_au    FROM public.universities WHERE short_name = 'AU';

  SELECT id INTO v_books FROM public.categories WHERE slug = 'books';
  SELECT id INTO v_tech  FROM public.categories WHERE slug = 'tech';
  SELECT id INTO v_notes FROM public.categories WHERE slug = 'notes';
  SELECT id INTO v_other FROM public.categories WHERE slug = 'other';

  -- 1. Biology textbook (sale, 15 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_bdu, v_books, 'Ümumi biologiya dərsliyi', 'I kurs üçün ümumi biologiya dərsliyi. Səhifələr təmizdir, vacib yerlərdə azca qələm qeydi var. Kampusda görüşüb təhvil verə bilərik.', 'sale', 15.00, NULL, 'good', 'Biologiya I', 'active', true, now() - interval '1 hour')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/biology-book.svg', 0);

  -- 2. Calculus textbook (rent, 4 AZN / month)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_ufaz, v_books, 'Ali riyaziyyat (Calculus) dərsliyi', 'Bir semestr və ya aylıq icarəyə verilir. Bütün misal və həll bölmələri yerindədir. İmtahan sessiyası üçün ideal vəziyyətdədir.', 'rent', 4.00, 'month', 'like_new', 'Calculus I–II', 'active', true, now() - interval '3 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/calculus-book.svg', 0);

  -- 3. Scientific calculator (sale, 20 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_adnsu, v_tech, 'Elmi kalkulyator', 'Mühəndislik və riyaziyyat imtahanları üçün funksional elmi kalkulyator. Qapağı və batareyası saz vəziyyətdədir.', 'sale', 20.00, NULL, 'like_new', 'Ali riyaziyyat / Fizika', 'active', true, now() - interval '6 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/calculator.svg', 0);

  -- 4. Physics lecture notes (sale, 5 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_aztu, v_notes, 'Ümumi fizika mühazirə konspektləri', 'Mexanika, termodinamika və elektromaqnetizm mövzularını əhatə edən səliqəli əlyazma və çap olunmuş konspekt paketi.', 'sale', 5.00, NULL, 'good', 'Fizika I', 'active', true, now() - interval '10 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/physics-notes.svg', 0);

  -- 5. Organic chemistry textbook (rent, 12 AZN / term)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_ufaz, v_books, 'Üzvi kimya dərsliyi', 'Semestr boyu icarəyə verilir. Reaksiya mexanizmləri və laboratoriya nümunələri ilə zəngin dərslik.', 'rent', 12.00, 'term', 'good', 'Üzvi kimya', 'active', true, now() - interval '14 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/chemistry-book.svg', 0);

  -- 6. Microeconomics textbook (sale, 18 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_unec, v_books, 'Mikroiqtisadiyyat əsasları', 'UNEC tələbələri üçün birinci semestr dərsliyi. Cırılmış və ya yazılmış səhifə yoxdur.', 'sale', 18.00, NULL, 'like_new', 'Mikroiqtisadiyyat', 'active', true, now() - interval '1 day')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/economics-book.svg', 0);

  -- 7. Arduino starter kit (rent, 8 AZN / month)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_bmu, v_tech, 'Mikrokontroller tədris dəsti', 'Breadboard, rezistorlar, sensorlar və USB kabeli daxil olmaqla laboratoriya işləri üçün tam dəst.', 'rent', 8.00, 'month', 'good', 'Elektronika / IoT', 'active', true, now() - interval '1 day 6 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/arduino-kit.svg', 0);

  -- 8. Aluminum laptop stand (sale, 25 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_au, v_tech, 'Qatlanan noutbuk altlığı', 'Yüngül alüminium konstruksiya, çantada asan daşınır. 6 səviyyəli hündürlük tənzimlənməsi var.', 'sale', 25.00, NULL, 'new', NULL, 'active', true, now() - interval '2 days')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/laptop-stand.svg', 0);

  -- 9. Data structures & algorithms notes (sale, 6 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_adnsu, v_notes, 'Alqoritmlər və verilənlər strukturu konspekti', 'Ağaclar, qraflar, sıralama alqoritmləri və mürəkkəblik analizi üzrə qısa və aydın imtahan qeydləri.', 'sale', 6.00, NULL, 'like_new', 'Alqoritmlər', 'active', true, now() - interval '2 days 12 hours')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/coding-notes.svg', 0);

  -- 10. Economics exam prep notes (sale, 4 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_unec, v_notes, 'Makroiqtisadiyyat imtahan qeydləri', 'Bütün əsas qrafiklər, düsturlar və kollokvium suallarının xülasəsi. Çap olunmuş A4 vərəqlərdədir.', 'sale', 4.00, NULL, 'used', 'Makroiqtisadiyyat', 'active', true, now() - interval '3 days')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/econ-notes.svg', 0);

  -- 11. Architecture drafting set (rent, 10 AZN / month)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_azmiu, v_other, 'Memarlıq çertyoj dəsti', 'Xətkeşlər, günyələr, pərgar və çertyoj borusu daxil olmaqla layihə dərsləri üçün dəst.', 'rent', 10.00, 'month', 'good', 'Mühəndis qrafikası', 'active', true, now() - interval '4 days')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/drafting-kit.svg', 0);

  -- 12. Campus backpack (sale, 22 AZN)
  INSERT INTO public.listings (seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at)
  VALUES (NULL, v_maa, v_other, '15.6" noutbuk üçün tələbə bel çantası', 'Suya davamlı parça, yumşaq noutbuk bölməsi və yan cib. Az işlənib, zəncirbəndləri tam işləyir.', 'sale', 22.00, NULL, 'like_new', NULL, 'active', true, now() - interval '5 days')
  RETURNING id INTO v_id;
  INSERT INTO public.listing_images (listing_id, url, position) VALUES (v_id, '/demo/backpack.svg', 0);
END $$;
