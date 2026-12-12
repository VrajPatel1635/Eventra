import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { Button } from '../ui/Button.jsx';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      className={className}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] uppercase tracking-wider">Parchment</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] uppercase tracking-wider">Void</span>
        </>
      )}
    </Button>
  );
}

