import { Link, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "@/auth/AuthContext";
import { titleCase } from "@/lib/format";

const roleLabel: Record<string, string> = {
  PRUDENT: "Prudent",
  INVESTOR: "Investor",
  INVESTEE: "Investee",
};

export function Layout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/sign-in");
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-lg font-bold">Prudent Monitoring</span>
            {user && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {roleLabel[user.role] ?? titleCase(user.role)}
              </span>
            )}
          </Link>
          {user && (
            <div className="flex items-center gap-4 text-sm">
              {user.role === "INVESTOR" && (
                <Link to="/dashboard" className="font-medium text-slate-600 hover:text-slate-900">
                  Dashboard
                </Link>
              )}
              <Link to="/transactions" className="font-medium text-slate-600 hover:text-slate-900">
                Transactions
              </Link>
              <span className="hidden text-slate-400 sm:inline">{user.name}</span>
              <button
                onClick={handleSignOut}
                className="rounded-md border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
