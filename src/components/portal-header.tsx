import Link from 'next/link'
import { SceneSearch } from './scene-search'

export function PortalHeader() {
  return (
    <header className="portal-header">
      <Link className="portal-mark" href="/" aria-label="返回门户首页">NEBULA</Link>
      <nav aria-label="门户导航">
        <SceneSearch />
        <Link className="header-link" href="/settings" aria-label="设置">设置</Link>
      </nav>
    </header>
  )
}
