import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import './App.css';
import { CurrentRates } from './components/CurrentRates';
import { HistoricalAverage } from './components/HistoricalAverage';
import { CurrencyConverter } from './components/CurrencyConverter';
import { DollarTypeSelect } from './components/DollarTypeSelect';
import { LogoMark, MoonIcon, SunIcon } from './components/icons';
import { useDollarType } from './hooks/useDollarType';
import { useTheme } from './hooks/useTheme';
import { formatLongDate } from './utils';

const TABS = [
  { id: 'current', label: 'Cotizaciones' },
  { id: 'average', label: 'Histórico' },
  { id: 'convert', label: 'Conversor' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('current');
  const [dollarType, setDollarType] = useDollarType();
  const { theme, toggle: toggleTheme } = useTheme();
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({ current: null, average: null, convert: null });
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const baseId = useId();

  // Slide the tab indicator under the active tab (direct DOM write: no extra render).
  useLayoutEffect(() => {
    const place = () => {
      const tab = tabRefs.current[activeTab];
      const indicator = indicatorRef.current;
      if (!tab || !indicator) return;
      indicator.style.width = `${tab.offsetWidth}px`;
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(place);
    const list = tabRefs.current[activeTab]?.parentElement;
    if (list) ro.observe(list);
    return () => ro.disconnect();
  }, [activeTab]);

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.findIndex((t) => t.id === activeTab);
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next === null) return;
    e.preventDefault();
    const id = TABS[next].id;
    setActiveTab(id);
    tabRefs.current[id]?.focus();
  };

  const today = formatLongDate(new Date());

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <LogoMark />
          <div>
            <h1 className="brand__name">Dólar API</h1>
            <p className="brand__tagline">
              Cotizaciones en Argentina<span className="brand__sep"> · </span>
              <span className="brand__date capitalize">{today}</span>
            </p>
          </div>
        </div>
        <div className="app-header__actions">
          <DollarTypeSelect value={dollarType} onChange={setDollarType} />
          <button
            type="button"
            className="icon-button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'}
            title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="Secciones">
        <span className="tabs__indicator" ref={indicatorRef} aria-hidden="true" />
        {TABS.map((tab) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`${baseId}-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={onTabKeyDown}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <main
        key={activeTab}
        className="content"
        role="tabpanel"
        id={`${baseId}-panel-${activeTab}`}
        aria-labelledby={`${baseId}-tab-${activeTab}`}
      >
        {activeTab === 'current' && <CurrentRates selected={dollarType} onSelect={setDollarType} />}
        {activeTab === 'average' && <HistoricalAverage dollarType={dollarType} />}
        {activeTab === 'convert' && <CurrencyConverter dollarType={dollarType} />}
      </main>
    </div>
  );
}

export default App;
