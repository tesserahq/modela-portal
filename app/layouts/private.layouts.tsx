import { useRequestInfo } from '@/hooks/useRequestInfo'
import { ROUTE_PATH as THEME_PATH } from '@/routes/resources/update-theme'
import { SITE_CONFIG } from '@/utils/config/site.config'
import {
  BrainCog,
  ChartBar,
  CloudCog,
  Database,
  Gauge,
  History,
  KeyRound,
  MessageCircle,
  PackageCheck,
  Server,
} from 'lucide-react'
import { Outlet, useLocation, useNavigate, useParams, useSubmit } from 'react-router'
import { Layout, MainItemProps } from 'tessera-ui'

export default function PrivateLayout() {
  const requestInfo = useRequestInfo()
  const submit = useSubmit()
  const params = useParams()
  const navigate = useNavigate()
  const isEditPage = useLocation().pathname.includes('edit')
  const shouldCollapseSidebar =
    (Boolean(params['modelConfigID']) ||
      Boolean(params['promptID']) ||
      Boolean(params['credentialID']) ||
      Boolean(params['completionID']) ||
      Boolean(params['knowledgeDocumentID']) ||
      Boolean(params['mcpServerID'])) &&
    !isEditPage

  const onSetTheme = (theme: string) => {
    submit(
      { theme },
      {
        method: 'POST',
        action: THEME_PATH,
        navigate: false,
        fetcherKey: 'theme-fetcher',
      }
    )
  }

  const menuItems: MainItemProps[] = [
    {
      title: 'Analytics',
      path: `/analytics`,
      icon: ChartBar,
    },
    {
      title: 'Usage Limits',
      path: `/usage-limits`,
      icon: Gauge,
    },
    {
      title: 'System Prompts',
      path: `/system-prompts`,
      icon: CloudCog,
    },
    {
      title: 'Credentials',
      path: `/credentials`,
      icon: KeyRound,
    },
    {
      title: 'MCP Servers',
      path: `/mcp-servers`,
      icon: Server,
    },
    {
      title: 'Knowledge Documents',
      path: `/knowledge-documents`,
      icon: Database,
    },
    {
      title: 'Model Configs',
      path: `/model-configs`,
      icon: BrainCog,
    },
    {
      title: 'Completions',
      path: `/completions`,
      icon: PackageCheck,
    },
    {
      title: 'Model Catalog Changes',
      path: `/model-catalog-changes`,
      icon: History,
    },
    {
      title: 'Chat',
      path: `/chat`,
      icon: MessageCircle,
    },
  ]

  return (
    <Layout.Main menuItems={menuItems} collapseSidebar={shouldCollapseSidebar}>
      <Layout.Header
        actionLogout={() => navigate('/logout')}
        actionProfile={() => {}}
        defaultLogo="/images/logo.png"
        onSetTheme={(theme) => onSetTheme(theme)}
        selectedTheme={requestInfo.userPrefs.theme || 'system'}
        title={SITE_CONFIG.siteTitle}
      />
      <Outlet />
    </Layout.Main>
  )
}
