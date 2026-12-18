import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { Source, SourcePackExport, SourceType } from '@bursaryfinder/shared';

interface SourcesPageProps {
  sources: Source[];
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
}

const SOURCE_TYPES: SourceType[] = ['static', 'rss', 'dynamic', 'pdf', 'manual'];

export function SourcesPage({ sources, onRefresh, onError }: SourcesPageProps) {
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('static');
  const [requiresLogin, setRequiresLogin] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editType, setEditType] = useState<SourceType>('static');
  const [packMessage, setPackMessage] = useState<string | null>(null);

  async function handleAddSource(event: FormEvent): Promise<void> {
    event.preventDefault();
    try {
      await window.bursaryApi.createSource({
        name,
        baseUrl,
        sourceType,
        requiresLogin,
      });
      setName('');
      setBaseUrl('');
      setRequiresLogin(false);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add source');
    }
  }

  function startEdit(source: Source): void {
    setEditingId(source.id);
    setEditName(source.name);
    setEditUrl(source.baseUrl);
    setEditType(source.sourceType);
  }

  async function handleSaveEdit(id: string): Promise<void> {
    try {
      await window.bursaryApi.updateSource({
        id,
        name: editName,
        baseUrl: editUrl,
        sourceType: editType,
      });
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update source');
    }
  }

  async function handleToggleEnabled(source: Source): Promise<void> {
    try {
      await window.bursaryApi.updateSource({ id: source.id, enabled: !source.enabled });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to toggle source');
    }
  }

  async function handleDelete(id: string): Promise<void> {
    try {
      await window.bursaryApi.deleteSource(id);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete source');
    }
  }

  async function handleExportPack(): Promise<void> {
    try {
      const pack = await window.bursaryApi.exportSourcePack();
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'bursaryfinder-sources-pack.json';
      link.click();
      URL.revokeObjectURL(url);
      setPackMessage(`Exported ${pack.sources.length} source(s) without credentials.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to export source pack');
    }
  }

  async function handleImportPack(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SourcePackExport;
      const summary = await window.bursaryApi.importSourcePack(parsed);
      setPackMessage(
        `Imported ${summary.importedCount} source(s), skipped ${summary.skippedCount} duplicate/invalid entry.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to import source pack');
    } finally {
      event.target.value = '';
    }
  }

  return (
    <div className="list">
      <div className="card">
        <div className="row-between">
          <div>
            <h3 style={{ marginBottom: 4 }}>Add a Bursary Website</h3>
            <p className="muted" style={{ margin: 0 }}>
              Add sites you want BursaryFinder to track. Scraping rules and previews arrive in Week 2/3.
            </p>
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={() => void handleExportPack()}>
              Export Source Pack
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              Import Source Pack
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportPack(e)}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </div>

        {packMessage && (
          <div className="alert alert-info" style={{ marginTop: 12 }}>
            {packMessage}
          </div>
        )}

        <form onSubmit={handleAddSource} className="form-grid" style={{ marginTop: 14 }}>
          <div className="field">
            <label>Website Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. StudyTrust Bursaries"
              required
            />
          </div>
          <div className="field">
            <label>URL (https://...)</label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://example.co.za/bursaries"
              required
            />
          </div>
          <div className="field">
            <label>Type</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as SourceType)}
            >
              {SOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label className="row" style={{ fontWeight: 500 }}>
              <input
                type="checkbox"
                checked={requiresLogin}
                onChange={(e) => setRequiresLogin(e.target.checked)}
              />
              Requires login
            </label>
            <button type="submit" className="btn btn-primary">
              Add Source
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>My Sources ({sources.length})</h3>
        {sources.length === 0 ? (
          <p className="muted">No sources added yet. Add your starter bursary websites above.</p>
        ) : (
          <div className="list">
            {sources.map((source) => (
              <div key={source.id} className="list-item">
                {editingId === source.id ? (
                  <div className="form-grid">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <input
                      type="url"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                    />
                    <select
                      value={editType}
                      onChange={(e) => setEditType(e.target.value as SourceType)}
                    >
                      {SOURCE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void handleSaveEdit(source.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="row-between">
                    <div>
                      <div className="row">
                        <strong>{source.name}</strong>
                        <span className="badge">{source.sourceType.toUpperCase()}</span>
                        <span
                          className={`badge ${
                            source.enabled ? 'badge-success' : 'badge-warn'
                          }`}
                        >
                          {source.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                        {source.requiresLogin && <span className="badge badge-warn">Login</span>}
                      </div>
                      <div className="muted mono" style={{ marginTop: 4 }}>
                        {source.baseUrl}
                      </div>
                    </div>
                    <div className="row">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void window.bursaryApi.openExternalUrl(source.baseUrl)}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => startEdit(source)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void handleToggleEnabled(source)}
                      >
                        {source.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => void handleDelete(source.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
