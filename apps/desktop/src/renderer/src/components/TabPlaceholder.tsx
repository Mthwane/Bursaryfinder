interface TabPlaceholderProps {
  title: string;
  phase: string;
  description: string;
}

export function TabPlaceholder({ title, phase, description }: TabPlaceholderProps) {
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        <span className="badge badge-accent">{phase}</span>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {description}
      </p>
    </div>
  );
}
