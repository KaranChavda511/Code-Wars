// shadcn/ui AlertDialog (Radix), ported to JSX and styled with the app tokens (ui-primitives.css).
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';

const cx = (...classes) => classes.filter(Boolean).join(' ');

export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

export const AlertDialogContent = ({ className = '', children, ...props }) => (
  <AlertDialogPrimitive.Portal>
    <AlertDialogPrimitive.Overlay className="ui-overlay" />
    <AlertDialogPrimitive.Content className={cx('ui-dialog', className)} {...props}>
      {children}
    </AlertDialogPrimitive.Content>
  </AlertDialogPrimitive.Portal>
);

export const AlertDialogHeader = ({ className = '', ...props }) => <div className={cx('ui-dialog-header', className)} {...props} />;
export const AlertDialogFooter = ({ className = '', ...props }) => <div className={cx('ui-dialog-footer', className)} {...props} />;

export const AlertDialogTitle = ({ className = '', ...props }) => (
  <AlertDialogPrimitive.Title className={cx('ui-dialog-title', className)} {...props} />
);

export const AlertDialogDescription = ({ className = '', ...props }) => (
  <AlertDialogPrimitive.Description className={cx('ui-dialog-description', className)} {...props} />
);

export const AlertDialogAction = ({ className = 'btn btn-primary', ...props }) => (
  <AlertDialogPrimitive.Action className={className} {...props} />
);

export const AlertDialogCancel = ({ className = 'btn btn-secondary', ...props }) => (
  <AlertDialogPrimitive.Cancel className={className} {...props} />
);
