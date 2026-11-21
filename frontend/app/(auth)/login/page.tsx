"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  User, 
  Lock, 
  Eye, 
  EyeOff, 
  LogIn,
  Heart,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      // Wait a moment for state to update, then redirect
      await new Promise(resolve => setTimeout(resolve, 500));
      const signedInUser = useAuthStore.getState().user;
      router.push(signedInUser?.must_change_password || signedInUser?.profile_completed === false ? "/onboarding" : "/dashboard");
    } catch (err: any) {
      console.error("Login error:", err);
      // Provide more specific error messages
      if (err.code === "ERR_NETWORK") {
        setError("Cannot connect to server. Please check if the backend is running.");
      } else if (err.response?.status === 401) {
        setError("Invalid username or password.");
      } else if (err.response?.status === 403) {
        setError("Your account has been deactivated. Please contact an administrator.");
      } else {
        setError("An error occurred during login. Please try again.");
      }
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-x-hidden bg-[#062b24] px-5 py-5 font-sans sm:px-8 lg:h-dvh lg:min-h-0 lg:overflow-y-hidden lg:px-12 lg:py-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_15%_20%,rgba(74,155,82,0.55),transparent_42%),radial-gradient(ellipse_at_85%_80%,rgba(13,71,161,0.28),transparent_38%),linear-gradient(125deg,#062b24_0%,#14532d_48%,#1f6b39_100%)]" />
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-30" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="gis-grid" width="58" height="58" patternUnits="userSpaceOnUse">
            <path d="M58 0H0V58" fill="none" stroke="#d1fae5" strokeOpacity="0.18" strokeWidth="1" />
            <circle cx="0" cy="0" r="1.5" fill="#d1fae5" fillOpacity="0.35" />
          </pattern>
          <linearGradient id="contour-fade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9f99d" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#bfdbfe" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#gis-grid)" />
        <g fill="none" stroke="url(#contour-fade)" strokeWidth="1.4">
          <path d="M-120 180C80 80 230 280 430 180S770 80 940 190 1250 280 1570 105" />
          <path d="M-130 215C70 115 240 315 445 215S775 115 955 225 1260 315 1580 140" />
          <path d="M-140 250C60 150 250 350 460 250S785 150 970 260 1270 350 1590 175" />
          <path d="M-100 715C110 590 260 825 475 700S810 575 995 705 1300 790 1550 620" />
          <path d="M-110 750C100 625 270 860 490 735S820 610 1010 740 1310 825 1560 655" />
          <path d="M-120 785C90 660 280 895 505 770S830 645 1025 775 1320 860 1570 690" />
        </g>
        <g fill="none" stroke="#d9f99d" strokeOpacity="0.22">
          <circle cx="1220" cy="260" r="145" />
          <circle cx="1220" cy="260" r="190" />
          <circle cx="1220" cy="260" r="235" />
          <path d="M1220 235v50m-25-25h50" strokeWidth="2" />
        </g>
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-12 top-[38%] h-48 w-48 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-36 -top-40 h-[30rem] w-[30rem] rounded-full bg-emerald-300/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 left-[38%] h-[28rem] w-[28rem] rounded-full bg-blue-400/10 blur-3xl" />

      <div className="relative grid w-full max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
        <section className="mx-auto w-full max-w-2xl py-2 text-center lg:mx-0 lg:text-left">
          <div className="mb-6 flex justify-center lg:justify-start">
            <img
              src="/cabadbaran-seal.png"
              alt="Cabadbaran City, City Health Office, and Nutrition Program logos"
              className="h-auto w-64 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.18)] sm:w-72"
            />
          </div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-emerald-200">Cabadbaran City Health Office</p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.25rem]">
            Healthier growth for every child.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-50/85 sm:text-lg">
            Health Monitoring System for Child Malnutrition Cases
          </p>
          <p className="mt-2 text-sm font-semibold text-emerald-200">Healthy Children, Stronger Cabadbaran</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5 lg:justify-start">
            {["Growth monitoring", "Barangay insights", "Nutrition support"].map((item) => (
              <span key={item} className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur-sm">
                {item}
              </span>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-[400px] rounded-3xl border border-white/25 bg-emerald-950/45 p-6 text-white shadow-2xl shadow-black/25 backdrop-blur-2xl sm:p-8">
        <div className="mb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">Cabadbaran City</p>
          <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
          <p className="mt-1.5 text-sm text-emerald-50/75">Welcome back. Enter your account details.</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-sm font-semibold text-white/90">Username or email</label>
            <div className="relative">
              <User aria-hidden="true" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
              <input
                id="username"
                required
                autoComplete="username"
                className="w-full rounded-xl border border-white/25 bg-white/10 py-3 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-white/50 focus:border-emerald-200 focus:bg-white/15 focus:ring-4 focus:ring-emerald-200/15"
                placeholder="Enter your username or email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-white/90">Password</label>
            <div className="relative">
              <Lock aria-hidden="true" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
              <input
                id="password"
                required
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/25 bg-white/10 py-3 pl-10 pr-11 text-sm text-white outline-none transition placeholder:text-white/50 focus:border-emerald-200 focus:bg-white/15 focus:ring-4 focus:ring-emerald-200/15"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/60 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-200/30"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-[#14532d] shadow-sm transition hover:bg-emerald-50 focus:outline-none focus:ring-4 focus:ring-white/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Signing in…
              </>
            ) : (
              <><LogIn className="h-4 w-4" /> Sign in</>
            )}
          </button>
        </form>

        <p className="mt-6 border-t border-white/15 pt-4 text-center text-xs leading-relaxed text-white/65">
          Need help accessing your account? Contact your system administrator.
        </p>
        <p className="mt-3 text-center text-[11px] text-white/45">© {new Date().getFullYear()} Cabadbaran City Health Office</p>
        </section>
      </div>
    </main>
  );
}
