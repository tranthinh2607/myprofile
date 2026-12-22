"use server";

import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getAdminAuthError } from "@/lib/supabase/server";

import { generateSlug } from "@/lib/blog-utils";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4MB (an toàn dưới giới hạn 4.5MB của Vercel Serverless)

// Tạo admin client không generic để tránh lỗi TypeScript với Supabase query builders
function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !serviceKey) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !serviceKey && "SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ]
      .filter(Boolean)
      .join(", ");
    throw new Error(
      `Thiếu biến môi trường Supabase: ${missing}. Vui lòng thêm vào Vercel Project Settings > Environment Variables rồi Redeploy.`
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Chuyển đổi lỗi bất kỳ thành thông báo dễ hiểu cho client
function formatActionError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

// ============================================================
// CREATE POST
// ============================================================
export async function createPost(
  token: string,
  data: {
    title: string;
    slug?: string;
    excerpt?: string;
    content: string;
    cover_image?: string;
    status: "draft" | "published";
    tags: string[];
  }
) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();
    const slug = data.slug?.trim() || generateSlug(data.title);

    const { data: post, error } = await supabase
      .from("posts")
      .insert({
        title: data.title.trim(),
        slug,
        excerpt: data.excerpt?.trim() || null,
        content: data.content,
        cover_image: data.cover_image || null,
        status: data.status,
        tags: data.tags,
        published_at: data.status === "published" ? new Date().toISOString() : null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "42501" || error.message?.includes("row-level security")) {
        return {
          success: false,
          error:
            "Lỗi RLS (42501): Vui lòng chạy file fix_rls_policies.sql trong Supabase SQL Editor hoặc thêm SUPABASE_SERVICE_ROLE_KEY bí mật vào môi trường.",
        };
      }
      if (error.code === "23505") {
        return {
          success: false,
          error: `Slug "${slug}" đã tồn tại. Vui lòng đổi Slug khác.`,
        };
      }
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    revalidatePath("/blog");
    revalidatePath("/admin/posts");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { success: true, post: post as any };
  } catch (err) {
    console.error("createPost error:", err);
    return {
      success: false,
      error: formatActionError(err, "Không thể tạo bài viết. Vui lòng kiểm tra cấu hình Supabase trên server."),
    };
  }
}

// ============================================================
// UPDATE POST
// ============================================================
export async function updatePost(
  token: string,
  id: string,
  data: {
    title?: string;
    slug?: string;
    excerpt?: string;
    content?: string;
    cover_image?: string | null;
    status?: "draft" | "published";
    tags?: string[];
  }
) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();

    const { data: existing, error: fetchError } = await supabase
      .from("posts")
      .select("slug, status")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return { success: false, error: fetchError?.message || "Bài viết không tồn tại" };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const update: Record<string, any> = {};
    if (data.title !== undefined) update.title = data.title.trim();
    if (data.slug !== undefined) update.slug = data.slug.trim() || generateSlug(data.title || "");
    if (data.excerpt !== undefined) update.excerpt = data.excerpt?.trim() || null;
    if (data.content !== undefined) update.content = data.content;
    if (data.cover_image !== undefined) update.cover_image = data.cover_image;
    if (data.status !== undefined) {
      update.status = data.status;
      if (data.status === "published" && existing.status === "draft") {
        update.published_at = new Date().toISOString();
      }
    }
    if (data.tags !== undefined) update.tags = data.tags;

    const { data: post, error } = await supabase
      .from("posts")
      .update(update)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "42501" || error.message?.includes("row-level security")) {
        return {
          success: false,
          error:
            "Lỗi RLS (42501): Vui lòng chạy file fix_rls_policies.sql trong Supabase SQL Editor hoặc thêm SUPABASE_SERVICE_ROLE_KEY bí mật vào môi trường.",
        };
      }
      if (error.code === "23505") {
        return {
          success: false,
          error: `Slug "${update.slug}" đã tồn tại. Vui lòng đổi Slug khác.`,
        };
      }
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    revalidatePath("/blog");
    revalidatePath(`/blog/${existing.slug}`);
    if (post && (post as Record<string, string>).slug !== existing.slug) {
      revalidatePath(`/blog/${(post as Record<string, string>).slug}`);
    }
    revalidatePath("/admin/posts");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { success: true, post: post as any };
  } catch (err) {
    console.error("updatePost error:", err);
    return {
      success: false,
      error: formatActionError(err, "Không thể cập nhật bài viết. Vui lòng kiểm tra cấu hình Supabase trên server."),
    };
  }
}

// ============================================================
// DELETE POST
// ============================================================
export async function deletePost(token: string, id: string) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();

    const { data: existing } = await supabase
      .from("posts")
      .select("slug")
      .eq("id", id)
      .single();

    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) return { success: false, error: error.message };

    revalidatePath("/");
    revalidatePath("/blog");
    if (existing && (existing as Record<string, string>).slug) {
      revalidatePath(`/blog/${(existing as Record<string, string>).slug}`);
    }
    revalidatePath("/admin/posts");
    return { success: true };
  } catch (err) {
    console.error("deletePost error:", err);
    return { success: false, error: formatActionError(err, "Không thể xóa bài viết.") };
  }
}

// ============================================================
// GET ALL POSTS (Admin)
// ============================================================
export async function getAllPostsAdmin(token: string) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError, posts: [] };
    }

    const supabase = getAdminClient();

    const { data: posts, error } = await supabase
      .from("posts")
      .select("id, title, slug, status, tags, view_count, created_at, published_at, excerpt, cover_image")
      .order("created_at", { ascending: false });

    if (error) return { success: false, error: error.message, posts: [] };

    const postsWithComments = await Promise.all(
      (posts || []).map(async (post) => {
        const p = post as Record<string, unknown>;
        const { count } = await supabase
          .from("comments")
          .select("id", { count: "exact", head: true })
          .eq("post_id", p.id as string)
          .eq("status", "approved");
        return { ...p, comment_count: count || 0 };
      })
    );

    return { success: true, posts: postsWithComments };
  } catch (err) {
    console.error("getAllPostsAdmin error:", err);
    return {
      success: false,
      error: formatActionError(err, "Không thể kết nối Supabase để tải danh sách bài viết."),
      posts: [],
    };
  }
}

