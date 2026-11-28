import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { authCloseAction, authSuccessAction } from '../../utils/authModal.js';
import Icon from '../Shared/Icon.jsx';
import AuthIllustration from './AuthIllustration.jsx';
import Login from './Login.jsx';
import Signup from './Signup.jsx';
import './AuthModal.css';

const historyIndex = () => {
  const idx = window.history.state?.idx;
  return typeof idx === 'number' ? idx : 0;
};

/** Spring for the sign-in ↔ sign-up swap (transform + opacity only). */
const SWAP = /** @type {const} */ ({ type: 'spring', stiffness: 400, damping: 34 });
/** The outgoing form leaves quickly, so the swap never feels like a wait. */
const LEAVE = /** @type {const} */ ({ duration: 0.12, ease: 'easeIn' });

/**
 * Height of an element, kept current with a ResizeObserver (for animating the frame around the
 * form as it swaps between the shorter log-in and the longer sign-up form).
 */
const useMeasuredHeight = () => {
  const [el, setEl] = useState(/** @type {HTMLDivElement | null} */ (null));
  const [height, setHeight] = useState(/** @type {number | 'auto'} */ ('auto'));
  // A callback ref: the dialog content mounts in a portal after this component's first effects.
  useLayoutEffect(() => {
    if (!el) return undefined;
    // The observer also reports once on observe, which sets the first height.
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return /** @type {[(node: HTMLDivElement | null) => void, number | 'auto']} */ ([setEl, height]);
};

/**
 * Log in / sign up as a modal over the page you were on (/login, /signup; AppShell renders it).
 * Esc, the overlay or the close button go back to that page; a successful sign-in continues to
 * the intended page (`state.from`, set by protected routes) or back. Switching forms replaces the
 * history entry, so Back still returns to the page underneath.
 * @param {{ mode: 'login' | 'signup', background: { pathname: string, search?: string, hash?: string } }} props
 */
const AuthModal = ({ mode, background }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const from = location.state?.from ?? null;
  const leavingRef = useRef(false);
  const [measureRef, frameHeight] = useMeasuredHeight();

  const go = (action) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    if (action.type === 'back') navigate(-1);
    else navigate(action.to, { replace: true });
  };

  // Signed in (just now, or already on a direct visit): continue.
  useEffect(() => {
    if (!user) return;
    go(authSuccessAction({ from, historyIndex: historyIndex(), background }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the session appears
  }, [user]);

  const close = () => go(authCloseAction({ historyIndex: historyIndex(), background }));
  const switchMode = () => navigate(mode === 'login' ? '/signup' : '/login', { replace: true, state: location.state });

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="auth-scrim" />
        <DialogPrimitive.Content className="auth-modal" aria-describedby={undefined}>
          <div className="auth-art-pane">
            <span className="ui-kicker">Fix · Pass · Climb</span>
            <AuthIllustration />
          </div>
          <div className="auth-form-pane">
            <DialogPrimitive.Close className="btn btn-ghost btn-icon btn-sm auth-close" aria-label="Close">
              <Icon name="x" />
            </DialogPrimitive.Close>
            <motion.div className="auth-swap-frame" initial={false} animate={{ height: frameHeight }} transition={SWAP}>
              <div ref={measureRef} className="auth-swap-measure">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={mode}
                    className="auth-swap"
                    initial={{ opacity: 0, x: mode === 'signup' ? 24 : -24 }}
                    animate={{ opacity: 1, x: 0, transition: SWAP }}
                    exit={{ opacity: 0, x: mode === 'signup' ? -24 : 24, transition: LEAVE }}
                  >
                    {mode === 'login' ? <Login onSwitch={switchMode} from={from} /> : <Signup onSwitch={switchMode} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default AuthModal;
