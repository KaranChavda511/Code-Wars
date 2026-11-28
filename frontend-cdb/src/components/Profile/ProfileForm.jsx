import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import useLeaveGuard from '../../hooks/useLeaveGuard.js';
import { queryKeys } from '../../hooks/queries.js';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import { isProfileDirty, profileErrorsFrom, profileInitial, profileUpdateBody, validateProfile } from '../../utils/profileForm.js';
import AuthField from '../Auth/AuthField.jsx';
import { useConfirm } from '../ui/confirm.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';

/**
 * The account form (username, email, new password), inline on the profile page. Errors show on
 * their field (client checks, then the API's errors[] or a 409 conflict). While it has unsaved
 * changes, leaving the page asks "Discard your changes?".
 * The parent can call `focus()` (the ?section=account deep link).
 */
const ProfileForm = forwardRef(function ProfileForm(_props, ref) {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const saved = useMemo(() => profileInitial(user), [user]);
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState(/** @type {Record<string, string | undefined>} */ ({}));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const dirty = isProfileDirty(values, saved);

  useImperativeHandle(ref, () => ({ focus: () => firstRef.current?.focus({ preventScroll: true }) }), []);

  useLeaveGuard(dirty && !saving, {
    title: 'Discard your changes?',
    description: 'Your profile edits are not saved yet.',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep editing',
  });

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
    setFormError('');
  };

  const discard = async () => {
    const ok = await confirm({
      title: 'Discard your changes?',
      description: 'The form goes back to your saved details.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      tone: 'danger',
    });
    if (!ok) return;
    setValues(saved);
    setErrors({});
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateProfile(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const { data } = await API.put('/users/profile', profileUpdateBody(values));
      const updated = data?.user ?? data ?? {};
      updateUser(updated);
      const next = profileInitial({ username: updated.username ?? values.username.trim(), email: updated.email ?? values.email.trim() });
      setValues(next);
      setErrors({});
      // The name shows on the ladder and in rooms.
      queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
      toast.success('Profile saved');
    } catch (error) {
      const fields = profileErrorsFrom(error);
      setErrors(fields);
      if (!Object.keys(fields).length) setFormError(getErrorMessage(error, 'Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel className="pr-panel pr-account" id="account" aria-labelledby="pr-account-title">
      <PanelHeader id="pr-account-title" title="Account" subtitle="Leave the password blank to keep it" />
      <form className="pr-form" onSubmit={submit} noValidate>
        <AuthField
          ref={firstRef}
          id="profile-username"
          label="Username"
          value={values.username}
          onChange={set('username')}
          error={errors.username}
          autoComplete="username"
          maxLength={30}
        />
        <AuthField
          id="profile-email"
          label="Email"
          type="email"
          value={values.email}
          onChange={set('email')}
          error={errors.email}
          autoComplete="email"
        />
        <AuthField
          id="profile-password"
          label="New password"
          type="password"
          revealable
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          autoComplete="new-password"
          maxLength={128}
        />
        <AuthField
          id="profile-confirm"
          label="Confirm password"
          type="password"
          revealable
          value={values.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
          autoComplete="new-password"
          maxLength={128}
        />
        <div className="pr-form-foot">
          {formError ? (
            <p className="pr-form-error" role="alert">
              {formError}
            </p>
          ) : (
            <span className="pr-form-state" aria-live="polite">
              {dirty ? 'Unsaved changes' : 'All saved'}
            </span>
          )}
          <div className="pr-form-actions">
            <Button variant="ghost" size="md" onClick={discard} disabled={!dirty || saving}>
              Discard
            </Button>
            <Button type="submit" variant="primary" size="md" icon="check" loading={saving} disabled={!dirty}>
              {saving ? 'Saving' : 'Save changes'}
            </Button>
          </div>
        </div>
      </form>
    </Panel>
  );
});

export default ProfileForm;
