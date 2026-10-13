export type TabItem = { id: string; label: string };

// Hash links: the URL is the router, so no click handler is needed.
export function Tabs({ items, active }: { items: readonly TabItem[]; active: string }) {
  return (
    <nav className="tabs">
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          className="tab"
          aria-current={item.id === active ? 'page' : undefined}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}
