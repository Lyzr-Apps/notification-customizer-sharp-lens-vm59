'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { FiMail, FiSlack, FiBell, FiSettings, FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiSend, FiLayout, FiActivity, FiMessageSquare, FiChevronRight, FiClock, FiUsers, FiMonitor, FiRefreshCw } from 'react-icons/fi'

// ============================================================
// CONSTANTS
// ============================================================

const AGENT_ID = '699328dfc1e19e61c2993dd2'

// ============================================================
// TYPES
// ============================================================

type ActiveScreen = 'dashboard' | 'rule-builder' | 'simulation' | 'assistant'

interface NotificationRule {
  id: string
  category: string
  channels: { email: boolean; slack: boolean; in_app: boolean }
  priority_threshold: 'critical' | 'high' | 'medium' | 'low'
  schedule: 'always' | 'business_hours' | 'custom'
  delivery_mode: 'instant' | 'digest' | 'batch'
  enabled: boolean
  customHours?: { start: string; end: string }
  keywords?: string[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  recommendations?: Recommendation[]
  timestamp: Date
}

interface Recommendation {
  category: string
  channels: { email: boolean; slack: boolean; in_app: boolean }
  priority_threshold: string
  schedule: string
  delivery_mode: string
  reason: string
}

interface SimulationEvent {
  id: string
  source: string
  category: string
  priority: string
  content: string
  timestamp: string
  routedTo: string[]
  matchedRule: string | null
  action: 'delivered' | 'muted' | 'digest'
}

// ============================================================
// DEFAULT DATA
// ============================================================

const defaultRules: NotificationRule[] = [
  {
    id: 'rule_1',
    category: 'HR',
    channels: { email: true, slack: false, in_app: true },
    priority_threshold: 'medium',
    schedule: 'business_hours',
    delivery_mode: 'digest',
    enabled: true,
  },
  {
    id: 'rule_2',
    category: 'IT',
    channels: { email: true, slack: true, in_app: true },
    priority_threshold: 'high',
    schedule: 'always',
    delivery_mode: 'instant',
    enabled: true,
  },
  {
    id: 'rule_3',
    category: 'Project Updates',
    channels: { email: false, slack: true, in_app: true },
    priority_threshold: 'medium',
    schedule: 'business_hours',
    delivery_mode: 'instant',
    enabled: true,
  },
  {
    id: 'rule_4',
    category: 'Security',
    channels: { email: true, slack: true, in_app: true },
    priority_threshold: 'critical',
    schedule: 'always',
    delivery_mode: 'instant',
    enabled: true,
  },
  {
    id: 'rule_5',
    category: 'Marketing',
    channels: { email: true, slack: false, in_app: false },
    priority_threshold: 'low',
    schedule: 'business_hours',
    delivery_mode: 'digest',
    enabled: false,
  },
  {
    id: 'rule_6',
    category: 'Operations',
    channels: { email: false, slack: true, in_app: true },
    priority_threshold: 'high',
    schedule: 'always',
    delivery_mode: 'instant',
    enabled: true,
  },
]

const categoryColors: Record<string, string> = {
  'HR': 'bg-blue-100 text-blue-800 border-blue-200',
  'IT': 'bg-purple-100 text-purple-800 border-purple-200',
  'Project Updates': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Security': 'bg-red-100 text-red-800 border-red-200',
  'Marketing': 'bg-pink-100 text-pink-800 border-pink-200',
  'Finance': 'bg-amber-100 text-amber-800 border-amber-200',
  'Operations': 'bg-slate-100 text-slate-800 border-slate-200',
  'Leadership': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  'Compliance': 'bg-orange-100 text-orange-800 border-orange-200',
  'Facilities': 'bg-teal-100 text-teal-800 border-teal-200',
}

const priorityColors: Record<string, string> = {
  'critical': 'bg-red-500 text-white',
  'high': 'bg-orange-500 text-white',
  'medium': 'bg-yellow-500 text-white',
  'low': 'bg-green-500 text-white',
}

const allCategories = ['HR', 'IT', 'Project Updates', 'Security', 'Marketing', 'Finance', 'Operations', 'Leadership', 'Compliance', 'Facilities']

const sampleNotifications = [
  { source: 'HR System', category: 'HR', priority: 'medium', content: 'Open enrollment period starts next week' },
  { source: 'IT Monitoring', category: 'IT', priority: 'critical', content: 'Server CPU usage at 95% - immediate attention needed' },
  { source: 'Jira', category: 'Project Updates', priority: 'high', content: 'Sprint review meeting moved to 3 PM today' },
  { source: 'Security Center', category: 'Security', priority: 'critical', content: 'Unusual login detected from new device' },
  { source: 'Marketing Hub', category: 'Marketing', priority: 'low', content: 'Weekly newsletter performance report available' },
  { source: 'Finance', category: 'Finance', priority: 'high', content: 'Expense report requires your approval' },
  { source: 'Facilities', category: 'Facilities', priority: 'low', content: 'Building maintenance scheduled for Saturday' },
  { source: 'Compliance', category: 'Compliance', priority: 'high', content: 'Annual compliance training due in 5 days' },
]

// ============================================================
// HELPER: Markdown renderer
// ============================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================
// SIDEBAR NAVIGATION
// ============================================================

function SidebarNav({
  activeScreen,
  setActiveScreen,
  setChatOpen,
}: {
  activeScreen: ActiveScreen
  setActiveScreen: (s: ActiveScreen) => void
  setChatOpen: (v: boolean) => void
}) {
  const navItems: { id: ActiveScreen; label: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <FiLayout className="w-5 h-5" />, desc: 'Overview & manage rules' },
    { id: 'rule-builder', label: 'Rule Builder', icon: <FiSettings className="w-5 h-5" />, desc: 'Create new rules' },
    { id: 'simulation', label: 'Simulation', icon: <FiActivity className="w-5 h-5" />, desc: 'Test notification routing' },
    { id: 'assistant', label: 'Assistant', icon: <FiMessageSquare className="w-5 h-5" />, desc: 'AI-powered suggestions' },
  ]

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-[250px] bg-card border-r border-border/30 flex flex-col z-40">
      <div className="p-6 border-b border-border/20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
            <FiBell className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-bold tracking-wide text-foreground">NotifyHub</h1>
            <p className="text-[11px] text-muted-foreground tracking-wider uppercase">Enterprise Edition</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setActiveScreen(item.id)
              if (item.id === 'assistant') setChatOpen(true)
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${activeScreen === item.id ? 'bg-primary text-primary-foreground shadow-md' : 'text-foreground hover:bg-secondary'}`}
          >
            {item.icon}
            <div>
              <div className="text-sm font-medium">{item.label}</div>
              <div className={`text-[11px] ${activeScreen === item.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{item.desc}</div>
            </div>
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border/20">
        <div className="bg-secondary/60 rounded-lg p-3">
          <p className="text-xs font-medium text-foreground mb-1">Agent Status</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-muted-foreground">Notification Preferences Agent</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1 font-mono">ID: {AGENT_ID.slice(0, 12)}...</p>
        </div>
      </div>
    </aside>
  )
}

