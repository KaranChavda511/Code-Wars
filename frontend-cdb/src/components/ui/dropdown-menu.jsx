// shadcn/ui DropdownMenu (Radix), ported to JSX and styled with the app tokens (ui-primitives.css).
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';

const cx = (...classes) => classes.filter(Boolean).join(' ');

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

/** @param {any} props */
export const DropdownMenuContent = ({ className = '', align = 'end', sideOffset = 6, ...props }) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content align={align} sideOffset={sideOffset} className={cx('ui-menu', className)} {...props} />
  </DropdownMenuPrimitive.Portal>
);

export const DropdownMenuItem = ({ className = '', tone = 'default', ...props }) => (
  <DropdownMenuPrimitive.Item className={cx('ui-menu-item', tone === 'danger' && 'is-danger', className)} {...props} />
);

export const DropdownMenuLabel = ({ className = '', ...props }) => (
  <DropdownMenuPrimitive.Label className={cx('ui-menu-label', className)} {...props} />
);

export const DropdownMenuSeparator = ({ className = '', ...props }) => (
  <DropdownMenuPrimitive.Separator className={cx('ui-menu-separator', className)} {...props} />
);
