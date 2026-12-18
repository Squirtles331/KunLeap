type PageStyle = { navigationBarTitleText?: string }
type PathEntry = { path: string; style?: PageStyle; middleware?: string[] }
type RouteGroup = { root: string; pages: PathEntry[] }
type TabEntry = { pagePath: string; text?: string; iconPath?: string; selectedIconPath?: string }
type TabOptions = { list: TabEntry[] }
export type RouteConfig = {
  pages: PathEntry[]
  subPackages?: RouteGroup[]
  subpackages?: RouteGroup[]
  tabBar?: TabOptions
}
export type RouteEntry = {
  path: string
  title: string
  group: string
  tab: boolean
  middleware: string[]
}

// 工具和页面都读取同一份注册信息。中间件标记不代表用户已获授权。
export function describeRoutes(config: RouteConfig): RouteEntry[] {
  const entries: RouteEntry[] = []
  const tabs = config.tabBar?.list ?? []
  const append = (item: PathEntry, group: string): void => {
    const path = group.length === 0 ? item.path : group + '/' + item.path
    const tab = tabs.find(value => value.pagePath === path)
    const title = tab?.text ?? item.style?.navigationBarTitleText ?? path.slice(path.lastIndexOf('/') + 1)
    entries.push({ path: '/' + path, title, group, tab: tab != null, middleware: item.middleware ?? [] })
  }
  config.pages.forEach(item => { append(item, '') })
  const groups = config.subPackages ?? config.subpackages ?? []
  groups.forEach(group => {
    group.pages.forEach(item => { append(item, group.root.replace(/\/$/, '')) })
  })
  return entries
}
