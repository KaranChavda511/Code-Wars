import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '../ui/resizable.jsx';
import './ChallengeView.css';

/**
 * Full-height split view under the app header: the problem on the left (scrolls on its own),
 * the editor on the right. The divider can be dragged or moved with the arrow keys.
 */
const Workspace = ({ problem, editor, header = null }) => (
  <div className={`workspace${header ? ' has-header' : ''}`}>
    {header}
    <ResizablePanelGroup orientation="horizontal" className="workspace-split">
      <ResizablePanel id="problem" defaultSize="40%" minSize={340} maxSize={820} className="workspace-problem">
        {problem}
      </ResizablePanel>
      <ResizableHandle aria-label="Resize problem and editor panes" />
      <ResizablePanel id="editor" minSize={480} className="workspace-editor">
        {editor}
      </ResizablePanel>
    </ResizablePanelGroup>
  </div>
);

export default Workspace;
