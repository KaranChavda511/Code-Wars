import { useState } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import { fieldErrorsFrom, validateSignup } from '../../utils/formErrors.js';
import Button from '../ui/button.jsx';
import AuthField from './AuthField.jsx';

/**
 * The sign-up form (inside AuthModal). Creating the account signs you in; AuthModal then
 * continues to the intended page or back to the page underneath.
 * @param {{ onSwitch: () => void }} props
 */
const Signup = ({ onSwitch }) => {
  useDocumentTitle('Sign up - CDB');
  const { login } = useAuth();
  const [values, setValues] = useState({ username: '', email: '', password: '', confirm: '' });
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
    const found = validateSignup(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setIsSubmitting(true);
    try {
      const { data } = await API.post('/users/signup', {
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      login(data.token, data.user);
      toast.success('Account created', { description: `Signed in as ${data.user?.username ?? values.username}.` });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      setErrors(fields);
      if (!Object.keys(fields).length) setFormError(getErrorMessage(error, 'Could not create the account.'));
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <header className="auth-head">
        <DialogPrimitive.Title className="auth-title">Create account</DialogPrimitive.Title>
        <p className="auth-sub">Free. Under a minute.</p>
      </header>
      <AuthField
        id="signup-username"
        label="Username"
        value={values.username}
        onChange={set('username')}
        error={errors.username}
        hint="Shown on the ladder"
        autoComplete="username"
        maxLength={30}
        autoFocus
      />
      <AuthField
        id="signup-email"
        label="Email"
        type="email"
        value={values.email}
        onChange={set('email')}
        error={errors.email}
        autoComplete="email"
      />
      <div className="auth-row">
        <AuthField
          id="signup-password"
          label="Password"
          type="password"
          revealable
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          hint="8+ characters"
          autoComplete="new-password"
          maxLength={128}
        />
        <AuthField
          id="signup-confirm"
          label="Confirm"
          type="password"
          revealable
          value={values.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
          autoComplete="new-password"
          maxLength={128}
        />
      </div>
      {formError && (
        <p className="auth-form-error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" block loading={isSubmitting}>
        {isSubmitting ? 'Creating account' : 'Create account'}
      </Button>
      <p className="auth-switch">
        Have an account?{' '}
        <button type="button" className="link-button" onClick={onSwitch}>
          Log in
        </button>
      </p>
    </form>
  );
};

export default Signup;
