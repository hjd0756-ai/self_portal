import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="portal-shell settings-page">
      <header>
        <p>SCENE NOT FOUND</p>
        <h1>这个场景还不存在</h1>
      </header>
      <p className="empty-state">你可以返回门户，或前往设置创建和管理场景。</p>
      <Link className="manage-link" href="/settings">前往场景设置</Link>
    </main>
  )
}
