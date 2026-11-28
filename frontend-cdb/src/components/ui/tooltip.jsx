// shadcn/ui Tooltip (Radix), ported to JSX and styled with the app tokens (ui-primitives.css).
import { Tooltip as TooltipPrimitive } from 'radix-ui';

/** @param {any} props */
export const TooltipProvider = ({ delayDuration = 250, ...props }) => (
  <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
);

/**
 * Hover/focus hint for `children` (one focusable element). A disabled button gets no pointer
 * events, so wrap it in a span (`wrap`) to keep its explanation reachable.
 */
/** @param {any} props */
const Tooltip = ({ content, children, side = 'bottom', wrap = false }) => {
  if (!content) return children;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        {wrap ? (
          <span className="ui-tooltip-anchor" tabIndex={0}>
            {children}
          </span>
        ) : (
          children
        )}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} className="ui-tooltip">
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
};

export default Tooltip;
