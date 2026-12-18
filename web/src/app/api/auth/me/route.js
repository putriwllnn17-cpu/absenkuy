import { NextResponse } from "next/server";
import { getAuthUser, validateInternAccess } from "@/lib/auth";

export async function GET(request) {
  const { user, error } = await getAuthUser(request);
  if (error) return error;

  if (user.role === "intern") {
    const accessErr = validateInternAccess(user);
    if (accessErr) {
      return NextResponse.json({ detail: accessErr }, { status: 403 });
    }
  }

  return NextResponse.json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    account_status: user.account_status,
    full_name: user.full_name || "Admin PLN UP3",
    photo_url: user.photo_url || null,
  });
}
