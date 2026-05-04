import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import BrandLogo from '../components/brand/BrandLogo';

export default function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (!agreedTerms) {
      setError('You must agree to the Terms of Service');
      return;
    }

    setLoading(true);
    const { error: authError } = await signUp(email, password, fullName);

    if (authError) {
      setError(authError.message);
      setLoading(false);
    } else {
      setSuccess(true);
      setTimeout(() => navigate('/dashboard'), 2000);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface p-6">
        <div className="text-center animate-scale-in">
          <div className="w-16 h-16 rounded-full bg-primary-fixed/40 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={32} className="text-primary" />
          </div>
          <h2 className="text-headline-md font-display mb-2">Account created!</h2>
          <p className="text-on-surface-variant">Check your email for a verification link, or continue to your dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-surface font-body">
      {/* LEFT — Social Proof Panel */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[60%] bg-surface-container-low relative overflow-hidden flex-col justify-between p-12 xl:p-16">
        <div className="absolute top-0 left-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl -translate-y-1/3 -translate-x-1/3" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-tertiary/5 rounded-full blur-3xl" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center mb-20">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <div className="relative z-10 max-w-xl">
          <h2 className="font-display font-bold text-4xl xl:text-5xl leading-tight mb-6 text-on-surface">
            Join thousands building their{' '}
            <span className="gradient-text">second brain.</span>
          </h2>
          <p className="text-lg text-on-surface-variant leading-relaxed mb-12">
            NoteFlow transforms your scattered thoughts into a curated workspace. Organize, connect, and retrieve your insights with AI-powered clarity.
          </p>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-6">
            {[
              { num: '50K+', label: 'Active users' },
              { num: '2M+', label: 'Notes created' },
              { num: '99.9%', label: 'Uptime' },
            ].map((stat, i) => (
              <div key={i} className="note-card text-center !p-4">
                <p className="font-display font-bold text-2xl gradient-text">{stat.num}</p>
                <p className="text-xs text-on-surface-variant mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10" />
      </div>

      {/* RIGHT — Signup Form */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md animate-slide-up">
          <div className="lg:hidden mb-10">
            <BrandLogo size="sm" />
          </div>

          <h1 className="text-headline-md font-display mb-2">Create your account</h1>
          <p className="text-on-surface-variant mb-8">
            Experience the art of curation today.
          </p>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-error-container/30 text-error text-sm mb-6 animate-slide-down">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-label-md text-on-surface-variant mb-1.5 block">Full name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivers"
                className="input-fluid"
                required
                autoComplete="name"
              />
            </div>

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
              <label className="text-label-md text-on-surface-variant mb-1.5 block">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="input-fluid pr-10"
                  required
                  autoComplete="new-password"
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

            <div>
              <label className="text-label-md text-on-surface-variant mb-1.5 block">Confirm password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="input-fluid"
                required
                autoComplete="new-password"
              />
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-outline accent-primary cursor-pointer"
              />
              <span className="text-sm text-on-surface-variant leading-snug">
                I agree to the{' '}
                <a href="#" className="text-primary font-medium hover:text-primary-container transition-colors">Terms of Service</a>
                {' '}and{' '}
                <a href="#" className="text-primary font-medium hover:text-primary-container transition-colors">Privacy Policy</a>
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full !py-3.5 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed text-base !mt-6"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : null}
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="text-center text-sm text-on-surface-variant mt-8">
            Already have an account?{' '}
            <Link to="/login" className="text-primary font-medium hover:text-primary-container transition-colors">
              Log in
            </Link>
          </p>

          <div className="flex items-center justify-center gap-4 mt-10 text-xs text-outline">
            <a href="#" className="hover:text-on-surface-variant transition-colors">Privacy</a>
            <span>·</span>
            <a href="#" className="hover:text-on-surface-variant transition-colors">Terms</a>
            <span>·</span>
            <a href="#" className="hover:text-on-surface-variant transition-colors">Support</a>
          </div>
        </div>
      </div>
    </div>
  );
}
