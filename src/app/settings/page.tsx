import { PortalHeader } from '@/components/portal-header'
import { SceneManager } from '@/components/scene-manager'
import { portalService } from '@/lib/portal'

export default function SettingsPage() {
  const home = portalService.getHomeData()
  return <main className="portal-shell settings-page"><PortalHeader /><header><p>PORTAL SETTINGS</p><h1>场景设置</h1></header><SceneManager scenes={[...home.work, ...home.life]} /></main>
}
