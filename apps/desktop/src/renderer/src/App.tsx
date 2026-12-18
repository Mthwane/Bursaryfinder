import { useCallback, useEffect, useState } from 'react';
import type {
  ActivityLogEntry,
  ApiUsageSummary,
  AppHealthInfo,
  AppSettings,
  NavTabId,
  SearchTerm,
  SecretStatus,
  Source,
} from '@bursaryfinder/shared';
import { TabPlaceholder } from './components/TabPlaceholder';
import { ActivityLogPage } from './pages/ActivityLogPage';
import { CredentialsPage } from './pages/CredentialsPage';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SourcesPage } from './pages/SourcesPage';

const NAV_TABS: Array<{ id: NavTabId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'search', label: 'Search' },
  { id: 'saved', label: 'Saved' },
  { id: 'sources', label: 'Sources' },
  { id: 'credentials', label: 'Credentials' },
  { id: 'documents', label: 'Documents' },
  { id: 'sync', label: 'Sync' },
  { id: 'settings', label: 'Settings' },
  { id: 'activity', label: 'Activity log' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('home');
  const [health, setHealth] = useState<AppHealthInfo | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [searchTerms, setSearchTerms] = useState<SearchTerm[]>([]);
  const [secrets, setSecrets] = useState<SecretStatus[]>([]);
  const [usage, setUsage] = useState<ApiUsageSummary | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [
        healthInfo,
        sourceList,
        termList,
        secretStatuses,
        monthlyUsage,
        appSettings,
        activityEntries,
      ] = await Promise.all([
        window.bursaryApi.getAppHealth(),
        window.bursaryApi.listSources(),
        window.bursaryApi.listSearchTerms(),
        window.bursaryApi.listSecretStatuses(),
        window.bursaryApi.getMonthlyUsage(),
        window.bursaryApi.getSettings(),
        window.bursaryApi.listActivityLogs(100),
      ]);
      setHealth(healthInfo);
      setSources(sourceList);
      setSearchTerms(termList);
      setSecrets(secretStatuses);
      setUsage(monthlyUsage);
      setSettings(appSettings);
      setLogs(activityEntries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load desktop state');
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const currentTabLabel = NAV_TABS.find((t) => t.id === activeTab)?.label ?? 'Home';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>BursaryFinder</h1>
          <p>Local-first SA bursary tracker</p>
        </div>
        <nav className="nav-list" aria-label="Main navigation">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`nav-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => {
                setError(null);
                setActiveTab(tab.id);
              }}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h2 className="topbar-title">{currentTabLabel}</h2>
          <div className="topbar-meta">
            <span className="badge">
              {settings?.defaultCity ?? 'Durban'}, {settings?.defaultProvince ?? 'KwaZulu-Natal'}
            </span>
            <span className="badge badge-accent">
              Tavily: {usage?.tavilyCreditsUsed ?? 0}/
              {settings?.budget.tavilyMonthlyCreditLimit ?? 1000} credits
            </span>
            <span className="badge badge-success">
              Spend: R{(usage?.totalCostZar ?? 0).toFixed(2)} / R
              {(settings?.budget.monthlyCapZar ?? 50).toFixed(2)}
            </span>
          </div>
        </header>

        <main className="content">
          {error && (
            <div className="alert alert-error row-between">
              <span>{error}</span>
              <button type="button" className="btn" onClick={() => setError(null)}>
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'home' && (
            <HomePage
              health={health}
              sources={sources}
              searchTerms={searchTerms}
              usage={usage}
              settings={settings}
              secrets={secrets}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'search' && (
            <SearchPage terms={searchTerms} onRefresh={loadAll} onError={setError} />
          )}

          {activeTab === 'saved' && (
            <TabPlaceholder
              title="Saved Bursaries & Applications"
              phase="Coming in Week 3"
              description="Track statuses (New, Saved, Applying, Applied, Accepted, Rejected, Expired), per-bursary checklists, Quick Reply email drafts, and local motivation letter drafts."
            />
          )}

          {activeTab === 'sources' && (
            <SourcesPage sources={sources} onRefresh={loadAll} onError={setError} />
          )}

          {activeTab === 'credentials' && (
            <CredentialsPage
              health={health}
              secrets={secrets}
              onRefresh={loadAll}
              onError={setError}
            />
          )}

          {activeTab === 'documents' && (
            <TabPlaceholder
              title="Documents Vault"
              phase="Coming in Phase 2C"
              description="Track your ID copy, transcripts, proof of residence, and income proof locally on desktop with expiry reminders. Documents never sync or leave your PC."
            />
          )}

          {activeTab === 'sync' && (
            <TabPlaceholder
              title="Phone LAN Sync"
              phase="Coming in Phase 2D / 2E"
              description="Pair your future Android Capacitor app via QR code over your home Wi-Fi to sync sources, bursaries, statuses, and checklists without passwords or documents."
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage settings={settings} onRefresh={loadAll} onError={setError} />
          )}

          {activeTab === 'activity' && (
            <ActivityLogPage logs={logs} onRefresh={loadAll} />
          )}
        </main>
      </div>
    </div>
  );
}
