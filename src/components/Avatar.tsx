import { getInitials } from "@/lib/format";

interface AvatarProps {
  name: string;
  color: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "h-6 w-6 text-[10px]",
  md: "h-8 w-8 text-xs",
  lg: "h-10 w-10 text-sm",
};

export function Avatar({ name, color, size = "md" }: AvatarProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white ${SIZE_CLASSES[size]}`}
      style={{ backgroundColor: color }}
      title={name}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