// ============================================================
// TOP HEADER
// ============================================================

function TopHeader({
  activeScreen,
  chatOpen,
  setChatOpen,
  sampleData,
  setSampleData,
}: {
  activeScreen: ActiveScreen
  chatOpen: boolean
  setChatOpen: (v: boolean) => void
  sampleData: boolean
  setSampleData: (v: boolean) => void
}) {
  const screenTitles: Record<ActiveScreen, string> = {
    dashboard: 'Preferences Dashboard',
    'rule-builder': 'Rule Builder',
    simulation: 'Simulation Panel',
    assistant: 'Notification Assistant',
  }

  return (
    <header className="h-16 bg-card border-b border-border/30 flex items-center justify-between px-6">
      <div>
        <h2 className="font-serif text-lg font-semibold tracking-wide text-foreground">{screenTitles[activeScreen]}</h2>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
          <Switch id="sample-toggle" checked={sampleData} onCheckedChange={setSampleData} />
        </div>
        <Separator orientation="vertical" className="h-6" />
        <Button variant="outline" size="sm" onClick={() => setChatOpen(!chatOpen)} className="gap-2">
          <FiMessageSquare className="w-4 h-4" />
          <span className="text-xs">Assistant</span>
        </Button>
        <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
          <FiUsers className="w-4 h-4 text-primary" />
        </div>
      </div>
    </header>
  )
}

// ============================================================
// DASHBOARD SCREEN
// ============================================================

