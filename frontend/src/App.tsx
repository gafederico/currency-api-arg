import { useId, useRef, useState, type KeyboardEvent } from 'react';
import './App.css';
import { CurrentRates } from './components/CurrentRates';
import { HistoricalAverage } from './components/HistoricalAverage';
import { CurrencyConverter } from './components/CurrencyConverter';
import { DollarTypeSelect } from './components/DollarTypeSelect';
import { useDollarType } from './hooks/useDollarType';

const TABS = [
  { id: 'current', label: 'Cotización hoy' },
  { id: 'average', label: 'Histórico' },
  { id: 'convert', label: 'Conversor' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('current');
  const [dollarType, setDollarType] = useDollarType();
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({ current: null, average: null, convert: null });
  const baseId = useId();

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

  return (
    <div className="container">
      <header className="app-header">
        <h1>Dólar API</h1>
        <DollarTypeSelect value={dollarType} onChange={setDollarType} />
      </header>

      <div className="tabs" role="tablist" aria-label="Secciones">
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
      </div>

      <main
        className="content"
        role="tabpanel"
        id={`${baseId}-panel-${activeTab}`}
        aria-labelledby={`${baseId}-tab-${activeTab}`}
      >
        {activeTab === 'current' && <CurrentRates selected={dollarType} />}
        {activeTab === 'average' && <HistoricalAverage dollarType={dollarType} />}
        {activeTab === 'convert' && <CurrencyConverter dollarType={dollarType} />}
      </main>
    </div>
  );
}

export default App;
