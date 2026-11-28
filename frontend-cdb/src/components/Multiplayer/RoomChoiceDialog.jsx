import { useRef } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog.jsx';
import Icon from '../Shared/Icon.jsx';
import { conflictCopy } from './lobbyFlow.js';

/**
 * "You're in <room>" as a three-way choice: Go to it, leave it and continue, or cancel (Esc).
 * @param {{ choice: Parameters<typeof conflictCopy>[0] | null, onAnswer: (answer: 'go' | 'leave' | 'cancel') => void }} props
 */
const RoomChoiceDialog = ({ choice, onAnswer }) => {
  const copy = choice ? conflictCopy(choice) : null;
  const leaveRef = useRef(/** @type {HTMLButtonElement | null} */ (null));
  return (
    <AlertDialog
      open={Boolean(choice)}
      onOpenChange={(open) => {
        if (!open) onAnswer('cancel');
      }}
    >
      {copy && (
        <AlertDialogContent
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            leaveRef.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <span className={`ui-dialog-icon${copy.tone === 'danger' ? ' is-danger' : ' is-live'}`} aria-hidden="true">
              <Icon name="swords" />
            </span>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mp-choice-footer">
            <AlertDialogCancel className="btn btn-ghost">Cancel</AlertDialogCancel>
            <button type="button" className="btn btn-secondary" onClick={() => onAnswer('go')}>
              {copy.goLabel}
            </button>
            <button
              ref={leaveRef}
              type="button"
              className={copy.tone === 'danger' ? 'btn btn-danger' : 'btn btn-live'}
              onClick={() => onAnswer('leave')}
            >
              {copy.leaveLabel}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
};

export default RoomChoiceDialog;