// ============================================================
// UPLOAD ẢNH LÊN SUPABASE STORAGE
// ============================================================
export async function uploadCoverImage(token: string, formData: FormData) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();

    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) {
      return { success: false, error: "Không có file được chọn" };
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        success: false,
        error: "File quá lớn (tối đa 4MB để đảm bảo tương thích giới hạn upload trên Vercel)",
      };
    }

    const ext = file.name?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const fileName = `covers/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const contentType = file.type || (ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg");

    let { data, error } = await supabase.storage
      .from("blog-media")
      .upload(fileName, file, { contentType, upsert: false });

    if (error && (error.message.includes("Bucket not found") || error.message.includes("bucket"))) {
      try {
        await supabase.storage.createBucket("blog-media", { public: true });
        const retry = await supabase.storage
          .from("blog-media")
          .upload(fileName, file, { contentType, upsert: false });
        data = retry.data;
        error = retry.error;
      } catch {
        // bỏ qua và trả về lỗi rõ ràng bên dưới
      }
    }

    if (error || !data) {
      if (error?.message?.includes("row-level security")) {
        return {
          success: false,
          error:
            "Lỗi RLS Storage: Vui lòng chạy file fix_rls_policies.sql trong Supabase SQL Editor để mở quyền tải ảnh lên bucket blog-media",
        };
      }
      return { success: false, error: error?.message || "Lỗi upload ảnh lên Supabase Storage" };
    }

    const { data: urlData } = supabase.storage
      .from("blog-media")
      .getPublicUrl(data.path);

    return { success: true, url: urlData.publicUrl };
  } catch (err) {
    console.error("uploadCoverImage error:", err);
    return {
      success: false,
      error: formatActionError(err, "Lỗi upload ảnh. Vui lòng kiểm tra cấu hình Supabase trên server."),
    };
  }
}

// ============================================================
// UPLOAD ẢNH NỘI DUNG BÀI VIẾT LÊN SUPABASE STORAGE
// ============================================================
export async function uploadPostImage(token: string, formData: FormData) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();

    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) {
      return { success: false, error: "Không có file được chọn" };
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        success: false,
        error: "File quá lớn (tối đa 4MB để đảm bảo tương thích giới hạn upload trên Vercel)",
      };
    }

    const ext = file.name ? file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png" : "png";
    const fileName = `posts/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const contentType = file.type || "image/png";

    let { data, error } = await supabase.storage
      .from("blog-media")
      .upload(fileName, file, { contentType, upsert: false });

    if (error && (error.message.includes("Bucket not found") || error.message.includes("bucket"))) {
      try {
        await supabase.storage.createBucket("blog-media", { public: true });
        const retry = await supabase.storage
          .from("blog-media")
          .upload(fileName, file, { contentType, upsert: false });
        data = retry.data;
        error = retry.error;
      } catch {
        // bỏ qua
      }
    }

    if (error || !data) {
      if (error?.message?.includes("row-level security")) {
        return {
          success: false,
          error:
            "Lỗi RLS Storage: Vui lòng chạy file fix_rls_policies.sql trong Supabase SQL Editor để mở quyền tải ảnh lên bucket blog-media",
        };
      }
      return { success: false, error: error?.message || "Lỗi upload ảnh" };
    }

    const { data: urlData } = supabase.storage
      .from("blog-media")
      .getPublicUrl(data.path);

    return { success: true, url: urlData.publicUrl };
  } catch (err) {
    console.error("uploadPostImage error:", err);
    return {
      success: false,
      error: formatActionError(err, "Lỗi upload ảnh. Vui lòng kiểm tra cấu hình Supabase trên server."),
    };
  }
}

// ============================================================
// ADMIN COMMENT
// ============================================================
export async function addAdminComment(
  token: string,
  data: { post_id: string; content: string; parent_id?: string }
) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();

    const { data: comment, error } = await supabase
      .from("comments")
      .insert({
        post_id: data.post_id,
        parent_id: data.parent_id || null,
        author_name: "Trường Thịnh (Tác giả)",
        author_email: "admin@tranmaitruongthinh.dev",
        content: data.content.trim(),
        is_admin: true,
        status: "approved",
      })
      .select()
      .single();

    if (error) return { success: false, error: error.message };
    return { success: true, comment };
  } catch (err) {
    console.error("addAdminComment error:", err);
    return { success: false, error: formatActionError(err, "Không thể thêm bình luận.") };
  }
}

// ============================================================
// TOGGLE COMMENT STATUS
// ============================================================
export async function toggleCommentStatus(
  token: string,
  commentId: string,
  status: "approved" | "hidden"
) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();
    const { error } = await supabase
      .from("comments")
      .update({ status })
      .eq("id", commentId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    console.error("toggleCommentStatus error:", err);
    return { success: false, error: formatActionError(err, "Không thể cập nhật trạng thái bình luận.") };
  }
}

// ============================================================
// DELETE COMMENT
// ============================================================
export async function deleteComment(token: string, commentId: string) {
  try {
    const authError = getAdminAuthError(token);
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = getAdminClient();
    const { error } = await supabase.from("comments").delete().eq("id", commentId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    console.error("deleteComment error:", err);
    return { success: false, error: formatActionError(err, "Không thể xóa bình luận.") };
  }
}
