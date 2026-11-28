import { useState } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { fieldErrorsFrom, validateLogin } from '../../utils/formErrors.js';
import Button from '../ui/button.jsx';
import AuthField from './AuthField.jsx';

/**
 * The login form (inside AuthModal). Signing in updates the session; AuthModal then continues
 * to the intended page or back to the page underneath.
 * @param {{ onSwitch: () => void, from?: string | null }} props
 */
const Login = ({ onSwitch, from = null }) => {
  useDocumentTitle('Log in - CDB');
  const { login } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setIsSubmitting(true);
    try {
      const { data } = await API.post('/users/login', { email: values.email.trim(), password: values.password });
      login(data.token, data.user);
      toast.success(`Welcome back, ${data.user?.username ?? 'coder'}`);
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      setErrors(fields);
      if (!Object.keys(fields).length) setFormError(getErrorMessage(error, 'Check your email and password.'));
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <header className="auth-head">
        <DialogPrimitive.Title className="auth-title">Log in</DialogPrimitive.Title>
        <p className="auth-sub">{from ? 'Log in to continue.' : 'Welcome back.'}</p>
      </header>
      <AuthField
        id="login-email"
        label="Email"
        type="email"
        value={values.email}
        onChange={set('email')}
        error={errors.email}
        autoComplete="email"
        autoFocus
      />
      <AuthField
        id="login-password"
        label="Password"
        type="password"
        revealable
        value={values.password}
        onChange={set('password')}
        error={errors.password}
        autoComplete="current-password"
      />
      {formError && (
        <p className="auth-form-error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" block loading={isSubmitting}>
        {isSubmitting ? 'Logging in' : 'Log in'}
      </Button>
      <p className="auth-switch">
        New here?{' '}
        <button type="button" className="link-button" onClick={onSwitch}>
          Create an account
        </button>
      </p>
    </form>
  );
};

export default Login;
