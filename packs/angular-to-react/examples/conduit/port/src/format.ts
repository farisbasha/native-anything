// DatePipe 'longDate' (en-US) -> "November 1, 2020"; DefaultImagePipe; the profile link Angular builds from ['/profile', name].
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
export const defaultImage = (image: string | null | undefined) => image || '/assets/default-avatar.svg';
export const profilePath = (username: string, ...rest: string[]) =>
  ['/profile', username, ...rest].map((s, i) => (i === 0 ? s : encodeURIComponent(s))).join('/');
