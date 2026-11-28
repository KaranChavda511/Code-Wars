// The one icon family for the app: lucide-react, always at the same stroke width so icons sit
// with the UI font at 13–16px. Components use these names, never emoji or one-off SVGs.
import {
  ArrowLeft,
  BookOpen,
  Bug,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Eye,
  FileCode,
  History,
  House,
  Lightbulb,
  Minimize2,
  Monitor,
  Moon,
  SkipForward,
  Sun,
  Target,
  Terminal,
  Award,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleX,
  Clock,
  CodeXml,
  Copy,
  Crown,
  Hourglass,
  Info,
  List,
  Lock,
  LogOut,
  Mic,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  Square,
  Swords,
  Timer,
  Trash2,
  TriangleAlert,
  Trophy,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';

const ICONS = {
  book: BookOpen,
  bug: Bug,
  bulb: Lightbulb,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  enter: CornerDownLeft,
  eye: Eye,
  file: FileCode,
  history: History,
  home: House,
  minimize: Minimize2,
  monitor: Monitor,
  moon: Moon,
  skip: SkipForward,
  sun: Sun,
  target: Target,
  terminal: Terminal,
  alert: TriangleAlert,
  award: Award,
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  bolt: Zap,
  check: Check,
  checkCircle: CircleCheck,
  chevronDown: ChevronDown,
  chevronUp: ChevronUp,
  clock: Clock,
  code: CodeXml,
  copy: Copy,
  crown: Crown,
  edit: Pencil,
  hourglass: Hourglass,
  info: Info,
  list: List,
  lock: Lock,
  logout: LogOut,
  mic: Mic,
  play: Play,
  plus: Plus,
  refresh: RefreshCw,
  reset: RotateCcw,
  search: Search,
  send: Send,
  shield: Shield,
  stop: Square,
  swords: Swords,
  timer: Timer,
  trash: Trash2,
  trophy: Trophy,
  user: User,
  users: Users,
  x: X,
  xCircle: CircleX,
};

export const STROKE_WIDTH = 1.75;

/**
 * @param {{ name: string, size?: number, className?: string, title?: string }} props
 */
const Icon = ({ name, size = undefined, className = undefined, title = undefined }) => {
  const Glyph = ICONS[name] ?? Info;
  return (
    <Glyph
      size={size}
      strokeWidth={STROKE_WIDTH}
      className={className}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
      focusable="false"
    />
  );
};

export default Icon;
