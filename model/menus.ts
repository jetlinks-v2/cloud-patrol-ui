import type { MenuFilterDefinition, MenuItem } from '@jetlinks-web-core/types/module'
import { isProjectApplicationScope } from '@jetlinks-web-core/utils/application-scope'

const isPatrolRoot = (menu: MenuItem) => menu.code === 'cloud-patrol'
const isSystemMenu = (menu: MenuItem) => menu.code === 'patrol/system' || menu.code === 'charging/basic'
const PATROL_RECORDS_COMPONENT = 'patrol/execution-records'
const patrolMenuIcons: Record<string, string> = {
  'patrol/point-management': 'EnvironmentOutlined',
  'patrol/categories': 'ApartmentOutlined',
  'patrol/points': 'EnvironmentOutlined',
  'patrol/calendar': 'CalendarOutlined',
  'patrol/base': 'ControlOutlined',
  'patrol/levels': 'OrderedListOutlined',
  'patrol/standards': 'ProfileOutlined',
  'patrol/record-management': 'FileTextOutlined',
  'patrol/records': 'FileTextOutlined',
  'patrol/statistics': 'BarChartOutlined',
  'patrol/coverage': 'DashboardOutlined',
  'patrol/system': 'SettingOutlined',
}

// 已保存的旧菜单同样使用业务语义图标；只调整展示，不修改菜单身份和授权。
const usePatrolMenuIcons = (menu: MenuItem): MenuItem => ({
  ...menu,
  ...(patrolMenuIcons[menu.code] ? { icon: patrolMenuIcons[menu.code] } : {}),
  ...(menu.children ? { children: menu.children.map(usePatrolMenuIcons) } : {}),
})

const useUniquePatrolComponents = (menu: MenuItem): MenuItem => {
  const children = menu.children?.map(useUniquePatrolComponents)
  const result = menu.code === 'patrol/records'
    ? { ...menu, options: { ...menu.options, meta: { ...menu.options?.meta, componentCode: PATROL_RECORDS_COMPONENT } } }
    : menu
  return children ? { ...result, children } : result
}

// 已初始化环境可能仍下发旧预警菜单，统一移除入口，不依赖重新授权或修改 SaaS。
const removeWarningMenu = (menus: MenuItem[]): MenuItem[] => menus
  .filter(menu => menu.code !== 'patrol/warnings' && menu.id !== 'patrol-warnings')
  .map(menu => menu.children ? { ...menu, children: removeWarningMenu(menu.children) } : menu)

/** 兼容已保存的旧分组，只移动已授权分类，不补充菜单或权限。 */
const orderPatrolGroups = (menus: MenuItem[]): MenuItem[] => {
  const base = menus.find(menu => menu.code === 'patrol/base')
  const points = menus.find(menu => menu.code === 'patrol/point-management')
  if (!points) return menus
  const category = base?.children?.find(menu => menu.code === 'patrol/categories')
  const children = points.children || []
  const pointMenus = category && !children.some(menu => menu.code === category.code)
    ? [category, ...children] : [...children]
  const categoryIndex = pointMenus.findIndex(menu => menu.code === 'patrol/categories')
  const pointIndex = pointMenus.findIndex(menu => menu.code === 'patrol/points')
  if (categoryIndex >= 0 && pointIndex > categoryIndex) {
    [pointMenus[categoryIndex], pointMenus[pointIndex]] = [pointMenus[pointIndex], pointMenus[categoryIndex]]
  }
  const orderedPoints = { ...points, sortIndex: 1, children: pointMenus.map((menu, index) => ({ ...menu, sortIndex: index + 1 })) }
  if (!base) return menus.map(menu => menu === points ? orderedPoints : menu)
  const orderedBase = { ...base, sortIndex: 2, children: base.children?.filter(menu => menu.code !== 'patrol/categories') }
  const first = Math.min(menus.indexOf(base), menus.indexOf(points))
  const last = Math.max(menus.indexOf(base), menus.indexOf(points))
  return menus.map((menu, index) => index === first ? orderedPoints : index === last ? orderedBase : menu)
}

/** 公共页面仍由 property-base-ui 提供；巡更保留自己的菜单 ID 和授权节点。 */
export const createPatrolSystemMenu = (shared: MenuItem): MenuItem => ({
  ...shared,
  id: shared.code === 'charging/basic' ? 'patrol-system' : shared.id?.replace(/^charging-/, 'patrol-'),
  code: shared.code === 'charging/basic' ? 'patrol/system' : shared.code.replace(/^charging\//, 'patrol/'),
  name: shared.code === 'charging/basic' ? '系统管理' : shared.name,
  ...(shared.code === 'charging/basic' ? {
    i18nMessages: { name: { zh: '系统管理', zh_CN: '系统管理', en: 'System management', en_US: 'System management' } },
    icon: 'SettingOutlined',
    sortIndex: 99,
  } : {}),
  options: { ...shared.options, appName: 'cloud-patrol', meta: { ...shared.options?.meta, componentCode: shared.code } },
  children: shared.children?.map(createPatrolSystemMenu),
})

// 只转换已授权的公共页面别名；不从源码补菜单、按钮或数据权限。
const resolveSystemRoutes = (menu: MenuItem): MenuItem => ({
  ...menu,
  code: menu.code === 'patrol/system' ? 'charging/basic' : menu.code.replace(/^patrol\//, 'charging/'),
  children: menu.children?.map(resolveSystemRoutes),
  options: { ...menu.options, appName: undefined },
})

export const patrolMenuFilter: MenuFilterDefinition = {
  code: 'patrol-application-navigation',
  filter(menus, { applicationScope }) {
    menus = removeWarningMenu(menus)
    if (!applicationScope?.trim() || isProjectApplicationScope(applicationScope)) return menus
    if (!menus.some(menu => isPatrolRoot(menu) || menu.code.startsWith('patrol/'))) return menus

    // 项目授权树保留完整分组；独立应用提升一层，让左侧分组与右侧页签保持原布局。
    const expanded = orderPatrolGroups(menus
      .flatMap(menu => isPatrolRoot(menu) ? menu.children || [] : [menu])
      .map(useUniquePatrolComponents).map(usePatrolMenuIcons))
    const systems = expanded.filter(isSystemMenu).map(menu => ({
      ...resolveSystemRoutes(menu),
      name: '系统管理',
      icon: 'SettingOutlined',
      sortIndex: 99,
    }))
    return [...expanded.filter(menu => !isSystemMenu(menu)), ...systems]
  },
}
