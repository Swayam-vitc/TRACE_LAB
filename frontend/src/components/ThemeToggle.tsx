import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { useAuth } from '../features/auth/AuthContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { user, profile, saveProfile } = useAuth();

  const handleToggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user && profile) {
      void saveProfile({ theme_preference: next }).catch(() => {
        // Ignore transient network errors when persisting theme preference
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 34,
        height: 34,
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-secondary)',
        cursor: 'pointer',
        transition: 'background-color var(--transition-fast), color var(--transition-fast)',
      }}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
