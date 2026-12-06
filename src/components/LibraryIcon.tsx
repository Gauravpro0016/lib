import {
  BookOpen,
  VolumeX,
  Wifi,
  Clock,
  Zap,
  Sparkles,
  Droplets,
  Snowflake,
  Video,
  Armchair,
  LampDesk,
  Brain,
  Library,
} from "lucide-react";

export type LibraryIconName =
  | "menu_book"
  | "volume_off"
  | "wifi"
  | "schedule"
  | "power"
  | "wash"
  | "water_drop"
  | "ac_unit"
  | "videocam"
  | "chair"
  | "desk"
  | "psychology"
  | "library_books";

interface LibraryIconProps {
  name: LibraryIconName;
  className?: string;
}

export function LibraryIcon({ name, className = "w-5 h-5" }: LibraryIconProps) {
  switch (name) {
    case "menu_book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "volume_off":
      return <VolumeX className={className} aria-hidden="true" />;
    case "wifi":
      return <Wifi className={className} aria-hidden="true" />;
    case "schedule":
      return <Clock className={className} aria-hidden="true" />;
    case "power":
      return <Zap className={className} aria-hidden="true" />;
    case "wash":
      return <Sparkles className={className} aria-hidden="true" />;
    case "water_drop":
      return <Droplets className={className} aria-hidden="true" />;
    case "ac_unit":
      return <Snowflake className={className} aria-hidden="true" />;
    case "videocam":
      return <Video className={className} aria-hidden="true" />;
    case "chair":
      return <Armchair className={className} aria-hidden="true" />;
    case "desk":
      return <LampDesk className={className} aria-hidden="true" />;
    case "psychology":
      return <Brain className={className} aria-hidden="true" />;
    case "library_books":
      return <Library className={className} aria-hidden="true" />;
    default:
      return <BookOpen className={className} aria-hidden="true" />;
  }
}
