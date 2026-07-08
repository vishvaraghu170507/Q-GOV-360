import { useAuth } from '../context/AuthContext';
import { getRoleTheme } from '../lib/roleTheme';

export function useRoleTheme() {
  const { user } = useAuth();
  return getRoleTheme(user?.role);
}
