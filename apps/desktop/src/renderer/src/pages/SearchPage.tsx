import { useState, type FormEvent } from 'react';
import type {
  SearchTerm,
  SearchTermCategory,
  TavilySearchResponse,
} from '@bursaryfinder/shared';

interface SearchPageProps {
  terms: SearchTerm[];
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
}

const CATEGORIES: SearchTermCategory[] = ['general', 'field', 'level', 'location', 'year'];

export function SearchPage({ terms, onRefresh, onError }: SearchPageProps) {
  const [query, setQuery] = useState('IT bursary Durban 2027');
  const [searching, setSearching] = useState(false);
  const [searchResponse, setSearchResponse] = useState<TavilySearchResponse | null>(null);

  const [newTerm, setNewTerm] = useState('');
  const [newCategory, setNewCategory] = useState<SearchTermCategory>('field');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  async function handleRunSearch(event: FormEvent): Promise<void> {
    event.preventDefault();
    setSearching(true);
    try {
      const result = await window.bursaryApi.runTestSearch({ query, maxResults: 5 });
      setSearchResponse(result);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  }

  async function handleAddTerm(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!newTerm.trim()) {
      return;
    }
    try {
      await window.bursaryApi.createSearchTerm({
        term: newTerm.trim(),
        category: newCategory,
      });
      setNewTerm('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add search term');
    }
  }

  async function handleToggleTerm(term: SearchTerm): Promise<void> {
    try {
      await window.bursaryApi.updateSearchTerm({
        id: term.id,
        enabled: !term.enabled,
      });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update search term');
    }
  }

  async function handleSaveEdit(term: SearchTerm): Promise<void> {
    if (!editingText.trim()) {
      return;
    }
    try {
      await window.bursaryApi.updateSearchTerm({
        id: term.id,
        term: editingText.trim(),
      });
      setEditingId(null);
      setEditingText('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save search term');
    }
  }

  async function handleDeleteTerm(id: string): Promise<void> {
    try {
      await window.bursaryApi.deleteSearchTerm(id);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete search term');
    }
  }

  async function handleRestoreStarters(): Promise<void> {
    try {
      await window.bursaryApi.restoreStarterSearchTerms();
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not restore starter terms');
    }
  }

  return (
    <div className="list">
      <div className="card">
        <h3>Whole-Web Search Test (Tavily API)</h3>
        <p className="muted">
          Tests your encrypted Tavily key with caching and monthly budget enforcement. Results from
          open-web search are marked <strong>Unverified</strong>.
        </p>
        <form onSubmit={handleRunSearch} className="row" style={{ marginTop: 12 }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. engineering bursary Durban 2027"
            style={{ flex: 1, minWidth: 260 }}
          />
          <button type="submit" className="btn btn-primary" disabled={searching}>
            {searching ? 'Searching...' : 'Run Search'}
          </button>
        </form>

        {searchResponse && (
          <div className="list" style={{ marginTop: 16 }}>
            <div className="row-between">
              <strong>
                {searchResponse.results.length} result(s) for &ldquo;{searchResponse.query}&rdquo;
              </strong>
              <span className={`badge ${searchResponse.fromCache ? 'badge-success' : 'badge-accent'}`}>
                {searchResponse.fromCache
                  ? 'Served from cache (0 credits)'
                  : `${searchResponse.creditsUsed} credit used`}
              </span>
            </div>
            {searchResponse.results.map((item) => (
              <div key={item.url} className="list-item">
                <div className="row-between">
                  <strong>{item.title}</strong>
                  <span className="badge badge-warn">Unverified</span>
                </div>
                <p className="muted" style={{ margin: '6px 0' }}>
                  {item.content}
                </p>
                <div className="row-between">
                  <span className="muted mono">{item.url}</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void window.bursaryApi.openExternalUrl(item.url)}
                  >
                    Open Source Link
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row-between">
          <div>
            <h3 style={{ marginBottom: 4 }}>Saved Search Terms</h3>
            <p className="muted" style={{ margin: 0 }}>
              Stored in SQLite (never hardcoded). Your edits and deletions are always preserved.
            </p>
          </div>
          <button type="button" className="btn" onClick={() => void handleRestoreStarters()}>
            Restore Missing Starters
          </button>
        </div>

        <form onSubmit={handleAddTerm} className="row" style={{ marginTop: 14 }}>
          <input
            type="text"
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            placeholder="Add new search term (e.g. data science bursary KZN)"
            style={{ flex: 1, minWidth: 240 }}
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as SearchTermCategory)}
            style={{ width: 140 }}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Add Term
          </button>
        </form>

        <div className="list" style={{ marginTop: 14 }}>
          {terms.map((term) => (
            <div key={term.id} className="list-item row-between">
              <div className="row" style={{ flex: 1 }}>
                {editingId === term.id ? (
                  <>
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      style={{ maxWidth: 320 }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void handleSaveEdit(term)}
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
                  </>
                ) : (
                  <>
                    <strong style={{ opacity: term.enabled ? 1 : 0.5 }}>{term.term}</strong>
                    <span className="badge">{term.category}</span>
                    {!term.enabled && <span className="badge badge-warn">Disabled</span>}
                  </>
                )}
              </div>

              {editingId !== term.id && (
                <div className="row">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setQuery(term.term)}
                  >
                    Use in Test
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setEditingId(term.id);
                      setEditingText(term.term);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void handleToggleTerm(term)}
                  >
                    {term.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void handleDeleteTerm(term.id)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
