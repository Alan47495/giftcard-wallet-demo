const TABS = [
  { id: 'cards', label: '卡片', icon: '🎁' },
  { id: 'stats', label: '統計', icon: '📊' },
  { id: 'settings', label: '設定', icon: '⚙️' },
];

export function TabBar({ current }: { current: string }) {
  return (
    <nav className="tabbar">
      {TABS.map((t) => (
        <a key={t.id} href={`#/${t.id}`} className={`tab${current === t.id ? ' active' : ''}`}>
          <span className="tab-icon">{t.icon}</span>
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
