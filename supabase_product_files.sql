-- ============================================================
-- TẠO BUCKET LƯU TRỮ FILE SẢN PHẨM TẢI VỀ TRỰC TIẾP (KHÔNG CẦN GOOGLE DRIVE)
-- Dự án: Portfolio & Blog - Trần Mai Trường Thịnh
-- HƯỚNG DẪN:
-- 1. Mở Supabase Dashboard (https://supabase.com/dashboard)
-- 2. Chọn dự án: pttmgvlznqwpnxfwlnxk
-- 3. Vào mục SQL Editor (biểu tượng >_ bên trái)
-- 4. Bấm "+ New query", dán toàn bộ mã này vào và bấm "Run"
-- ============================================================

-- 1. Tạo bucket public 'product-files' (tối đa 50MB/file, hỗ trợ mọi định dạng: zip, rar, 7z, pdf, exe, apk, docx, xlsx...)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-files',
  'product-files',
  true,
  52428800, -- 50MB (giới hạn miễn phí của Supabase Storage)
  NULL      -- Cho phép mọi loại tệp sản phẩm
)
ON CONFLICT (id) DO UPDATE
SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = NULL;

-- 2. Xóa policy cũ nếu có để tránh trùng lặp
DROP POLICY IF EXISTS "Allow public read product-files" ON storage.objects;
DROP POLICY IF EXISTS "Allow upload product-files" ON storage.objects;
DROP POLICY IF EXISTS "Allow update product-files" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete product-files" ON storage.objects;

-- 3. Cho phép độc giả tải file trực tiếp không cần đăng nhập
CREATE POLICY "Allow public read product-files"
  ON storage.objects FOR SELECT
  TO anon, authenticated, service_role
  USING (bucket_id = 'product-files');

-- 4. Cho phép tải file sản phẩm lên từ trang Admin
CREATE POLICY "Allow upload product-files"
  ON storage.objects FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (bucket_id = 'product-files');

-- 5. Cho phép cập nhật file trong bucket product-files
CREATE POLICY "Allow update product-files"
  ON storage.objects FOR UPDATE
  TO anon, authenticated, service_role
  USING (bucket_id = 'product-files')
  WITH CHECK (bucket_id = 'product-files');

-- 6. Cho phép xóa file trong bucket product-files
CREATE POLICY "Allow delete product-files"
  ON storage.objects FOR DELETE
  TO anon, authenticated, service_role
  USING (bucket_id = 'product-files');

SELECT 'Đã tạo thành công bucket product-files (50MB/file, tải trực tiếp)!' AS result;
