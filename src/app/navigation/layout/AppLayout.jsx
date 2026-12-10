
export default function AppLayout({
  sidebar,
  section,
  children,
}) {
  return (
    <div className="app-layout">
      {sidebar}

      <main className="main-area">
        <header className="top-header">
          <div>
            <p className="eyebrow">
              YOUR PERSONAL DASHBOARD
            </p>
            <h1>{section}</h1>
          </div>
        </header>

        {children}
      </main>
    </div>
  )
}
