import { render, screen } from '@testing-library/react'
import { metadata } from '@/app/layout'
import { PortalHome } from '@/components/portal-home'
import type { HomeData } from '@/services/portal-service'

const scene = (overrides: Partial<HomeData['work'][number]>): HomeData['work'][number] => ({
  slug: 'resume-screening',
  space: 'work',
  name: '简历筛选',
  subtitle: 'RESUME SCREENING',
  description: '进入招聘筛选工作台。',
  icon: 'briefcase',
  accent: '#819fff',
  sortOrder: 10,
  enabled: true,
  path: '/scenes/resume-screening',
  builtIn: true,
  ...overrides,
})

const fixtures: HomeData = {
  work: [scene({})],
  life: [
    scene({ slug: 'second-brain', space: 'life', name: '我的第二大脑', subtitle: 'SECOND BRAIN', path: '/spaces/second-brain' }),
    scene({ slug: 'reading', space: 'life', name: '读书', subtitle: 'READING', path: '/scenes/reading' }),
    scene({ slug: 'fitness', space: 'life', name: '健身', subtitle: 'FITNESS', path: '/scenes/fitness' }),
  ],
  focus: null,
  recent: [],
}

it('renders the approved portal sections and honest scene entries', () => {
  render(<PortalHome data={fixtures} />)

  expect(screen.getAllByRole('heading', { name: '工作空间' })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { name: '生活空间' })).toHaveLength(1)
  for (const name of ['简历筛选', '我的第二大脑', '读书', '健身']) {
    expect(screen.getByRole('link', { name: `进入场景：${name}` })).toBeInTheDocument()
  }
  expect(screen.getByRole('link', { name: '搜索场景' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '设置' })).toHaveAttribute('href', '/settings')
  expect(screen.queryByText(/128 条知识|正在读 3 本|本周 3 次/)).not.toBeInTheDocument()
})

it('shows an honest empty state when there are no recent visits', () => {
  render(<PortalHome data={fixtures} />)
  expect(screen.getByText('还没有最近访问的场景')).toBeInTheDocument()
})

it('marks only Second Brain as the first independent space and uses its dedicated CTA', () => {
  render(<PortalHome data={fixtures} spaceStatuses={{ 'second-brain': 'offline' }} />)

  const secondBrain = screen.getByRole('link', { name: '进入场景：我的第二大脑' })
  expect(secondBrain).toHaveAttribute('href', '/spaces/second-brain')
  expect(secondBrain).toHaveTextContent('首个建设空间 · 独立应用')
  expect(secondBrain).toHaveTextContent('进入第二大脑')
  expect(screen.getByRole('link', { name: '进入场景：读书' })).toHaveTextContent('进入场景')
  expect(screen.getAllByText('首个建设空间 · 独立应用')).toHaveLength(1)
})

it('renders an empty focus without progress semantics or a progress fill', () => {
  const { container } = render(<PortalHome data={fixtures} />)
  expect(screen.getByTestId('focus-accent')).toHaveAttribute('data-state', 'empty')
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(container.querySelector('.focus-card__fill')).not.toBeInTheDocument()
})

it('keeps the shared portal skeleton when home data cannot be read', () => {
  render(<PortalHome error="门户数据暂时无法读取" />)
  expect(screen.getByRole('alert')).toHaveTextContent('门户数据暂时无法读取')
  expect(screen.getByRole('link', { name: '返回门户首页' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '工作空间' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '生活空间' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument()
})

it('names the portal in metadata', () => {
  expect(metadata.title).toBe('NEBULA · 我的门户')
})
