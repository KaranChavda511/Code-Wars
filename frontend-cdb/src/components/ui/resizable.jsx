// shadcn/ui Resizable (react-resizable-panels v4), ported to JSX and styled with the app tokens.
import { Group, Panel, Separator } from 'react-resizable-panels';

const cx = (...classes) => classes.filter(Boolean).join(' ');

export const ResizablePanelGroup = ({ className = '', ...props }) => (
  <Group className={cx('ui-resizable-group', className)} {...props} />
);

export const ResizablePanel = Panel;

export const ResizableHandle = ({ className = '', ...props }) => (
  <Separator className={cx('ui-resizable-handle', className)} {...props}>
    <span className="ui-resizable-grip" aria-hidden="true" />
  </Separator>
);
