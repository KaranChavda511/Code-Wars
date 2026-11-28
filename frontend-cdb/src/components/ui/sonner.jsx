import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { STROKE_WIDTH } from '../Shared/Icon.jsx';
import './sonner.css';

/**
 * Sonner's colour variables, mapped to the --toast-* tokens (a dark surface in both themes).
 * Passed inline because Sonner's own theme rules ([data-sonner-theme]) would otherwise win over
 * any stylesheet override.
 */
const TOKEN_VARS = /** @type {import('react').CSSProperties} */ ({
  '--normal-bg': 'var(--toast-bg)',
  '--normal-bg-hover': 'var(--toast-bg)',
  '--normal-border': 'var(--toast-border)',
  '--normal-border-hover': 'var(--toast-border)',
  '--normal-text': 'var(--toast-text)',
  '--border-radius': '14px',
  '--width': '400px',
});

const icon = (Glyph, className = undefined) => (
  <Glyph size={18} strokeWidth={STROKE_WIDTH} aria-hidden="true" className={className} />
);

/**
 * Icon for a neutral toast, so every toast has one and the text column stays aligned:
 * toast('priya_dev joined the room', { icon: <ToastIcon icon={UserPlus} /> }).
 */
export const ToastIcon = ({ icon: Glyph }) => icon(Glyph);

/**
 * The app's single toast surface (Sonner). Bottom-centre, stacked with Sonner's own
 * enter/exit/stack/swipe animations (disabled under prefers-reduced-motion), styled as Arena
 * toasts: a dark surface in both themes with a tinted icon tile per type (sonner.css).
 * Call `toast` from 'sonner' anywhere.
 */
export const Toaster = (props) => (
  <Sonner
    className="cdb-toaster"
    position="bottom-center"
    offset={24}
    gap={10}
    visibleToasts={3}
    duration={3500}
    theme="dark"
    style={TOKEN_VARS}
    icons={{
      success: icon(CircleCheck),
      error: icon(CircleX),
      info: icon(Info),
      warning: icon(TriangleAlert),
      loading: icon(LoaderCircle, 'cdb-toast-spin'),
    }}
    {...props}
  />
);
