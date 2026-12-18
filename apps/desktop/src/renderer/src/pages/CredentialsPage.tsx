import { useState, type FormEvent } from 'react';
import type { AppHealthInfo, SecretStatus } from '@bursaryfinder/shared';

interface CredentialsPageProps {
  health: AppHealthInfo | null;
  secrets: SecretStatus[];
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
}

export function CredentialsPage({
  health,
  secrets,
  onRefresh,
  onError,
}: CredentialsPageProps) {
  const [tavilyKey, setTavilyKey] = useState('');
  const [aiKey, setAiKey] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const tavilyStatus = secrets.find((s) => s.secretKey === 'api:tavily');
  const aiStatus = secrets.find((s) => s.secretKey === 'api:ai');

  async function handleSaveSecret(
    event: FormEvent,
    secretKey: string,
    value: string,
    clearFn: () => void
  ): Promise<void> {
    event.preventDefault();
    if (!value.trim()) {
      return;
    }
    try {
      await window.bursaryApi.saveSecret({
        secretKey,
        plaintextValue: value.trim(),
      });
      clearFn();
      setStatusMessage(`Encrypted and saved ${secretKey} via Electron safeStorage.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save encrypted key');
    }
  }

  async function handleDeleteSecret(secretKey: string): Promise<void> {
    try {
      await window.bursaryApi.deleteSecret(secretKey);
      setStatusMessage(`Removed ${secretKey}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete secret');
    }
  }

  return (
    <div className="list">
      <div className="card">
        <h3>Encrypted Secret Storage</h3>
        <p className="muted">
          Keys and passwords are encrypted locally using Electron{' '}
          <code>safeStorage</code> (Windows DPAPI). Plaintext values are never written to logs,
          source packs, or phone sync.
        </p>
        <span
          className={`badge ${
            health?.safeStorageAvailable ? 'badge-success' : 'badge-danger'
          }`}
        >
          {health?.safeStorageAvailable
            ? 'Windows Encryption Ready'
            : 'Encryption Unavailable on This OS Session'}
        </span>
        {statusMessage && (
          <div className="alert alert-info" style={{ marginTop: 12 }}>
            {statusMessage}
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Tavily Search API Key</h3>
          <p className="muted">
            Free Researcher plan gives 1,000 credits/month with no card required.
          </p>
          <div style={{ marginBottom: 10 }}>
            <span className={`badge ${tavilyStatus ? 'badge-success' : 'badge-warn'}`}>
              {tavilyStatus
                ? `Configured (${tavilyStatus.labelHint ?? 'encrypted'})`
                : 'Not configured'}
            </span>
          </div>
          <form
            onSubmit={(e) => void handleSaveSecret(e, 'api:tavily', tavilyKey, () => setTavilyKey(''))}
            className="list"
          >
            <input
              type="password"
              value={tavilyKey}
              onChange={(e) => setTavilyKey(e.target.value)}
              placeholder="tvly-..."
              autoComplete="off"
            />
            <div className="row">
              <button type="submit" className="btn btn-primary">
                Save Encrypted Key
              </button>
              {tavilyStatus && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDeleteSecret('api:tavily')}
                >
                  Remove
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Optional AI API Key (Week 2+)</h3>
          <p className="muted">
            Used only when enabled in Settings and only for public bursary fields that rules could
            not extract.
          </p>
          <div style={{ marginBottom: 10 }}>
            <span className={`badge ${aiStatus ? 'badge-success' : ''}`}>
              {aiStatus ? `Configured (${aiStatus.labelHint ?? 'encrypted'})` : 'Not configured'}
            </span>
          </div>
          <form
            onSubmit={(e) => void handleSaveSecret(e, 'api:ai', aiKey, () => setAiKey(''))}
            className="list"
          >
            <input
              type="password"
              value={aiKey}
              onChange={(e) => setAiKey(e.target.value)}
              placeholder="Optional Gemini / AI key..."
              autoComplete="off"
            />
            <div className="row">
              <button type="submit" className="btn btn-primary">
                Save Encrypted Key
              </button>
              {aiStatus && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDeleteSecret('api:ai')}
                >
                  Remove
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
