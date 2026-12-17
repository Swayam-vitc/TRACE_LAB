import type { Language } from '../types/trace';
import './LanguageSelector.css';

interface Props {
  language: Language;
  onChange: (lang: Language) => void;
  disabled?: boolean;
}

export function LanguageSelector({ language, onChange, disabled }: Props) {
  return (
    <div className="language-selector">
      <button
        className={`lang-btn ${language === 'python' ? 'active' : ''}`}
        onClick={() => onChange('python')}
        disabled={disabled}
        title="Python"
      >
        <span className="lang-icon">🐍</span>
        Python
      </button>
      <button
        className={`lang-btn ${language === 'c' ? 'active' : ''}`}
        onClick={() => onChange('c')}
        disabled={disabled}
        title="C"
      >
        <span className="lang-icon">⚙️</span>
        C
      </button>
    </div>
  );
}

