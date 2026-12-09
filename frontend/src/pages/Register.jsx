import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Icon } from '../components/Icons';
import ThemeToggle from '../components/ThemeToggle';
import FaceCapture from '../components/FaceCapture';

const initialForm = { name: '', email: '', password: '', department: '', role: 'employee' };

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [showFaceScanner, setShowFaceScanner] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = await register({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        faceDescriptor,
      });
      navigate(user.role === 'hr' ? '/hr' : '/employee', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create the account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-page-register">
      <ThemeToggle className="auth-theme-toggle" />
      <div className="auth-layout auth-layout-register">
        <section className="auth-intro">
          <div className="auth-brand">
            <div className="auth-brand-mark"><Icon name="brandLogo" size={25} strokeWidth={2} /></div>
            <span>Attendly</span>
          </div>
          <div className="auth-intro-copy">
            <span className="eyebrow">GET STARTED</span>
            <h1>Set up your attendance workspace in minutes.</h1>
            <p>Create an employee or HR account and start using the attendance system immediately.</p>
          </div>
          <div className="auth-note">
            <div className="auth-note-icon"><Icon name="check" size={18} /></div>
            <div><strong>Secure face enrollment</strong><span>Optionally use your face for faster sign-in and attendance verification.</span></div>
          </div>
        </section>

        <section className="auth-card-wrap">
          {showFaceScanner ? (
            <div className="auth-card">
              <FaceCapture
                title="Enroll your face"
                description="Use a clear, evenly lit image and look directly at the camera."
                onCapture={(descriptor) => {
                  setFaceDescriptor(descriptor);
                  setShowFaceScanner(false);
                }}
                onCancel={() => setShowFaceScanner(false)}
              />
            </div>
          ) : (
            <div className="auth-card register-card">
              <div className="auth-card-heading">
                <h2>Create your account</h2>
                <p>Enter your details below to get started.</p>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <form onSubmit={handleSubmit} className="auth-form register-form">
                <div className="form-grid-two">
                  <Field label="Full name" htmlFor="register-name">
                    <input id="register-name" required value={form.name} onChange={update('name')} placeholder="John Doe" />
                  </Field>
                  <Field label="Department" htmlFor="register-department">
                    <input id="register-department" value={form.department} onChange={update('department')} placeholder="Engineering" />
                  </Field>
                </div>

                <Field label="Email address" htmlFor="register-email">
                  <div className="input-with-icon"><Icon name="mail" size={18} /><input id="register-email" type="email" required autoComplete="email" value={form.email} onChange={update('email')} placeholder="you@example.com" /></div>
                </Field>

                <Field label="Password" htmlFor="register-password">
                  <div className="input-with-icon"><Icon name="lock" size={18} /><input id="register-password" type={showPassword ? 'text' : 'password'} required minLength={6} autoComplete="new-password" value={form.password} onChange={update('password')} placeholder="Minimum 6 characters" /><button type="button" className="input-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}><Icon name="eye" size={18} /></button></div>
                </Field>

                <Field label="Account type" htmlFor="register-role">
                  <select id="register-role" value={form.role} onChange={update('role')}><option value="employee">Employee</option><option value="hr">HR Administrator</option></select>
                </Field>

                <button type="button" className={`face-enrollment-button ${faceDescriptor ? 'enrolled' : ''}`} onClick={() => setShowFaceScanner(true)}>
                  <span className="face-enrollment-icon"><Icon name="brandLogo" size={18} /></span>
                  <span><strong>{faceDescriptor ? 'Face captured successfully' : 'Add face authentication'}</strong><small>{faceDescriptor ? 'Ready to save with your account' : 'Optional · Recommended for secure attendance'}</small></span>
                  <span>{faceDescriptor ? '✓' : '+'}</span>
                </button>

                <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? <span className="button-spinner" /> : null}{loading ? 'Creating account...' : 'Create account'}{!loading && <Icon name="arrowRight" size={18} />}</button>
              </form>

              <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }) {
  return <div className="field-group"><label className="field-label" htmlFor={htmlFor}>{label}</label>{children}</div>;
}
