import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { ApiError } from "@/lib/api";

const demoAccounts = [
  ["Prudent", "admin@prudent.test"],
  ["Investor A", "investor.a@prudent.test"],
  ["Investor B", "investor.b@prudent.test"],
  ["Investee (Alpha)", "alpha@prudent.test"],
];

export default function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@prudent.test");
  const [password, setPassword] = useState("password");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <h1 className="text-center text-2xl font-bold text-slate-900">Prudent Monitoring</h1>
        <p className="mt-1 text-center text-sm text-slate-500">
          Transaction monitoring &amp; portfolio intelligence
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-500 focus:outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <p className="font-medium text-slate-700">Demo accounts (password: password)</p>
          <ul className="mt-2 space-y-1">
            {demoAccounts.map(([label, mail]) => (
              <li key={mail}>
                <button
                  onClick={() => setEmail(mail)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  <span className="font-medium text-slate-700">{label}:</span> {mail}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
