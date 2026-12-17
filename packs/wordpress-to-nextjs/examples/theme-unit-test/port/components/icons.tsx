// The theme's UI icons (Twenty Twenty-One, classes/class-twenty-twenty-one-svg-icons.php), GPL-2.0-or-later like this folder.
const PATHS: Record<string, string> = {
  arrow_right: 'm4 13v-2h12l-4-4 1-2 7 7-7 7-1-2 4-4z',
  arrow_left: 'M20 13v-2H8l4-4-1-2-7 7 7 7 1-2-4-4z',
  close:
    'M12 10.9394L5.53033 4.46973L4.46967 5.53039L10.9393 12.0001L4.46967 18.4697L5.53033 19.5304L12 13.0607L18.4697 19.5304L19.5303 18.4697L13.0607 12.0001L19.5303 5.53039L18.4697 4.46973L12 10.9394Z',
  menu: 'M4.5 6H19.5V7.5H4.5V6ZM4.5 12H19.5V13.5H4.5V12ZM19.5 18H4.5V19.5H19.5V18Z',
  plus: 'M18 11.2h-5.2V6h-1.6v5.2H6v1.6h5.2V18h1.6v-5.2H18z',
  minus: 'M6 11h12v2H6z',
};

/** An icon as the theme prints it: `<svg class="svg-icon" width height aria-hidden role="img" focusable="false" ...>`. */
export function Icon({ name, size = 24 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg
      className="svg-icon"
      width={size}
      height={size}
      aria-hidden="true"
      role="img"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path fillRule="evenodd" clipRule="evenodd" d={PATHS[name]} fill="currentColor" />
    </svg>
  );
}
