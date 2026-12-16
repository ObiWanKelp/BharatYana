import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/getCurrentUser";
import "@/models/User";
import { getAccountDashboard } from "@/lib/account";
import { cookies } from "next/headers";
import User from "@/models/User";
import { SESSION_COOKIE, comparePassword } from "@/lib/auth";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { canDeleteAccount, deleteAccount } from "@/lib/accountDeletion";

const CONFIRM_PHRASE = "delete my account";

export async function GET() {
  await connectDB();

  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const dashboard = await getAccountDashboard(user);

  return Response.json({
    user,
    ...dashboard,
  });
}

// DELETE /api/account { confirm: "delete my account", password? }
// Deletes the signed-in account for good. Email/password accounts must also
// give their password; Google accounts confirm with the phrase alone.
export async function DELETE(req) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ message: "Log in first." }, { status: 401 });
  const limited = await rateLimit(req, "login", LIMITS.login(me.email));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const confirm = typeof body.confirm === "string" ? body.confirm.trim().toLowerCase() : "";
  if (confirm !== CONFIRM_PHRASE) {
    return Response.json({ message: `Type "${CONFIRM_PHRASE}" to confirm.` }, { status: 400 });
  }

  await connectDB();
  const user = await User.findById(me.id).select("+password");
  if (!user) return Response.json({ message: "Account not found." }, { status: 404 });
  if (user.password) {
    const password = typeof body.password === "string" ? body.password : "";
    if (!password || password.length > 128 || !(await comparePassword(password, user.password))) {
      return Response.json({ message: "That password isn't right." }, { status: 400 });
    }
  }

  const check = await canDeleteAccount(user._id);
  if (!check.ok) return Response.json({ message: check.message }, { status: check.status });

  await deleteAccount(user._id);
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ message: "Your account has been deleted." });
}
