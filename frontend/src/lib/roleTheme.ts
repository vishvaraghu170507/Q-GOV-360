export type UserRole = 'FUND_ADMIN' | 'PROJECT_ADMIN' | 'CITIZEN';

export interface RoleTheme {
  header: string;
  headerText: string;
  headerSub: string;
  headerIcon: string;
  navLink: string;
  headerDivider: string;
  logoutHover: string;
  pageBg: string;
  spinner: string;
  btn: string;
  btnOutline: string;
  ring: string;
  link: string;
  hero: string;
  heroSub: string;
  heroMuted: string;
  progress: string;
  accent: string;
  accentBorder: string;
  accentBg: string;
  cardAccent: string;
  sectionIcon: string;
  chartPrimary: string;
  filterActive: string;
  badge: string;
  loginTab: string;
  loginPanel: string;
  loginSub: string;
}

const RED_THEME: RoleTheme = {
  header: 'bg-red-600',
  headerText: 'text-white',
  headerSub: 'text-red-100',
  headerIcon: 'text-red-200',
  navLink: 'text-white hover:text-red-100',
  headerDivider: 'border-red-400',
  logoutHover: 'hover:bg-red-700',
  pageBg: 'bg-red-50/40',
  spinner: 'border-red-600',
  btn: 'bg-red-600 hover:bg-red-700 text-white',
  btnOutline: 'border-2 border-red-600 text-red-700 hover:bg-red-50',
  ring: 'focus:ring-red-500',
  link: 'text-red-600 hover:underline',
  hero: 'bg-gradient-to-r from-red-600 to-red-800',
  heroSub: 'text-red-100',
  heroMuted: 'text-red-200',
  progress: 'bg-red-600',
  accent: 'text-red-600',
  accentBorder: 'border-red-600',
  accentBg: 'bg-red-50',
  cardAccent: 'border-l-4 border-red-600 bg-red-50/60',
  sectionIcon: 'text-red-600',
  chartPrimary: '#dc2626',
  filterActive: 'bg-red-600 text-white',
  badge: 'bg-red-100 text-red-700',
  loginTab: 'bg-red-50 text-red-700 border-b-2 border-red-600',
  loginPanel: 'border-t-4 border-red-600',
  loginSub: 'bg-red-50 border-red-200 text-red-800',
};

const YELLOW_THEME: RoleTheme = {
  header: 'bg-yellow-400',
  headerText: 'text-gray-900',
  headerSub: 'text-yellow-900',
  headerIcon: 'text-yellow-800',
  navLink: 'text-gray-900 hover:text-yellow-900',
  headerDivider: 'border-yellow-600',
  logoutHover: 'hover:bg-yellow-500',
  pageBg: 'bg-yellow-50/50',
  spinner: 'border-yellow-500',
  btn: 'bg-yellow-500 hover:bg-yellow-600 text-gray-900',
  btnOutline: 'border-2 border-yellow-500 text-yellow-800 hover:bg-yellow-50',
  ring: 'focus:ring-yellow-500',
  link: 'text-yellow-800 hover:underline',
  hero: 'bg-gradient-to-r from-yellow-400 to-yellow-500',
  heroSub: 'text-yellow-900',
  heroMuted: 'text-yellow-800',
  progress: 'bg-yellow-500',
  accent: 'text-yellow-700',
  accentBorder: 'border-yellow-500',
  accentBg: 'bg-yellow-50',
  cardAccent: 'border-l-4 border-yellow-500 bg-yellow-50/60',
  sectionIcon: 'text-yellow-700',
  chartPrimary: '#eab308',
  filterActive: 'bg-yellow-500 text-gray-900',
  badge: 'bg-yellow-100 text-yellow-900',
  loginTab: 'bg-yellow-50 text-yellow-900 border-b-2 border-yellow-500',
  loginPanel: 'border-t-4 border-yellow-500',
  loginSub: 'bg-yellow-50 border-yellow-300 text-yellow-900',
};

export const ROLE_THEMES: Record<UserRole, RoleTheme> = {
  FUND_ADMIN: RED_THEME,
  PROJECT_ADMIN: RED_THEME,
  CITIZEN: YELLOW_THEME,
};

export function getRoleTheme(role?: UserRole | null): RoleTheme {
  if (role === 'CITIZEN') return ROLE_THEMES.CITIZEN;
  if (role === 'PROJECT_ADMIN') return ROLE_THEMES.PROJECT_ADMIN;
  return ROLE_THEMES.FUND_ADMIN;
}

export type LoginTab = 'project-admin' | 'citizen' | 'fund-admin';

export function getLoginTabTheme(tab: LoginTab): RoleTheme {
  const role: UserRole =
    tab === 'citizen' ? 'CITIZEN' : tab === 'project-admin' ? 'PROJECT_ADMIN' : 'FUND_ADMIN';
  return getRoleTheme(role);
}
