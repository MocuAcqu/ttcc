// 伺服器端專用：管理員密碼驗證 (環境變數 ADMIN_PASSWORD)
import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

/** 比對管理員密碼。未設定 ADMIN_PASSWORD 時一律拒絕。 */
export function checkAdminPassword(input: unknown): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof input !== 'string') return false;
  const a = createHash('sha256').update(input).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** 檢查請求 header 的 x-admin-password；通過回傳 null，否則回傳錯誤回應。 */
export function requireAdmin(request: Request): NextResponse | null {
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ success: false, message: '伺服器尚未設定 ADMIN_PASSWORD' }, { status: 500 });
  }
  if (!checkAdminPassword(request.headers.get('x-admin-password'))) {
    return NextResponse.json({ success: false, message: '管理員密碼錯誤' }, { status: 401 });
  }
  return null;
}

/** 電話隱碼：0912345678 → 0912***678 */
export function maskPhone(phone: string): string {
  return phone.length >= 10 ? `${phone.substring(0, 4)}***${phone.substring(7)}` : phone;
}
