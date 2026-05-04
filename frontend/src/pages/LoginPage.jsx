import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import BrandLogo from '../components/brand/BrandLogo';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error: authError } = await signIn(email, password);

    if (authError) {
      setError(authError.message);
      setLoading(false);
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex bg-surface font-body">
      {/* LEFT — Editorial Panel */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[60%] bg-surface-container-low relative overflow-hidden flex-col justify-between p-12 xl:p-16">
        {/* Background decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-tertiary/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center mb-20">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <div className="relative z-10 max-w-xl">
          <h2 className="font-display font-bold text-4xl xl:text-5xl leading-tight mb-6 text-on-surface">
            Master the art of{' '}
            <span className="gradient-text">clarity.</span>
          </h2>
          <p className="text-lg text-on-surface-variant leading-relaxed mb-12">
            Transform your messy thoughts into structured intelligence. Our AI-driven workspace curates your ideas so you can focus on execution.
          </p>

          {/* Session content */}
          <div className="note-card">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-on-surface-variant uppercase mb-3">
              In This Session
            </p>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                <p className="text-sm text-on-surface leading-relaxed">
                  Continue from your recent workspace with saved sources and chat history.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                <p className="text-sm text-on-surface leading-relaxed">
                  Ask AI questions over your uploaded PDFs, web content, and notes.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                <p className="text-sm text-on-surface leading-relaxed">
                  Generate summaries, timelines, and study-ready insights in one place.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10" />
      </div>

      {/* RIGHT — Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md animate-slide-up">
          {/* Mobile logo */}
          <div className="lg:hidden mb-10">
            <BrandLogo size="sm" />
          </div>

          <h1 className="text-headline-md font-display mb-2">Welcome back</h1>
          <p className="text-on-surface-variant mb-8">
            Sign in to continue your deep work session.
          </p>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-error-container/30 text-error text-sm mb-6 animate-slide-down">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="text-label-md text-on-surface-variant mb-1.5 block">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-fluid"
                required
                autoComplete="email"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-label-md text-on-surface-variant">Password</label>
                <a href="#" className="text-xs text-primary hover:text-primary-container transition-colors font-medium">
                  Forgot password?
                </a>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-fluid pr-10"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full !py-3.5 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed text-base"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : null}
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="text-center text-sm text-on-surface-variant mt-8">
            Don't have an account?{' '}
            <Link to="/signup" className="text-primary font-medium hover:text-primary-container transition-colors">
              Sign up
            </Link>
          </p>

          <div className="flex items-center justify-center gap-4 mt-10 text-xs text-outline">
            <a href="#" className="hover:text-on-surface-variant transition-colors">Privacy Policy</a>
            <span>·</span>
            <a href="#" className="hover:text-on-surface-variant transition-colors">Terms of Service</a>
          </div>
        </div>
      </div>
    </div>
  );
}
