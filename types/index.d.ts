export type Skill = {
  id: string
  phase: string
  cluster: string
  strengths: string[]
  stack: string[]
  conflicts_with: string[]
  priority: number
}

/** 레지스트리 밖 스킬: 제외 목록에 있거나, 스킬 폴더는 있는데 등록 안 된 것 */
export type Outside = {
  id: string
  reason: string
  from: 'excluded' | 'folder'
}

declare module 'claude-code' {
  interface PluginState {
    'ui-skill-picker': {
      skills: Shaped<Skill[]>
      picked: Shaped<string[]>
      status: Shaped<string>
      outside: Shaped<Outside[]>
      extras: Shaped<string[]>
      showOutside: Shaped<boolean>
    }
  }
}
