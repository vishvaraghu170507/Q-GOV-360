import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import { Shield, Building2, Users, Atom } from 'lucide-react';
import { TN_CONSTITUENCIES } from '../lib/tnConstituencies';
import { getLoginTabTheme, type LoginTab } from '../lib/roleTheme';
import { formatRationCardInput, RATION_CARD_HINT } from '../lib/rationCard';

type CitizenMode = 'login' | 'signup';

export default function LoginPage() {
  const [tab, setTab] = useState<LoginTab>('project-admin');
  const [citizenMode, setCitizenMode] = useState<CitizenMode>('login');
  const [needsFundAdminSetup, setNeedsFundAdminSetup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fundAdminName, setFundAdminName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rationCard, setRationCard] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [signupForm, setSignupForm] = useState({
    name: '', rationCardNo: '', mobile: '', village: '', constituency: TN_CONSTITUENCIES[0], ward: '',
  });
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    authApi.getSetupStatus().then((s) => setNeedsFundAdminSetup(s.needsFundAdminSetup)).catch(() => {});
  }, []);

  const handleFundAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { token, user } = await authApi.fundAdminLogin(email.trim(), password);
      login(token, user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFundAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { token, user } = await authApi.setupFundAdmin(fundAdminName, email.trim(), password);
      login(token, user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleProjectAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { token, user } = await authApi.projectAdminLogin(email.trim(), password);
      login(token, user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await authApi.citizenSignup(signupForm);
      setSuccess(result.message);
      setCitizenMode('login');
      setRationCard(signupForm.rationCardNo);
      setMobile(signupForm.mobile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await authApi.requestOtp(rationCard, mobile);
      setOtpSent(true);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleCitizenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) return;
    setLoading(true);
    setError('');
    try {
      const { token, user } = await authApi.verifyOtp(rationCard, mobile, otp);
      login(token, user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'project-admin' as const, label: 'Project Admin', icon: Building2 },
    { id: 'citizen' as const, label: 'Citizen', icon: Users },
    { id: 'fund-admin' as const, label: 'Fund Admin', icon: Shield },
  ];

  const theme = getLoginTabTheme(tab);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gov-primary via-blue-900 to-indigo-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
            <Atom className="h-10 w-10 text-blue-300" />
          </div>
          <h1 className="text-3xl font-bold text-white">NAMMA TN 360 Q-GOV</h1>
          <p className="text-blue-200 mt-2 text-sm">Quantum-Powered Public Fund Transparency Platform</p>
        </div>

        <div className={`bg-white rounded-2xl shadow-2xl overflow-hidden ${theme.loginPanel}`}>
          <div className="flex border-b bg-white">
            {tabs.map(({ id, label, icon: Icon }) => {
              const tabTheme = getLoginTabTheme(id);
              return (
              <button
                key={id}
                onClick={() => { setTab(id); setError(''); setSuccess(''); setOtpSent(false); }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition ${
                  tab === id ? tabTheme.loginTab : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );})}
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>
            )}
            {success && (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg">{success}</div>
            )}

            {tab === 'project-admin' && (
              <form onSubmit={handleProjectAdminLogin} className="space-y-4">
                <div className={`p-3 border rounded-lg text-sm ${theme.loginSub}`}>
                  Use the official email created for you by Fund Admin. If you see an account error, ask Fund Admin to add your email first.
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Official Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 ${theme.ring}`}
                    placeholder="your.name@gov.in"
                    autoComplete="email"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 ${theme.ring}`}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />
                </div>
                <button type="submit" disabled={loading} className={`w-full py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${theme.btn}`}>
                  {loading ? 'Signing in...' : 'Sign in as Project Admin'}
                </button>
              </form>
            )}

            {tab === 'citizen' && (
              <>
                <div className="flex mb-4 bg-gray-100 rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => { setCitizenMode('login'); setError(''); setSuccess(''); }}
                    className={`flex-1 py-2 text-sm font-medium rounded-md transition ${citizenMode === 'login' ? 'bg-white shadow text-yellow-700' : 'text-gray-600'}`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCitizenMode('signup'); setError(''); setSuccess(''); setOtpSent(false); }}
                    className={`flex-1 py-2 text-sm font-medium rounded-md transition ${citizenMode === 'signup' ? 'bg-white shadow text-yellow-700' : 'text-gray-600'}`}
                  >
                    Sign Up
                  </button>
                </div>

                {citizenMode === 'signup' ? (
                  <form onSubmit={handleSignup} className="space-y-3">
                    <input type="text" placeholder="Full Name" value={signupForm.name} onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} required />
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{RATION_CARD_HINT}</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        placeholder="123456789012"
                        value={signupForm.rationCardNo}
                        onChange={(e) => setSignupForm({ ...signupForm, rationCardNo: formatRationCardInput(e.target.value) })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`}
                        required
                      />
                    </div>
                    <input type="tel" placeholder="Mobile Number" value={signupForm.mobile} onChange={(e) => setSignupForm({ ...signupForm, mobile: e.target.value })} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} required />
                    <input type="text" placeholder="Area / Village" value={signupForm.village} onChange={(e) => setSignupForm({ ...signupForm, village: e.target.value })} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} required />
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Assembly Constituency (Tamil Nadu)</label>
                      <select value={signupForm.constituency} onChange={(e) => setSignupForm({ ...signupForm, constituency: e.target.value as any })} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`}>
                        {TN_CONSTITUENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <input type="text" placeholder="Ward (optional)" value={signupForm.ward} onChange={(e) => setSignupForm({ ...signupForm, ward: e.target.value })} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} />
                    <button type="submit" disabled={loading} className={`w-full py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${theme.btn}`}>
                      {loading ? 'Registering...' : 'Register (Pending Verification)'}
                    </button>
                    <p className="text-xs text-gray-500 text-center">After signup, Fund Admin verifies your account once. Then you can login anytime with OTP.</p>
                  </form>
                ) : (
                  <form onSubmit={handleCitizenLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">{RATION_CARD_HINT}</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        value={rationCard}
                        onChange={(e) => setRationCard(formatRationCardInput(e.target.value))}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`}
                        placeholder="123456789012"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                      <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="Registered mobile number" required />
                    </div>
                    {!otpSent ? (
                      <button type="button" onClick={handleRequestOtp} disabled={loading || !rationCard || !mobile} className={`w-full py-2 border-2 rounded-lg font-medium transition disabled:opacity-50 ${theme.btnOutline}`}>
                        Send OTP
                      </button>
                    ) : (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Enter OTP</label>
                        <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="6-digit OTP" required />
                        <p className="text-xs text-gray-500 mt-1">OTP is sent to your registered mobile number</p>
                      </div>
                    )}
                    {otpSent && (
                      <button type="submit" disabled={loading} className={`w-full py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${theme.btn}`}>
                        {loading ? 'Verifying...' : 'Verify OTP & Login'}
                      </button>
                    )}
                  </form>
                )}
              </>
            )}

            {tab === 'fund-admin' && (
              needsFundAdminSetup ? (
                <form onSubmit={handleFundAdminSetup} className="space-y-4">
                  <div className={`p-3 border rounded-lg text-sm ${theme.loginSub}`}>
                    First-time setup: register the Treasury Fund Admin with your official government email.
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <input type="text" value={fundAdminName} onChange={(e) => setFundAdminName(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="Treasury Officer Name" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Official Email Address</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="your.email@tn.gov.in" autoComplete="email" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="Create a secure password" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="Confirm password" required />
                  </div>
                  <button type="submit" disabled={loading} className={`w-full py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${theme.btn}`}>
                    {loading ? 'Creating account...' : 'Register Fund Admin'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleFundAdminLogin} className="space-y-4">
                  <p className="text-sm text-gray-600">Login with your registered official email.</p>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Official Email Address</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="your.email@tn.gov.in" autoComplete="email" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={`w-full px-3 py-2 border rounded-lg focus:ring-2 ${theme.ring}`} placeholder="Enter your password" autoComplete="current-password" required />
                  </div>
                  <button type="submit" disabled={loading} className={`w-full py-2.5 rounded-lg font-medium transition disabled:opacity-50 ${theme.btn}`}>
                    {loading ? 'Signing in...' : 'Sign in as Fund Admin'}
                  </button>
                </form>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
