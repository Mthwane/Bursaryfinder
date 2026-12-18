import { useEffect, useState, type FormEvent } from 'react';
import { SA_PROVINCES, type AppSettings } from '@bursaryfinder/shared';

interface SettingsPageProps {
  settings: AppSettings | null;
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
}

export function SettingsPage({ settings, onRefresh, onError }: SettingsPageProps) {
  const [province, setProvince] = useState('KwaZulu-Natal');
  const [city, setCity] = useState('Durban');
  const [includeNational, setIncludeNational] = useState(true);
  const [monthlyCapZar, setMonthlyCapZar] = useState(50);
  const [tavilyCreditLimit, setTavilyCreditLimit] = useState(1000);
  const [freeTierOnly, setFreeTierOnly] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) {
      return;
    }
    setProvince(settings.defaultProvince);
    setCity(settings.defaultCity);
    setIncludeNational(settings.includeNational);
    setMonthlyCapZar(settings.budget.monthlyCapZar);
    setTavilyCreditLimit(settings.budget.tavilyMonthlyCreditLimit);
    setFreeTierOnly(settings.budget.freeTierOnlyMode);
    setAiEnabled(settings.aiExtractionEnabled);
  }, [settings]);

  async function handleSave(event: FormEvent): Promise<void> {
    event.preventDefault();
    try {
      await window.bursaryApi.updateSettings({
        defaultProvince: province,
        defaultCity: city.trim() || 'Durban',
        includeNational,
        aiExtractionEnabled: aiEnabled,
        budget: {
          monthlyCapZar: Math.max(0, Number(monthlyCapZar)),
          zarPerUsd: settings?.budget.zarPerUsd ?? 18.5,
          tavilyMonthlyCreditLimit: Math.max(0, Math.floor(Number(tavilyCreditLimit))),
          freeTierOnlyMode: freeTierOnly,
        },
      });
      await window.bursaryApi.updateUserProfile({
        defaultProvince: province,
        defaultCity: city.trim() || 'Durban',
        includeNational,
      });
      setSavedNotice('Settings saved to local SQLite database.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update settings');
    }
  }

  return (
    <form onSubmit={handleSave} className="list">
      <div className="card">
        <h3>Location & Default Profile Area</h3>
        <div className="form-grid" style={{ marginTop: 10 }}>
          <div className="field">
            <label>Default Province</label>
            <select value={province} onChange={(e) => setProvince(e.target.value)}>
              {SA_PROVINCES.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Default City / Metro</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label className="row" style={{ fontWeight: 500 }}>
              <input
                type="checkbox"
                checked={includeNational}
                onChange={(e) => setIncludeNational(e.target.checked)}
              />
              Include national bursaries open to local students
            </label>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Budget Caps & AI Rules</h3>
        <div className="form-grid" style={{ marginTop: 10 }}>
          <div className="field">
            <label>Monthly Paid API Cap (ZAR)</label>
            <input
              type="number"
              min={0}
              step={5}
              value={monthlyCapZar}
              onChange={(e) => setMonthlyCapZar(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label>Tavily Monthly Credit Cap</label>
            <input
              type="number"
              min={0}
              step={50}
              value={tavilyCreditLimit}
              onChange={(e) => setTavilyCreditLimit(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="list" style={{ marginTop: 12 }}>
          <label className="row">
            <input
              type="checkbox"
              checked={freeTierOnly}
              onChange={(e) => setFreeTierOnly(e.target.checked)}
            />
            <span>Strictly block paid AI calls (Free-tier-only lock)</span>
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
            />
            <span>
              Enable AI fallback for unread public bursary fields (Week 2+; never sends documents
              or credentials)
            </span>
          </label>
        </div>

        {savedNotice && (
          <div className="alert alert-info" style={{ marginTop: 12 }}>
            {savedNotice}
          </div>
        )}

        <div style={{ marginTop: 14 }}>
          <button type="submit" className="btn btn-primary">
            Save Settings
          </button>
        </div>
      </div>
    </form>
  );
}
