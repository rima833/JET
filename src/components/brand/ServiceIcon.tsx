import {
  Code2,
  Cpu,
  Film,
  Globe,
  Layers,
  Monitor,
  Palette,
  Printer,
  Server,
  Shirt,
  Shield,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Cpu,
  Wrench,
  Server,
  Monitor,
  Palette,
  Film,
  Shirt,
  Printer,
  Globe,
  Code2,
  Layers,
  Shield,
  Sparkles,
};

export const AVAILABLE_SERVICE_ICONS = Object.keys(ICON_MAP);

export function ServiceIcon({
  name,
  className = 'h-5 w-5',
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Cpu;
  return <Icon className={className} aria-hidden="true" />;
}
