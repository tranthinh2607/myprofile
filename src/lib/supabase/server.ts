import { createServerClient as createSSRServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/supabase";

function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !key && "NEXT_PUBLIC_SUPABASE_ANON_KEY (hoặc NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)",
    ]
      .filter(Boolean)
      .join(", ");
    throw new Error(
      `Thiếu biến môi trường Supabase: ${missing}. Vui lòng cấu hình trong .env.local (local) hoặc Vercel Project Settings > Environment Variables.`
    );
  }

  return { url, key };
}

/**
 * Public Client dùng cho các trang đọc bài viết công khai (không gọi cookies())
 * Cho phép Next.js kích hoạt Data Cache, ISR và Static Pre-rendering
 */
export function createPublicClient() {
  const { url, key } = getSupabasePublicConfig();

  return createSupabaseClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Server Client dùng trong Server Components & Server Actions
 * Hỗ trợ cả NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY lẫn NEXT_PUBLIC_SUPABASE_ANON_KEY
 */
export async function createServerClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabasePublicConfig();

  return createSSRServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Component - bỏ qua lỗi set cookie
        }
      },
    },
  });
}

/**
 * Admin Client dùng service_role key (hoặc publishable key dự phòng)
 * CHỈ dùng trong Server Actions đã xác thực Admin
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !key && "SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ]
      .filter(Boolean)
      .join(", ");
    throw new Error(
      `Thiếu biến môi trường Supabase: ${missing}. Vui lòng cấu hình trong Vercel Project Settings > Environment Variables rồi Redeploy.`
    );
  }

  return createSupabaseClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Kiểm tra xem server đã cấu hình mã bảo mật Admin chưa
 */
export function isAdminSecretConfigured(): boolean {
  return Boolean(process.env.ADMIN_SECRET_KEY || process.env.ADMIN_SECRET);
}

/**
 * Kiểm tra Admin token từ request header / sessionStorage
 */
export function verifyAdminToken(token: string): boolean {
  const adminKey = process.env.ADMIN_SECRET_KEY || process.env.ADMIN_SECRET;
  if (!adminKey) return false;
  return token === adminKey;
}

/**
 * Trả về thông báo lỗi cụ thể nếu token Admin không hợp lệ hoặc server thiếu biến môi trường
 */
export function getAdminAuthError(token: string): string | null {
  if (!isAdminSecretConfigured()) {
    return "Server chưa cấu hình biến môi trường ADMIN_SECRET_KEY. Vui lòng thêm ADMIN_SECRET_KEY vào Vercel Project Settings > Environment Variables rồi Redeploy.";
  }
  if (!verifyAdminToken(token)) {
    return "Phiên đăng nhập quản trị không hợp lệ hoặc mã bảo mật sai. Vui lòng đăng xuất và đăng nhập lại.";
  }
  return null;
}
