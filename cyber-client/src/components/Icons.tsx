interface IconProps {
  size?: number
  className?: string
}

export function BrandMark({ className = 'brand-mark' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M32 6L55 18V41L32 58L9 41V18L32 6Z"
        stroke="#FF1E38"
        strokeWidth="3"
      />
      <path
        d="M32 17L44.5 24V38L32 47L19.5 38V24L32 17Z"
        fill="#121218"
        stroke="#EEF1F5"
        strokeWidth="1.8"
        strokeOpacity="0.9"
      />
      <path
        d="M25 32H39M32 24.5L37.5 32L32 39.5"
        stroke="#FF1E38"
        strokeWidth="3"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function SearchIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" />
    </svg>
  )
}

export function ArrowRightIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12H19" />
      <path d="M13 6L19 12L13 18" />
    </svg>
  )
}

export function MenuIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7H20" />
      <path d="M4 12H20" />
      <path d="M4 17H20" />
    </svg>
  )
}

export function CloseIcon({ size = 18, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 6L18 18" />
      <path d="M18 6L6 18" />
    </svg>
  )
}

export function CrosshairIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2V6M12 18V22M2 12H6M18 12H22" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  )
}

export function CpuIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="6" width="12" height="12" />
      <rect x="9.5" y="9.5" width="5" height="5" />
      <path d="M9 2V6M15 2V6M9 18V22M15 18V22M2 9H6M2 15H6M18 9H22M18 15H22" />
    </svg>
  )
}

export function CloudIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.5 18H17.5C19.98 18 22 15.98 22 13.5C22 11.2 20.28 9.3 18.06 9.03C17.4 6.16 14.84 4 11.78 4C8.26 4 5.4 6.86 5.4 10.38C5.4 10.52 5.41 10.67 5.42 10.81C3.48 11.29 2 13.04 2 15.13C2 16.72 3.3 18 4.89 18H6.5Z" />
    </svg>
  )
}

export function ShieldIcon({ size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2L20 5.5V11.5C20 16.6 16.6 20.5 12 22C7.4 20.5 4 16.6 4 11.5V5.5L12 2Z" />
      <path d="M9 12L11.2 14.2L15.5 9.8" />
    </svg>
  )
}

export function CopyIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden="true"
    >
      <rect x="9" y="9" width="11" height="11" />
      <path d="M5 15H4V4H15V5" />
    </svg>
  )
}

export function CheckIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12.5L9.5 17L19 7" />
    </svg>
  )
}

export function TerminalIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 17L10 11L4 5" />
      <path d="M12 19H20" />
    </svg>
  )
}

export function ArrowLeftIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="M11 6L5 12L11 18" />
    </svg>
  )
}

export function MailIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" />
      <path d="M3 7L12 13L21 7" />
    </svg>
  )
}

export function LockIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" />
      <path d="M8 11V7C8 4.79 9.79 3 12 3C14.21 3 16 4.79 16 7V11" />
      <circle cx="12" cy="16" r="1.2" fill="currentColor" />
    </svg>
  )
}

export function EyeIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function EyeOffIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 3L21 21" />
      <path d="M10.6 5.6C11.06 5.53 11.53 5.5 12 5.5C16 5.5 19.5 7.5 22 12C21.1 13.6 20 14.95 18.7 15.95" />
      <path d="M6.4 6.6C4.7 7.8 3.2 9.6 2 12C4.5 16.5 8 18.5 12 18.5C13.8 18.5 15.4 18.05 16.9 17.2" />
      <path d="M9.9 9.9C9.35 10.45 9 11.18 9 12C9 13.66 10.34 15 12 15C12.82 15 13.55 14.65 14.1 14.1" />
    </svg>
  )
}

export function KeyIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="14" r="4" />
      <path d="M11 11L20 2" />
      <path d="M17 5L20 8" />
      <path d="M14.5 7.5L17 10" />
    </svg>
  )
}

export function GithubIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.58 2 12.23C2 16.75 4.87 20.58 8.84 21.93C9.34 22.02 9.52 21.71 9.52 21.44C9.52 21.2 9.51 20.56 9.51 19.72C6.73 20.34 6.14 18.35 6.14 18.35C5.68 17.16 5.03 16.84 5.03 16.84C4.12 16.21 5.1 16.22 5.1 16.22C6.1 16.29 6.63 17.28 6.63 17.28C7.52 18.84 8.97 18.39 9.54 18.13C9.63 17.47 9.89 17.02 10.17 16.76C7.95 16.5 5.62 15.62 5.62 11.71C5.62 10.59 6.01 9.68 6.65 8.97C6.55 8.71 6.2 7.67 6.75 6.27C6.75 6.27 7.59 5.99 9.5 7.31C10.3 7.08 11.15 6.97 12 6.96C12.85 6.97 13.7 7.08 14.5 7.31C16.41 5.99 17.25 6.27 17.25 6.27C17.8 7.67 17.45 8.71 17.35 8.97C17.99 9.68 18.38 10.59 18.38 11.71C18.38 15.63 16.05 16.5 13.82 16.75C14.18 17.07 14.5 17.7 14.5 18.66C14.5 20.04 14.49 21.15 14.49 21.44C14.49 21.71 14.67 22.03 15.18 21.93C19.14 20.58 22 16.75 22 12.23C22 6.58 17.52 2 12 2Z" />
    </svg>
  )
}

export function UserIcon({ size = 16, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20C4 16.2 7.6 13.5 12 13.5C16.4 13.5 20 16.2 20 20" />
    </svg>
  )
}

export function LogOutIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 4H5V20H9" />
      <path d="M16 17L21 12L16 7" />
      <path d="M21 12H9" />
    </svg>
  )
}
