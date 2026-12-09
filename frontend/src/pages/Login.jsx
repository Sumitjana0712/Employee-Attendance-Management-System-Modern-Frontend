import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';
import { Icon } from '../components/Icons';
import ThemeToggle from '../components/ThemeToggle';
import FaceCapture from '../components/FaceCapture';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [faceMode, setFaceMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, setUser } = useAuth();
  const navigate = useNavigate();

  const openDashboard = (user) => navigate(user.role === 'hr' ? '/hr' : '/employee', { replace: true });

  const handlePasswordLogin = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      openDashboard(await login(form.email.trim(), form.password));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleFaceLogin = async (faceDescriptor) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/face-login', { faceDescriptor });
      localStorage.setItem('token', data.token);
      setUser(data.user);
      openDashboard(data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Face recognition failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <ThemeToggle className="auth-theme-toggle" />
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />
      <div className="auth-layout">
        <section className="auth-intro">
          <div className="auth-brand"><div className="auth-brand-mark"><Icon name="brandLogo" size={25} strokeWidth={2} /></div><span>Attendly</span></div>
          <div className="auth-intro-copy">
            <span className="eyebrow">EMPLOYEE ATTENDANCE PLATFORM</span>
            <h1>Everything your team needs to manage attendance.</h1>
            <p>Track check-ins, working hours and leave requests from one secure workspace.</p>
          </div>
          <div className="auth-feature-list">
            <Feature icon="clock" text="Accurate check-in and check-out tracking" />
            <Feature icon="calendar" text="Clear attendance and leave history" />
            <Feature icon="trendUp" text="Role-based HR and employee dashboards" />
          </div>
        </section>

        <section className="auth-card-wrap">
          {faceMode ? (
            <div className="auth-card face-login-card">
              {error && <div className="alert alert-error">{error}</div>}
              <FaceCapture
                title="Sign in with your face"
                description="Position your face inside the oval. Your password remains as a backup."
                onCapture={handleFaceLogin}
                onCancel={() => { setFaceMode(false); setError(''); }}
              />
              {loading && <div className="face-login-loading"><span className="button-spinner" /> Verifying...</div>}
            </div>
          ) : (
            <div className="auth-card">
              <div className="auth-card-heading">
                <div className="mobile-auth-logo"><Icon name="brandLogo" size={21} strokeWidth={2} /></div>
                <h2>Welcome back</h2><p>Sign in to continue to your dashboard.</p>
              </div>
              {error && <div className="alert alert-error">{error}</div>}
              <form onSubmit={handlePasswordLogin} className="auth-form">
                <label className="field-label" htmlFor="login-email">Email address</label>
                <div className="input-with-icon"><Icon name="mail" size={18} /><input id="login-email" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></div>
                <div className="field-row"><label className="field-label" htmlFor="login-password">Password</label></div>
                <div className="input-with-icon"><Icon name="lock" size={18} /><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Enter your password" /><button type="button" className="input-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}><Icon name="eye" size={18} /></button></div>
                <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? <span className="button-spinner" /> : null}{loading ? 'Signing in...' : 'Sign in'}{!loading && <Icon name="arrowRight" size={18} />}</button>
              </form>

              <button type="button" className="face-login-button" onClick={() => setFaceMode(true)}><Icon name="brandLogo" size={18} /> Sign in with face</button>
              <p className="auth-switch">Don&apos;t have an account? <Link to="/register">Create an account</Link></p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Feature({ icon, text }) {
  return <div className="auth-feature"><span className="auth-feature-icon"><Icon name={icon} size={17} /></span><span>{text}</span></div>;
}
