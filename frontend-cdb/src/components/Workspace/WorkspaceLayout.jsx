import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import './Workspace.css';

/** Saved split sizes, per layout id (solo, battle…). Never throws. */
const readLayout = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? 'null');
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};
const writeLayout = (key, layout) => {
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    /* blocked storage: the sizes just reset next visit */
  }
};

/** Bottom panel height when collapsed: its 54 px header. */
export const BOTTOM_COLLAPSED_PX = 54;

/**
 * The workspace frame shared by solo practice and live battles:
 *
 *   ┌ toolbar ───────────────────────────────────────────┐
 *   ├ strip (optional: battle players) ──────────────────┤
 *   │ problem │ editor                                    │  ← drag the gap to resize
 *   ├─────────┴───────────────────────────────────────────┤  ← drag to resize, or collapse
 *   │ bottom panel (Tests / Console / History)            │
 *   └─────────────────────────────────────────────────────┘
 *
 * Focus mode collapses the problem pane (it stays mounted, so its tab and scroll survive).
 * Split sizes persist per `layoutId` in localStorage; the editor never remounts.
 *
 * @param {{
 *   toolbar: any, strip?: any, problem: any, editor: any,
 *   bottom: any | ((ctx: { collapsed: boolean }) => any),
 *   focus?: boolean, onFocusChange?: (focus: boolean) => void, layoutId?: string, className?: string,
 *   controlsRef?: { current: { expand: () => void, toggleCollapsed: () => void } | null },
 * }} props
 */
const WorkspaceLayout = ({ toolbar, strip = null, problem, editor, bottom, focus = false, onFocusChange = undefined, layoutId = 'solo', className = '', controlsRef = undefined }) => {
  const hKey = `cdb:ws:${layoutId}:h`;
  const vKey = `cdb:ws:${layoutId}:v`;
  const [hDefault] = useState(() => {
    const saved = readLayout(hKey);
    const base = saved?.problem > 1 ? saved : { problem: 32, editor: 68 };
    return focus ? { problem: 0, editor: 100 } : base;
  });
  const [vDefault] = useState(() => readLayout(vKey) ?? undefined);
  const problemRef = useRef(/** @type {any} */ (null));
  const bottomRef = useRef(/** @type {any} */ (null));
  const [collapsed, setCollapsed] = useState(false);
  const focusRef = useRef(focus);
  useEffect(() => {
    focusRef.current = focus;
  });

  // Focus mode = the problem pane collapsed; leaving it restores the last size.
  useEffect(() => {
    const panel = problemRef.current;
    if (!panel) return;
    if (focus && !panel.isCollapsed()) panel.collapse();
    else if (!focus && panel.isCollapsed()) panel.expand();
  }, [focus]);

  const onProblemResize = useCallback(
    (size) => {
      // Dragged shut by hand: that is focus mode too, so the toggle stays truthful.
      const shut = size.inPixels < 2;
      if (shut !== focusRef.current) onFocusChange?.(shut);
    },
    [onFocusChange]
  );

  const toggleCollapsed = useCallback(() => {
    const panel = bottomRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand();
    else panel.collapse();
  }, []);
  const expand = useCallback(() => {
    const panel = bottomRef.current;
    if (panel?.isCollapsed()) panel.expand();
  }, []);

  useImperativeHandle(controlsRef, () => ({ expand, toggleCollapsed }), [expand, toggleCollapsed]);

  return (
    <div className={`ws ${className}`.trim()} data-focus={focus || undefined}>
      <div className="ws-bar">{toolbar}</div>
      {strip}
      <Group
        orientation="vertical"
        className="ws-v"
        id={`ws-${layoutId}-v`}
        defaultLayout={vDefault}
        onLayoutChanged={(layout, meta) => {
          if (meta.isUserInteraction) writeLayout(vKey, meta.requestedLayout ?? layout);
        }}
      >
        <Panel id="top" minSize={220} className="ws-top">
          <Group
            orientation="horizontal"
            className="ws-h"
            id={`ws-${layoutId}-h`}
            defaultLayout={hDefault}
            onLayoutChanged={(layout, meta) => {
              const next = meta.requestedLayout ?? layout;
              if (meta.isUserInteraction && next.problem > 1) writeLayout(hKey, next);
            }}
          >
            <Panel
              id="problem"
              panelRef={problemRef}
              minSize={300}
              maxSize="55%"
              collapsible
              collapsedSize={0}
              onResize={onProblemResize}
              className="ws-slot"
            >
              <div className="ws-slot-inner" inert={focus || undefined}>
                {problem}
              </div>
            </Panel>
            <Separator className="ws-grab" data-axis="x" disabled={focus} aria-label="Resize problem and editor" />
            <Panel id="editor" minSize={420} className="ws-slot">
              {editor}
            </Panel>
          </Group>
        </Panel>
        <Separator className="ws-grab" data-axis="y" aria-label="Resize the results panel" />
        <Panel
          id="bottom"
          panelRef={bottomRef}
          defaultSize={278}
          minSize={150}
          maxSize="70%"
          collapsible
          collapsedSize={BOTTOM_COLLAPSED_PX}
          onResize={(size) => setCollapsed(size.inPixels <= BOTTOM_COLLAPSED_PX + 1)}
          className="ws-slot"
        >
          {typeof bottom === 'function' ? bottom({ collapsed }) : bottom}
        </Panel>
      </Group>
    </div>
  );
};

export default WorkspaceLayout;