function DashboardScreen({
  rules,
  setRules,
  onEditRule,
  onAddRule,
  searchQuery,
  setSearchQuery,
  filterCategory,
  setFilterCategory,
  filterPriority,
  setFilterPriority,
  selectedRules,
  setSelectedRules,
  lastUpdated,
  successMessage,
}: {
  rules: NotificationRule[]
  setRules: React.Dispatch<React.SetStateAction<NotificationRule[]>>
  onEditRule: (rule: NotificationRule) => void
  onAddRule: () => void
  searchQuery: string
  setSearchQuery: (s: string) => void
  filterCategory: string
  setFilterCategory: (s: string) => void
  filterPriority: string
  setFilterPriority: (s: string) => void
  selectedRules: string[]
  setSelectedRules: React.Dispatch<React.SetStateAction<string[]>>
  lastUpdated: string
  successMessage: string
}) {
  const activeCount = rules.filter(r => r.enabled).length
  const mutedCount = rules.filter(r => !r.enabled).length

  const filteredRules = rules.filter(r => {
    const matchSearch = !searchQuery || r.category.toLowerCase().includes(searchQuery.toLowerCase())
    const matchCategory = filterCategory === 'all' || r.category === filterCategory
    const matchPriority = filterPriority === 'all' || r.priority_threshold === filterPriority
    return matchSearch && matchCategory && matchPriority
  })

  const toggleRule = (id: string) => {
    setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r))
  }

  const deleteRule = (id: string) => {
    setRules(prev => prev.filter(r => r.id !== id))
    setSelectedRules(prev => prev.filter(sid => sid !== id))
  }

  const toggleSelect = (id: string) => {
    setSelectedRules(prev => prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id])
  }

  const bulkEnable = () => {
    setRules(prev => prev.map(r => selectedRules.includes(r.id) ? { ...r, enabled: true } : r))
    setSelectedRules([])
  }

  const bulkDisable = () => {
    setRules(prev => prev.map(r => selectedRules.includes(r.id) ? { ...r, enabled: false } : r))
    setSelectedRules([])
  }

  const bulkDelete = () => {
    setRules(prev => prev.filter(r => !selectedRules.includes(r.id)))
    setSelectedRules([])
  }

  return (
    <div className="p-6 space-y-6">
      {successMessage && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-2 rounded-lg text-sm">
          <FiCheck className="w-4 h-4" />
          {successMessage}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-border/30">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Active Rules</p>
                <p className="text-3xl font-serif font-bold text-foreground mt-1">{activeCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                <FiCheck className="w-6 h-6 text-green-700" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Muted Categories</p>
                <p className="text-3xl font-serif font-bold text-foreground mt-1">{mutedCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                <FiX className="w-6 h-6 text-orange-700" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Last Updated</p>
                <p className="text-lg font-serif font-semibold text-foreground mt-1">{lastUpdated}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <FiClock className="w-6 h-6 text-blue-700" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search rules..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 bg-background border-border/40" />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[160px] bg-background border-border/40">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {allCategories.map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="w-[140px] bg-background border-border/40">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={onAddRule} className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
          <FiPlus className="w-4 h-4" />
          Add Rule
        </Button>
      </div>

      {/* Bulk Actions */}
      {selectedRules.length > 0 && (
        <div className="flex items-center gap-3 bg-secondary/60 px-4 py-2 rounded-lg">
          <span className="text-sm text-foreground font-medium">{selectedRules.length} selected</span>
          <Button variant="outline" size="sm" onClick={bulkEnable} className="gap-1 text-xs">
            <FiCheck className="w-3 h-3" /> Enable
          </Button>
          <Button variant="outline" size="sm" onClick={bulkDisable} className="gap-1 text-xs">
            <FiX className="w-3 h-3" /> Disable
          </Button>
          <Button variant="outline" size="sm" onClick={bulkDelete} className="gap-1 text-xs text-red-600 hover:text-red-700">
            <FiTrash2 className="w-3 h-3" /> Delete
          </Button>
        </div>
      )}

      {/* Rules Grid */}
      {filteredRules.length === 0 ? (
        <Card className="border-border/30">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-secondary/60 flex items-center justify-center mb-4">
              <FiBell className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-foreground mb-2">No Rules Found</h3>
            <p className="text-sm text-muted-foreground mb-4">Create your first notification rule to get started.</p>
            <Button onClick={onAddRule} className="gap-2">
              <FiPlus className="w-4 h-4" /> Create Rule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRules.map(rule => (
            <Card key={rule.id} className={`border-border/30 transition-all duration-200 hover:shadow-lg ${!rule.enabled ? 'opacity-60' : ''}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Checkbox checked={selectedRules.includes(rule.id)} onCheckedChange={() => toggleSelect(rule.id)} />
                    <Badge variant="outline" className={`text-xs font-medium border ${categoryColors[rule.category] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
                      {rule.category}
                    </Badge>
                  </div>
                  <Switch checked={rule.enabled} onCheckedChange={() => toggleRule(rule.id)} />
                </div>

                {/* Channels */}
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[11px] text-muted-foreground uppercase tracking-wider mr-1">Channels</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${rule.channels.email ? 'bg-primary/15 text-primary' : 'bg-muted/50 text-muted-foreground/40'}`}>
                          <FiMail className="w-4 h-4" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent><p>Email {rule.channels.email ? 'enabled' : 'disabled'}</p></TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${rule.channels.slack ? 'bg-primary/15 text-primary' : 'bg-muted/50 text-muted-foreground/40'}`}>
                          <FiSlack className="w-4 h-4" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent><p>Slack {rule.channels.slack ? 'enabled' : 'disabled'}</p></TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${rule.channels.in_app ? 'bg-primary/15 text-primary' : 'bg-muted/50 text-muted-foreground/40'}`}>
                          <FiMonitor className="w-4 h-4" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent><p>In-App {rule.channels.in_app ? 'enabled' : 'disabled'}</p></TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>

                {/* Priority & Schedule & Delivery */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <Badge className={`text-[10px] uppercase tracking-wider ${priorityColors[rule.priority_threshold] || 'bg-gray-500 text-white'}`}>
                    {rule.priority_threshold}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wider border-border/40">
                    <FiClock className="w-3 h-3 mr-1" />
                    {rule.schedule === 'business_hours' ? 'Business Hrs' : rule.schedule === 'always' ? 'Always' : 'Custom'}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wider border-border/40">
                    {rule.delivery_mode}
                  </Badge>
                </div>

                {/* Keywords */}
                {Array.isArray(rule.keywords) && rule.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {rule.keywords.map((kw, ki) => (
                      <span key={ki} className="text-[10px] bg-secondary px-2 py-0.5 rounded-full text-secondary-foreground">{kw}</span>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-border/20">
                  <Button variant="ghost" size="sm" onClick={() => onEditRule(rule)} className="gap-1 text-xs flex-1">
                    <FiEdit2 className="w-3 h-3" /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteRule(rule.id)} className="gap-1 text-xs text-red-600 hover:text-red-700 flex-1">
                    <FiTrash2 className="w-3 h-3" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================
// RULE BUILDER SCREEN (inline on the page)
// ============================================================

function RuleBuilderScreen({
  onSave,
  editingRule,
}: {
  onSave: (rule: NotificationRule) => void
  editingRule: NotificationRule | null
}) {
  const [formData, setFormData] = useState<NotificationRule>(() =>
    editingRule || {
      id: 'rule_' + Date.now(),
      category: 'HR',
      channels: { email: true, slack: false, in_app: true },
      priority_threshold: 'medium',
      schedule: 'always',
      delivery_mode: 'instant',
      enabled: true,
      keywords: [],
      customHours: { start: '09:00', end: '17:00' },
    }
  )
  const [keywordInput, setKeywordInput] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (editingRule) {
      setFormData(editingRule)
    } else {
      setFormData({
        id: 'rule_' + Date.now(),
        category: 'HR',
        channels: { email: true, slack: false, in_app: true },
        priority_threshold: 'medium',
        schedule: 'always',
        delivery_mode: 'instant',
        enabled: true,
        keywords: [],
        customHours: { start: '09:00', end: '17:00' },
      })
    }
    setSaved(false)
  }, [editingRule])

  const addKeyword = () => {
    if (keywordInput.trim()) {
      setFormData(prev => ({
        ...prev,
        keywords: [...(prev.keywords || []), keywordInput.trim()],
      }))
      setKeywordInput('')
    }
  }

  const removeKeyword = (idx: number) => {
    setFormData(prev => ({
      ...prev,
      keywords: (prev.keywords || []).filter((_, i) => i !== idx),
    }))
  }

  const handleSave = () => {
    onSave(formData)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const priorities: ('critical' | 'high' | 'medium' | 'low')[] = ['low', 'medium', 'high', 'critical']

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <Card className="border-border/30">
        <CardHeader>
          <CardTitle className="font-serif tracking-wide">{editingRule ? 'Edit Rule' : 'Create New Rule'}</CardTitle>
          <CardDescription>Configure notification delivery preferences for a category.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {saved && (
            <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-2 rounded-lg text-sm">
              <FiCheck className="w-4 h-4" />
              Rule saved successfully!
            </div>
          )}

          {/* Category */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Category</Label>
            <Select value={formData.category} onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}>
              <SelectTrigger className="bg-background border-border/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {allCategories.map(c => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Channels */}
          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Channels</Label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'email' as const, icon: <FiMail className="w-5 h-5" />, label: 'Email' },
                { key: 'slack' as const, icon: <FiSlack className="w-5 h-5" />, label: 'Slack' },
                { key: 'in_app' as const, icon: <FiMonitor className="w-5 h-5" />, label: 'In-App' },
              ].map(ch => (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, channels: { ...prev.channels, [ch.key]: !prev.channels[ch.key] } }))}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${formData.channels[ch.key] ? 'border-primary bg-primary/10 text-primary' : 'border-border/30 bg-background text-muted-foreground hover:border-border/60'}`}
                >
                  {ch.icon}
                  <span className="text-xs font-medium">{ch.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Priority Threshold */}
          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Minimum Priority Threshold</Label>
            <div className="flex gap-2">
              {priorities.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, priority_threshold: p }))}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 ${formData.priority_threshold === p ? priorityColors[p] + ' shadow-md' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Schedule */}
          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Schedule</Label>
            <div className="flex gap-2">
              {[
                { value: 'always' as const, label: 'Always' },
                { value: 'business_hours' as const, label: 'Business Hours' },
                { value: 'custom' as const, label: 'Custom' },
              ].map(s => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, schedule: s.value }))}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-medium transition-all duration-200 ${formData.schedule === s.value ? 'bg-primary text-primary-foreground shadow-md' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {formData.schedule === 'custom' && (
              <div className="flex gap-3 mt-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-[10px] text-muted-foreground">Start</Label>
                  <Input type="time" value={formData.customHours?.start || '09:00'} onChange={(e) => setFormData(prev => ({ ...prev, customHours: { start: e.target.value, end: prev.customHours?.end || '17:00' } }))} className="bg-background" />
                </div>
                <div className="flex-1 space-y-1">
                  <Label className="text-[10px] text-muted-foreground">End</Label>
                  <Input type="time" value={formData.customHours?.end || '17:00'} onChange={(e) => setFormData(prev => ({ ...prev, customHours: { start: prev.customHours?.start || '09:00', end: e.target.value } }))} className="bg-background" />
                </div>
              </div>
            )}
          </div>

          {/* Delivery Mode */}
          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Delivery Mode</Label>
            <div className="flex gap-2">
              {[
                { value: 'instant' as const, label: 'Instant', desc: 'Deliver immediately' },
                { value: 'digest' as const, label: 'Digest', desc: 'Daily summary' },
                { value: 'batch' as const, label: 'Batch', desc: 'Every few hours' },
              ].map(d => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, delivery_mode: d.value }))}
                  className={`flex-1 py-3 px-3 rounded-lg transition-all duration-200 text-center ${formData.delivery_mode === d.value ? 'bg-primary text-primary-foreground shadow-md' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
                >
                  <div className="text-xs font-medium">{d.label}</div>
                  <div className={`text-[10px] mt-0.5 ${formData.delivery_mode === d.value ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{d.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Keyword Filters (Optional)</Label>
            <div className="flex gap-2">
              <Input placeholder="Add keyword..." value={keywordInput} onChange={(e) => setKeywordInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKeyword() } }} className="bg-background flex-1" />
              <Button variant="outline" onClick={addKeyword} size="sm"><FiPlus className="w-4 h-4" /></Button>
            </div>
            {Array.isArray(formData.keywords) && formData.keywords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {formData.keywords.map((kw, ki) => (
                  <Badge key={ki} variant="secondary" className="gap-1 pr-1">
                    {kw}
                    <button type="button" onClick={() => removeKeyword(ki)} className="ml-1 hover:text-red-600"><FiX className="w-3 h-3" /></button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Save */}
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSave} className="flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
              <FiCheck className="w-4 h-4" />
              {editingRule ? 'Update Rule' : 'Save Rule'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// SIMULATION SCREEN
// ============================================================

function SimulationScreen({
  rules,
  simulationEvents,
  setSimulationEvents,
}: {
  rules: NotificationRule[]
  simulationEvents: SimulationEvent[]
  setSimulationEvents: React.Dispatch<React.SetStateAction<SimulationEvent[]>>
}) {
  const priorityOrder = ['critical', 'high', 'medium', 'low']

  const generateSimulation = useCallback(() => {
    const now = Date.now()
    const events: SimulationEvent[] = sampleNotifications.map((notif, i) => {
      const matchingRule = rules.find(r =>
        r.enabled &&
        r.category.toLowerCase() === notif.category.toLowerCase() &&
        priorityOrder.indexOf(notif.priority) <= priorityOrder.indexOf(r.priority_threshold)
      )

      const routedChannels: string[] = []
      if (matchingRule) {
        if (matchingRule.channels.email) routedChannels.push('email')
        if (matchingRule.channels.slack) routedChannels.push('slack')
        if (matchingRule.channels.in_app) routedChannels.push('in_app')
      }

      return {
        id: 'sim_' + i,
        source: notif.source,
        category: notif.category,
        priority: notif.priority,
        content: notif.content,
        timestamp: new Date(now - i * 450000).toISOString(),
        routedTo: routedChannels,
        matchedRule: matchingRule ? matchingRule.category : null,
        action: !matchingRule ? 'muted' as const : (matchingRule.delivery_mode === 'digest' ? 'digest' as const : 'delivered' as const),
      }
    })
    setSimulationEvents(events)
  }, [rules, setSimulationEvents])

  useEffect(() => {
    if (simulationEvents.length === 0) {
      generateSimulation()
    }
  }, [generateSimulation, simulationEvents.length])

  const deliveredCount = simulationEvents.filter(e => e.action === 'delivered').length
  const digestCount = simulationEvents.filter(e => e.action === 'digest').length
  const mutedCount = simulationEvents.filter(e => e.action === 'muted').length

  const channelIcon = (ch: string) => {
    if (ch === 'email') return <FiMail className="w-3.5 h-3.5" />
    if (ch === 'slack') return <FiSlack className="w-3.5 h-3.5" />
    return <FiMonitor className="w-3.5 h-3.5" />
  }

  const actionBadge = (action: string) => {
    if (action === 'delivered') return <Badge className="bg-green-100 text-green-800 border-green-200 text-[10px]">Delivered</Badge>
    if (action === 'digest') return <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-[10px]">Digest</Badge>
    return <Badge className="bg-gray-100 text-gray-800 border-gray-200 text-[10px]">Muted</Badge>
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-serif text-lg font-semibold tracking-wide">Notification Routing Simulation</h3>
          <p className="text-sm text-muted-foreground">Test how notifications are routed based on your current rules.</p>
        </div>
        <Button onClick={generateSimulation} variant="outline" className="gap-2">
          <FiRefreshCw className="w-4 h-4" /> Regenerate
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-serif font-bold text-green-700">{deliveredCount}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Delivered</p>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-serif font-bold text-blue-700">{digestCount}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Digest</p>
          </CardContent>
        </Card>
        <Card className="border-border/30">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-serif font-bold text-gray-500">{mutedCount}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Muted</p>
          </CardContent>
        </Card>
      </div>

      {/* Simulation Events */}
      <div className="space-y-3">
        {simulationEvents.map(evt => (
          <Card key={evt.id} className={`border-border/30 transition-all duration-200 ${evt.action === 'muted' ? 'opacity-50' : ''}`}>
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                {/* Left: Priority indicator */}
                <div className={`w-2 min-h-[60px] rounded-full flex-shrink-0 ${evt.priority === 'critical' ? 'bg-red-500' : evt.priority === 'high' ? 'bg-orange-500' : evt.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'}`} />

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-muted-foreground">{evt.source}</span>
                    <Badge variant="outline" className={`text-[10px] border ${categoryColors[evt.category] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
                      {evt.category}
                    </Badge>
                    <Badge className={`text-[10px] ${priorityColors[evt.priority] || 'bg-gray-500 text-white'}`}>
                      {evt.priority}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{evt.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(evt.timestamp).toLocaleTimeString()}</p>
                </div>

                {/* Right: Routing Info */}
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  {actionBadge(evt.action)}
                  {evt.routedTo.length > 0 && (
                    <div className="flex gap-1.5">
                      {evt.routedTo.map(ch => (
                        <div key={ch} className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                          {channelIcon(ch)}
                        </div>
                      ))}
                    </div>
                  )}
                  {evt.matchedRule && (
                    <span className="text-[10px] text-muted-foreground">Rule: {evt.matchedRule}</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// CHAT PANEL (Assistant)
// ============================================================

function ChatPanel({
  chatOpen,
  setChatOpen,
  chatMessages,
  setChatMessages,
  isLoading,
  setIsLoading,
  sessionId,
  onApplyRecommendation,
  appliedRecs,
  activeAgentId,
  setActiveAgentId,
}: {
  chatOpen: boolean
  setChatOpen: (v: boolean) => void
  chatMessages: ChatMessage[]
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
  isLoading: boolean
  setIsLoading: (v: boolean) => void
  sessionId: string
  onApplyRecommendation: (rec: Recommendation) => void
  appliedRecs: Set<string>
  activeAgentId: string | null
  setActiveAgentId: (v: string | null) => void
}) {
  const [inputValue, setInputValue] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [chatMessages, isLoading])

  const handleSend = async () => {
    const msg = inputValue.trim()
    if (!msg || isLoading) return

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: msg,
      timestamp: new Date(),
    }
    setChatMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(msg, AGENT_ID, { session_id: sessionId })

      let agentData: any = null
      let messageText = ''
      let recommendations: Recommendation[] = []

      if (result.success && result.response) {
        agentData = result.response.result

        if (typeof agentData === 'string') {
          try {
            agentData = JSON.parse(agentData)
          } catch {
            agentData = { message: agentData, recommendations: [], has_recommendations: false }
          }
        }

        messageText = agentData?.message || result.response?.message || 'I received your message.'
        recommendations = Array.isArray(agentData?.recommendations) ? agentData.recommendations : []
      } else {
        messageText = result.error || 'Sorry, I encountered an error. Please try again.'
      }

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: messageText,
        recommendations: recommendations.length > 0 ? recommendations : undefined,
        timestamp: new Date(),
      }
      setChatMessages(prev => [...prev, assistantMsg])
    } catch {
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, something went wrong. Please try again.',
        timestamp: new Date(),
      }
      setChatMessages(prev => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }

  const applyAll = (recs: Recommendation[]) => {
    if (!Array.isArray(recs)) return
    recs.forEach(r => onApplyRecommendation(r))
  }

  if (!chatOpen) return null

  return (
    <div className="fixed right-0 top-0 bottom-0 w-[380px] bg-card border-l border-border/30 z-50 flex flex-col shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-border/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <FiMessageSquare className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold tracking-wide">Notification Assistant</h3>
            <p className="text-[10px] text-muted-foreground">
              {activeAgentId ? 'Processing...' : 'Ready to help'}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setChatOpen(false)}>
          <FiX className="w-4 h-4" />
        </Button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {chatMessages.length === 0 && (
          <div className="text-center py-12">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-secondary/60 flex items-center justify-center mb-4">
              <FiMessageSquare className="w-7 h-7 text-muted-foreground" />
            </div>
            <h4 className="font-serif text-sm font-semibold text-foreground mb-2">Welcome to the Assistant</h4>
            <p className="text-xs text-muted-foreground leading-relaxed px-4">Ask me about notification preferences, and I will provide personalized recommendations you can apply instantly.</p>
            <div className="mt-4 space-y-2">
              {['Reduce notification noise for marketing', 'Set up critical security alerts', 'Optimize my digest schedule'].map((prompt, pi) => (
                <button key={pi} onClick={() => { setInputValue(prompt) }} className="block w-full text-left text-xs bg-secondary/50 hover:bg-secondary rounded-lg px-3 py-2 text-foreground transition-colors">
                  <FiChevronRight className="inline w-3 h-3 mr-1 text-muted-foreground" />
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {chatMessages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] ${msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-sm px-4 py-2.5' : 'space-y-3'}`}>
              {msg.role === 'user' ? (
                <p className="text-sm">{msg.content}</p>
              ) : (
                <>
                  <div className="bg-secondary/60 rounded-2xl rounded-bl-sm px-4 py-3">
                    <div className="text-sm text-foreground leading-relaxed">{renderMarkdown(msg.content)}</div>
                  </div>
                  {Array.isArray(msg.recommendations) && msg.recommendations.length > 0 && (
                    <div className="space-y-2 pl-1">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Recommendations</p>
                      {msg.recommendations.map((rec, ri) => {
                        const recKey = `${rec.category}_${rec.priority_threshold}_${rec.delivery_mode}`
                        const isApplied = appliedRecs.has(recKey)
                        return (
                          <Card key={ri} className="border-border/30">
                            <CardContent className="p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <Badge variant="outline" className={`text-[10px] border ${categoryColors[rec.category] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
                                  {rec.category}
                                </Badge>
                                <Badge className={`text-[10px] ${priorityColors[rec.priority_threshold] || 'bg-gray-500 text-white'}`}>
                                  {rec.priority_threshold}
                                </Badge>
                              </div>
                              <div className="flex gap-1.5">
                                {rec.channels?.email && <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center"><FiMail className="w-3 h-3 text-primary" /></div>}
                                {rec.channels?.slack && <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center"><FiSlack className="w-3 h-3 text-primary" /></div>}
                                {rec.channels?.in_app && <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center"><FiMonitor className="w-3 h-3 text-primary" /></div>}
                                <Badge variant="outline" className="text-[9px] ml-auto">{rec.schedule}</Badge>
                                <Badge variant="outline" className="text-[9px]">{rec.delivery_mode}</Badge>
                              </div>
                              {rec.reason && <p className="text-[11px] text-muted-foreground leading-relaxed">{rec.reason}</p>}
                              <div className="flex gap-2">
                                {isApplied ? (
                                  <div className="flex items-center gap-1 text-green-700 text-xs">
                                    <FiCheck className="w-3 h-3" /> Applied
                                  </div>
                                ) : (
                                  <Button size="sm" onClick={() => onApplyRecommendation(rec)} className="text-[10px] h-7 bg-primary text-primary-foreground hover:bg-primary/90">
                                    Apply
                                  </Button>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        )
                      })}
                      {msg.recommendations.length > 1 && !msg.recommendations.every(r => appliedRecs.has(`${r.category}_${r.priority_threshold}_${r.delivery_mode}`)) && (
                        <Button variant="outline" size="sm" onClick={() => applyAll(msg.recommendations || [])} className="w-full text-xs h-7">
                          Apply All Recommendations
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
              <p className={`text-[9px] mt-1 ${msg.role === 'user' ? 'text-primary-foreground/60 text-right' : 'text-muted-foreground pl-1'}`}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-secondary/60 rounded-2xl rounded-bl-sm px-4 py-3 space-y-2">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0.15s' }} />
                <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0.3s' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border/20">
        <div className="flex gap-2">
          <Input
            placeholder="Ask about notifications..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
            className="bg-background border-border/40 text-sm"
            disabled={isLoading}
          />
          <Button onClick={handleSend} disabled={isLoading || !inputValue.trim()} size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 px-3">
            <FiSend className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// RULE BUILDER SHEET (for editing from Dashboard)
// ============================================================

function RuleBuilderSheet({
  open,
  onOpenChange,
  editingRule,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  editingRule: NotificationRule | null
  onSave: (rule: NotificationRule) => void
}) {
  const [formData, setFormData] = useState<NotificationRule>(() => editingRule || {
    id: 'rule_' + Date.now(),
    category: 'HR',
    channels: { email: true, slack: false, in_app: true },
    priority_threshold: 'medium',
    schedule: 'always',
    delivery_mode: 'instant',
    enabled: true,
    keywords: [],
    customHours: { start: '09:00', end: '17:00' },
  })
  const [keywordInput, setKeywordInput] = useState('')

  useEffect(() => {
    if (open) {
      if (editingRule) {
        setFormData(editingRule)
      } else {
        setFormData({
          id: 'rule_' + Date.now(),
          category: 'HR',
          channels: { email: true, slack: false, in_app: true },
          priority_threshold: 'medium',
          schedule: 'always',
          delivery_mode: 'instant',
          enabled: true,
          keywords: [],
          customHours: { start: '09:00', end: '17:00' },
        })
      }
      setKeywordInput('')
    }
  }, [open, editingRule])

  const addKeyword = () => {
    if (keywordInput.trim()) {
      setFormData(prev => ({ ...prev, keywords: [...(prev.keywords || []), keywordInput.trim()] }))
      setKeywordInput('')
    }
  }

  const removeKeyword = (idx: number) => {
    setFormData(prev => ({ ...prev, keywords: (prev.keywords || []).filter((_, i) => i !== idx) }))
  }

  const handleSave = () => {
    onSave(formData)
    onOpenChange(false)
  }

  const priorities: ('critical' | 'high' | 'medium' | 'low')[] = ['low', 'medium', 'high', 'critical']

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[420px] sm:max-w-[420px] overflow-y-auto bg-card">
        <SheetHeader>
          <SheetTitle className="font-serif tracking-wide">{editingRule ? 'Edit Rule' : 'New Rule'}</SheetTitle>
          <SheetDescription>Configure notification delivery preferences.</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-5">
          {/* Category */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Category</Label>
            <Select value={formData.category} onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}>
              <SelectTrigger className="bg-background border-border/40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Channels */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Channels</Label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'email' as const, icon: <FiMail className="w-4 h-4" />, label: 'Email' },
                { key: 'slack' as const, icon: <FiSlack className="w-4 h-4" />, label: 'Slack' },
                { key: 'in_app' as const, icon: <FiMonitor className="w-4 h-4" />, label: 'In-App' },
              ].map(ch => (
                <button key={ch.key} type="button" onClick={() => setFormData(prev => ({ ...prev, channels: { ...prev.channels, [ch.key]: !prev.channels[ch.key] } }))} className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all ${formData.channels[ch.key] ? 'border-primary bg-primary/10 text-primary' : 'border-border/30 bg-background text-muted-foreground hover:border-border/60'}`}>
                  {ch.icon}
                  <span className="text-[10px] font-medium">{ch.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Priority Threshold</Label>
            <div className="flex gap-1.5">
              {priorities.map(p => (
                <button key={p} type="button" onClick={() => setFormData(prev => ({ ...prev, priority_threshold: p }))} className={`flex-1 py-2 rounded-md text-[10px] font-semibold uppercase transition-all ${formData.priority_threshold === p ? priorityColors[p] + ' shadow-sm' : 'bg-secondary text-secondary-foreground'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Schedule */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Schedule</Label>
            <div className="flex gap-1.5">
              {(['always', 'business_hours', 'custom'] as const).map(s => (
                <button key={s} type="button" onClick={() => setFormData(prev => ({ ...prev, schedule: s }))} className={`flex-1 py-2 rounded-md text-[10px] font-medium transition-all ${formData.schedule === s ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                  {s === 'business_hours' ? 'Biz Hours' : s === 'always' ? 'Always' : 'Custom'}
                </button>
              ))}
            </div>
            {formData.schedule === 'custom' && (
              <div className="flex gap-2 mt-2">
                <div className="flex-1">
                  <Label className="text-[9px] text-muted-foreground">Start</Label>
                  <Input type="time" value={formData.customHours?.start || '09:00'} onChange={(e) => setFormData(prev => ({ ...prev, customHours: { start: e.target.value, end: prev.customHours?.end || '17:00' } }))} className="bg-background h-8 text-xs" />
                </div>
                <div className="flex-1">
                  <Label className="text-[9px] text-muted-foreground">End</Label>
                  <Input type="time" value={formData.customHours?.end || '17:00'} onChange={(e) => setFormData(prev => ({ ...prev, customHours: { start: prev.customHours?.start || '09:00', end: e.target.value } }))} className="bg-background h-8 text-xs" />
                </div>
              </div>
            )}
          </div>

          {/* Delivery Mode */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Delivery Mode</Label>
            <div className="flex gap-1.5">
              {(['instant', 'digest', 'batch'] as const).map(d => (
                <button key={d} type="button" onClick={() => setFormData(prev => ({ ...prev, delivery_mode: d }))} className={`flex-1 py-2 rounded-md text-[10px] font-medium transition-all ${formData.delivery_mode === d ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                  {d.charAt(0).toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Keywords</Label>
            <div className="flex gap-2">
              <Input placeholder="Add..." value={keywordInput} onChange={(e) => setKeywordInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKeyword() } }} className="bg-background flex-1 h-8 text-xs" />
              <Button variant="outline" size="sm" onClick={addKeyword} className="h-8 w-8 p-0"><FiPlus className="w-3 h-3" /></Button>
            </div>
            {Array.isArray(formData.keywords) && formData.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {formData.keywords.map((kw, ki) => (
                  <Badge key={ki} variant="secondary" className="text-[10px] gap-1 pr-1">
                    {kw}
                    <button type="button" onClick={() => removeKeyword(ki)} className="hover:text-red-600"><FiX className="w-2.5 h-2.5" /></button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 text-xs">Cancel</Button>
            <Button onClick={handleSave} className="flex-1 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1">
              <FiCheck className="w-3 h-3" /> {editingRule ? 'Update' : 'Create'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ============================================================
// MAIN PAGE COMPONENT
// ============================================================

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('dashboard')
  const [chatOpen, setChatOpen] = useState(false)

  // Sample data toggle
  const [sampleData, setSampleData] = useState(false)

  // Rules
  const [rules, setRules] = useState<NotificationRule[]>(defaultRules)

  // Dashboard filters
  const [searchQuery, setSearchQuery] = useState('')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterPriority, setFilterPriority] = useState('all')
  const [selectedRules, setSelectedRules] = useState<string[]>([])

  // Sheet for editing rules from dashboard
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<NotificationRule | null>(null)
  const [editingRuleBuilder, setEditingRuleBuilder] = useState<NotificationRule | null>(null)

  // Success message
  const [successMessage, setSuccessMessage] = useState('')

  // Simulation
  const [simulationEvents, setSimulationEvents] = useState<SimulationEvent[]>([])

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId] = useState(() => 'session_' + Math.random().toString(36).substring(2, 15))
  const [appliedRecs, setAppliedRecs] = useState<Set<string>>(new Set())
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Last updated
  const [lastUpdated, setLastUpdated] = useState('')

  useEffect(() => {
    setLastUpdated(new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))
  }, [])

  // Sample data handling
  useEffect(() => {
    if (sampleData) {
      setChatMessages([
        {
          id: 'sample_1',
          role: 'user',
          content: 'I want to reduce notification noise for marketing emails.',
          timestamp: new Date(Date.now() - 300000),
        },
        {
          id: 'sample_2',
          role: 'assistant',
          content: 'I recommend adjusting your Marketing notification rule. Since you want to reduce noise, switching to a digest delivery mode and limiting to high-priority items would help significantly. Here are my recommendations:',
          recommendations: [
            {
              category: 'Marketing',
              channels: { email: true, slack: false, in_app: false },
              priority_threshold: 'high',
              schedule: 'business_hours',
              delivery_mode: 'digest',
              reason: 'Consolidates marketing notifications into a daily digest, filtered to high-priority items only.',
            },
          ],
          timestamp: new Date(Date.now() - 280000),
        },
        {
          id: 'sample_3',
          role: 'user',
          content: 'What about security alerts? I need those immediately.',
          timestamp: new Date(Date.now() - 200000),
        },
        {
          id: 'sample_4',
          role: 'assistant',
          content: 'Absolutely, security alerts should always be delivered instantly across all channels. Here is my recommendation for your security notification setup:',
          recommendations: [
            {
              category: 'Security',
              channels: { email: true, slack: true, in_app: true },
              priority_threshold: 'critical',
              schedule: 'always',
              delivery_mode: 'instant',
              reason: 'Critical security alerts should reach you immediately through every channel to ensure you never miss a threat.',
            },
          ],
          timestamp: new Date(Date.now() - 180000),
        },
      ])
    } else {
      setChatMessages([])
    }
  }, [sampleData])

  // Update timestamp when rules change
  useEffect(() => {
    setLastUpdated(new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))
    // Reset simulation events when rules change so they regenerate
    setSimulationEvents([])
  }, [rules])

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleEditRule = (rule: NotificationRule) => {
    setEditingRule(rule)
    setSheetOpen(true)
  }

  const handleAddRule = () => {
    setEditingRule(null)
    setSheetOpen(true)
  }

  const handleSaveFromSheet = (rule: NotificationRule) => {
    if (editingRule) {
      setRules(prev => prev.map(r => r.id === rule.id ? rule : r))
      showSuccess('Rule updated successfully!')
    } else {
      setRules(prev => [...prev, { ...rule, id: 'rule_' + Date.now() }])
      showSuccess('New rule created!')
    }
  }

  const handleSaveFromBuilder = (rule: NotificationRule) => {
    if (editingRuleBuilder) {
      setRules(prev => prev.map(r => r.id === rule.id ? rule : r))
      showSuccess('Rule updated successfully!')
    } else {
      const existingIdx = rules.findIndex(r => r.category === rule.category)
      if (existingIdx >= 0) {
        setRules(prev => prev.map((r, i) => i === existingIdx ? { ...rule, id: r.id } : r))
        showSuccess('Rule updated for ' + rule.category + '!')
      } else {
        setRules(prev => [...prev, { ...rule, id: 'rule_' + Date.now() }])
        showSuccess('New rule created for ' + rule.category + '!')
      }
    }
    setEditingRuleBuilder(null)
  }

  const applyRecommendation = (rec: Recommendation) => {
    const recKey = `${rec.category}_${rec.priority_threshold}_${rec.delivery_mode}`
    const newRule: NotificationRule = {
      id: 'rule_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      category: rec.category,
      channels: {
        email: rec.channels?.email ?? false,
        slack: rec.channels?.slack ?? false,
        in_app: rec.channels?.in_app ?? false,
      },
      priority_threshold: (rec.priority_threshold as NotificationRule['priority_threshold']) || 'medium',
      schedule: (rec.schedule as NotificationRule['schedule']) || 'always',
      delivery_mode: (rec.delivery_mode as NotificationRule['delivery_mode']) || 'instant',
      enabled: true,
      keywords: [],
    }

    // Check if rule for this category already exists
    const existingIdx = rules.findIndex(r => r.category.toLowerCase() === rec.category.toLowerCase())
    if (existingIdx >= 0) {
      setRules(prev => prev.map((r, i) => i === existingIdx ? { ...newRule, id: r.id } : r))
    } else {
      setRules(prev => [...prev, newRule])
    }

    setAppliedRecs(prev => new Set(prev).add(recKey))
    showSuccess('Recommendation applied for ' + rec.category + '!')
  }

  // Open chat when navigating to assistant
  useEffect(() => {
    if (activeScreen === 'assistant') {
      setChatOpen(true)
    }
  }, [activeScreen])

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <SidebarNav activeScreen={activeScreen} setActiveScreen={setActiveScreen} setChatOpen={setChatOpen} />

      {/* Main Content */}
      <div className={`ml-[250px] flex-1 flex flex-col transition-all duration-300 ${chatOpen ? 'mr-[380px]' : ''}`}>
        <TopHeader activeScreen={activeScreen} chatOpen={chatOpen} setChatOpen={setChatOpen} sampleData={sampleData} setSampleData={setSampleData} />
        <main className="flex-1 overflow-y-auto">
          {activeScreen === 'dashboard' && (
            <DashboardScreen
              rules={rules}
              setRules={setRules}
              onEditRule={handleEditRule}
              onAddRule={handleAddRule}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filterCategory={filterCategory}
              setFilterCategory={setFilterCategory}
              filterPriority={filterPriority}
              setFilterPriority={setFilterPriority}
              selectedRules={selectedRules}
              setSelectedRules={setSelectedRules}
              lastUpdated={lastUpdated}
              successMessage={successMessage}
            />
          )}

          {activeScreen === 'rule-builder' && (
            <RuleBuilderScreen onSave={handleSaveFromBuilder} editingRule={editingRuleBuilder} />
          )}

          {activeScreen === 'simulation' && (
            <SimulationScreen rules={rules} simulationEvents={simulationEvents} setSimulationEvents={setSimulationEvents} />
          )}

          {activeScreen === 'assistant' && (
            <div className="p-6">
              <Card className="border-border/30">
                <CardContent className="p-8 text-center">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <FiMessageSquare className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold tracking-wide mb-2">Notification Assistant</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
                    Use the chat panel on the right to interact with the AI assistant. Describe your notification preferences and receive personalized recommendations you can apply instantly.
                  </p>
                  {!chatOpen && (
                    <Button onClick={() => setChatOpen(true)} className="mt-4 gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
                      <FiMessageSquare className="w-4 h-4" />
                      Open Chat
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Agent Info */}
              <Card className="border-border/30 mt-6">
                <CardHeader>
                  <CardTitle className="font-serif text-sm tracking-wide">Agent Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Agent Name</span>
                    <span className="text-xs font-medium">Notification Preferences Agent</span>
                  </div>
                  <Separator className="opacity-30" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Agent ID</span>
                    <span className="text-xs font-mono">{AGENT_ID}</span>
                  </div>
                  <Separator className="opacity-30" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Type</span>
                    <Badge variant="outline" className="text-[10px]">JSON Response</Badge>
                  </div>
                  <Separator className="opacity-30" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Status</span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      <span className="text-xs text-green-700">Active</span>
                    </div>
                  </div>
                  <Separator className="opacity-30" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Session</span>
                    <span className="text-xs font-mono">{sessionId.slice(0, 20)}...</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* Chat Panel */}
      <ChatPanel
        chatOpen={chatOpen}
        setChatOpen={setChatOpen}
        chatMessages={chatMessages}
        setChatMessages={setChatMessages}
        isLoading={isLoading}
        setIsLoading={setIsLoading}
        sessionId={sessionId}
        onApplyRecommendation={applyRecommendation}
        appliedRecs={appliedRecs}
        activeAgentId={activeAgentId}
        setActiveAgentId={setActiveAgentId}
      />

      {/* Rule Builder Sheet */}
      <RuleBuilderSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editingRule={editingRule}
        onSave={handleSaveFromSheet}
      />

      {/* FAB - Ask Notification Assistant */}
      {!chatOpen && (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-105 flex items-center justify-center"
        >
          <FiMessageSquare className="w-6 h-6" />
        </button>
      )}
    </div>
  )
}
