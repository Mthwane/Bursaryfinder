import type { ActivityLogEntry } from '@bursaryfinder/shared';

interface ActivityLogPageProps {
  logs: ActivityLogEntry[];
  onRefresh: () => Promise<void>;
}

export function ActivityLogPage({ logs, onRefresh }: ActivityLogPageProps) {
  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>Activity Log</h3>
          <p className="muted" style={{ margin: 0 }}>
            Local audit trail of searches, source updates, and system checks. Secrets are never
            logged.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => void onRefresh()}>
          Refresh
        </button>
      </div>

      {logs.length === 0 ? (
        <p className="muted">No activity recorded yet.</p>
      ) : (
        <div className="list">
          {logs.map((entry) => (
            <div key={entry.id} className="list-item">
              <div className="row-between">
                <div className="row">
                  <span
                    className={`badge ${
                      entry.level === 'error'
                        ? 'badge-danger'
                        : entry.level === 'warn'
                          ? 'badge-warn'
                          : 'badge-accent'
                    }`}
                  >
                    {entry.level.toUpperCase()}
                  </span>
                  <span className="badge">{entry.category}</span>
                  <strong>{entry.message}</strong>
                </div>
                <span className="muted mono">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
