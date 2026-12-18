import type {
  ApiUsageSummary,
  AppHealthInfo,
  AppSettings,
  NavTabId,
  SearchTerm,
  SecretStatus,
  Source,
} from '@bursaryfinder/shared';

interface HomePageProps {
  health: AppHealthInfo | null;
  sources: Source[];
  searchTerms: SearchTerm[];
  usage: ApiUsageSummary | null;
  settings: AppSettings | null;
  secrets: SecretStatus[];
  onNavigate: (tab: NavTabId) => void;
}

export function HomePage({
  health,
  sources,
  searchTerms,
  usage,
  settings,
  secrets,
  onNavigate,
}: HomePageProps) {
  const tavilyConfigured = secrets.some((s) => s.secretKey === 'api:tavily' && s.configured);
  const enabledSources = sources.filter((s) => s.enabled).length;
  const enabledTerms = searchTerms.filter((t) => t.enabled).length;
  const tavilyLimit = settings?.budget.tavilyMonthlyCreditLimit ?? 1000;
  const tavilyUsed = usage?.tavilyCreditsUsed ?? 0;

  return (
    <div className="list">
      <div className="grid-2">
        <div className="card">
          <h3>Getting Started (Week 1)</h3>
          <p className="muted">
            Local-first setup for{' '}
            <strong>
              {settings?.defaultCity ?? 'Durban'}, {settings?.defaultProvince ?? 'KwaZulu-Natal'}
            </strong>
            {settings?.includeNational ? ' (+ National bursaries)' : ''}.
          </p>
          <div className="row" style={{ marginTop: 12 }}>
            <span className={`badge ${tavilyConfigured ? 'badge-success' : 'badge-warn'}`}>
              {tavilyConfigured ? 'Tavily Key Encrypted' : 'Tavily Key Needed'}
            </span>
            <span className="badge badge-accent">{enabledSources} Active Source(s)</span>
            <span className="badge">{enabledTerms} Active Search Term(s)</span>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn btn-primary" onClick={() => onNavigate('credentials')}>
              {tavilyConfigured ? 'Manage Credentials' : 'Add Tavily API Key'}
            </button>
            <button className="btn" onClick={() => onNavigate('sources')}>
              Add Bursary Sources
            </button>
            <button className="btn" onClick={() => onNavigate('search')}>
              Test Web Search
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Monthly API Budget Guard</h3>
          <p className="muted">
            Hard limits protect your free-tier credits and monthly R
            {settings?.budget.monthlyCapZar ?? 50} cap.
          </p>
          <div className="list" style={{ marginTop: 10 }}>
            <div className="row-between">
              <span>Tavily Search Credits ({usage?.monthKey ?? 'current'})</span>
              <strong>
                {tavilyUsed} / {tavilyLimit}
              </strong>
            </div>
            <div className="row-between">
              <span>Paid API Spend This Month</span>
              <strong>
                R{(usage?.totalCostZar ?? 0).toFixed(2)} / R
                {(settings?.budget.monthlyCapZar ?? 50).toFixed(2)}
              </strong>
            </div>
            <div className="row-between">
              <span>Free-Tier-Only Lock</span>
              <span className="badge badge-success">
                {settings?.budget.freeTierOnlyMode ? 'On' : 'Off'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Local Environment & Security Check</h3>
        {health ? (
          <div className="list">
            <div className="row">
              <span className="badge badge-success">
                Context Isolation: {health.contextIsolated ? 'Enabled' : 'Disabled'}
              </span>
              <span className="badge badge-success">
                Node Access in UI: {window.require === undefined ? 'Blocked' : 'Exposed!'}
              </span>
              <span className={`badge ${health.safeStorageAvailable ? 'badge-success' : 'badge-warn'}`}>
                Windows safeStorage: {health.safeStorageAvailable ? 'Available' : 'Unavailable'}
              </span>
            </div>
            <p className="muted mono" style={{ margin: 0 }}>
              SQLite DB: {health.dbPath}
            </p>
            <p className="muted mono" style={{ margin: 0 }}>
              Sync Device ID: {health.deviceId}
            </p>
          </div>
        ) : (
          <p className="muted">Loading local health info...</p>
        )}
      </div>
    </div>
  );
}
