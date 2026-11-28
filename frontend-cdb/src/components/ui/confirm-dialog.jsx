import { useRef } from 'react';
import Icon from '../Shared/Icon.jsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog.jsx';

/**
 * The dialog body shared by both ConfirmDialog modes. Focus starts on the confirm button, so
 * Enter confirms; Esc (or Cancel) cancels. Danger confirms get the red button and an alert tile.
 */
const ConfirmBody = ({ title, description, confirmLabel, cancelLabel, tone, icon, onConfirm, onCancel }) => {
  const actionRef = useRef(null);
  const tileIcon = icon ?? (tone === 'danger' ? 'alert' : null);
  return (
    <AlertDialogContent
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        actionRef.current?.focus();
      }}
    >
      <AlertDialogHeader>
        {tileIcon && (
          <span className={`ui-dialog-icon${tone === 'danger' ? ' is-danger' : tone === 'live' ? ' is-live' : ''}`} aria-hidden="true">
            <Icon name={tileIcon} />
          </span>
        )}
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {description ? (
          <AlertDialogDescription>{description}</AlertDialogDescription>
        ) : (
          <AlertDialogDescription className="visually-hidden">{title}</AlertDialogDescription>
        )}
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel onClick={onCancel}>{cancelLabel}</AlertDialogCancel>
        <AlertDialogAction
          ref={actionRef}
          className={tone === 'danger' ? 'btn btn-danger' : tone === 'live' ? 'btn btn-live' : 'btn btn-primary'}
          onClick={onConfirm}
        >
          {confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
};

/**
 * Asks before doing something. Two modes:
 * - Trigger: pass `trigger` (the button); the dialog opens on click and `onConfirm` runs on OK.
 *   With `skip`, the trigger runs `onConfirm` straight away (e.g. nothing would be lost).
 * - Controlled: pass `open` + `onOpenChange` (useConfirm() renders it this way).
 * Tones: 'danger' (red confirm), 'default' (lime), 'live' (violet).
 *
 * @param {{
 *   trigger?: any, open?: boolean, onOpenChange?: (open: boolean) => void,
 *   title: any, description?: any, confirmLabel?: string, cancelLabel?: string,
 *   tone?: 'danger' | 'default' | 'live', icon?: string,
 *   onConfirm?: () => void, onCancel?: () => void, skip?: boolean,
 * }} props
 */
const ConfirmDialog = ({
  trigger = undefined,
  open = undefined,
  onOpenChange = undefined,
  title,
  description = undefined,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon = undefined,
  onConfirm = undefined,
  onCancel = undefined,
  skip = false,
}) => {
  if (trigger && skip) {
    return (
      <span className="ui-trigger-wrap" onClickCapture={onConfirm}>
        {trigger}
      </span>
    );
  }
  const body = (
    <ConfirmBody
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      tone={tone}
      icon={icon}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
  if (trigger) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
        {body}
      </AlertDialog>
    );
  }
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {body}
    </AlertDialog>
  );
};

export default ConfirmDialog;
