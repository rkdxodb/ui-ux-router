import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'ui-skill-picker',
  component: 'Pane',
  requestId: 'ui-skill-picker',
  props: {
    title: 'UI/UX 스킬 조합',
    isFocused: false,
    bodyColumns: 48,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const REGISTRY = JSON.stringify({
  skills: [
    { id: 'frontend-design', phase: '1_direction', cluster: 'aesthetic_direction', strengths: ['미학 방향'], stack: ['any'], conflicts_with: [], priority: 90 },
    { id: 'alt-direction', phase: '1_direction', cluster: 'aesthetic_direction', strengths: ['다른 미학'], stack: ['any'], conflicts_with: ['dataviz'], priority: 70 },
    { id: 'dataviz', phase: '2_tokens', cluster: 'data_visualization', strengths: ['차트'], stack: ['any'], conflicts_with: ['alt-direction'], priority: 80 },
    { id: 'react-perf', phase: '3_layout', cluster: 'react_performance', strengths: ['리액트 성능'], stack: ['react'], conflicts_with: [], priority: 75 },
    { id: 'web-design-guidelines', phase: '4_audit', cluster: 'ui_compliance_audit', strengths: ['검수'], stack: ['web'], conflicts_with: [], priority: 85 },
  ],
  excluded: [{ id: 'korean-humanizer', reason: '한국어 산문 다듬기, UI/UX 아님' }],
})

const FOLDERS = [
  { name: 'frontend-design', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  { name: 'korean-humanizer', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  { name: 'ui-ux-router', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  { name: 'new-motion', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  { name: 'assets', kind: 'dir', size: 0, mtimeMs: 0, isLink: false },
  { name: 'notes.txt', kind: 'file', size: 10, mtimeMs: 1, isLink: false },
]

test('고르면 충돌과 같은 클러스터를 경고하고, 조합을 입력창에 넣는다', async ($, on) => {
  let filled = ''
  on('command.register', () => ({ value: { command: 'skill-picker' } }))
  on('command.list', () => ({ value: [{ name: 'ui-ux-router', description: '', source: 'project' }] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('fs.read', () => ({ value: REGISTRY }))
  on('prompt.read', () => ({ value: { text: '빵집 대시보드 만들어줘', cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    filled = e.text
    return { isFilled: true }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /아직 고른 스킬이 없어요/ })).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'pick-frontend-design' })
  await ui.press({ key: 'pick-alt-direction' })
  expect(await ui.find({ type: 'Text', text: /조합 확인 \(2개 선택\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /같은 역할\(aesthetic_direction\)/ })).toBeDefined()

  await ui.press({ key: 'pick-dataviz' })
  expect(await ui.find({ type: 'Text', text: /alt-direction와 dataviz는 지침이 상충/ })).toBeDefined()

  // 검수 제외 4개 선택 시 권장 3개 초과 안내가 뜬다
  await ui.press({ key: 'pick-react-perf' })
  expect(await ui.find({ type: 'Text', text: /권장 3개\(검수 제외\)를 넘겼어요/ })).toBeDefined()

  await ui.press({ key: 'pick-react-perf' })
  await ui.press({ key: 'pick-alt-direction' })
  expect(await ui.find({ type: 'Text', text: /충돌 없음/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /빈 단계\(접근성·품질 검수\): web-design-guidelines 후보/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /빈 단계\(컴포넌트·반응형\): react-perf 후보 \(react 전용\)/ })).toBeDefined()

  await ui.press({ key: 'send' })
  expect(filled.startsWith('/ui-ux-router 직접 조합 모드')).toBe(true)
  expect(filled).toContain('고른 스킬: frontend-design (1_direction), dataviz (2_tokens)')
  expect(filled).toContain('충돌: 없음')
  expect(filled).toContain('4_audit → web-design-guidelines')
  expect(filled).toContain('요청: 빵집 대시보드 만들어줘')
  expect(await ui.find({ type: 'Text', text: /입력창에 넣었어요/ })).toBeDefined()
  await ui.unmount()
})

test('레지스트리 밖 스킬은 기본 접힘 상태이며, 펼치면 이번 조합에만 넣거나 등록을 요청한다', async ($, on) => {
  let filled = ''
  let draft = '빵집 대시보드 만들어줘'
  on('command.register', () => ({ value: { command: 'skill-picker' } }))
  // 플러그인으로 설치한 경우: 명령 이름에 플러그인 이름이 붙고, 프로젝트에는 레지스트리가 없다
  on('command.list', () => ({ value: [{ name: 'ui-skill-picker:ui-ux-router', description: '', source: 'plugin' }] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('fs.read', (_, e) => {
    const p = String(e.path).replace(/\\/g, '/')
    if (p.includes('.claude/skills/ui-ux-router')) throw new Error('ENOENT')
    if (p.endsWith('assets/SKILL.md')) throw new Error('ENOENT')
    if (p.endsWith('new-motion/SKILL.md')) return { value: '# new-motion' }
    return { value: REGISTRY }
  })
  on('fs.list', () => ({ value: FOLDERS }))
  on('prompt.read', () => ({ value: { text: draft, cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    filled = e.text
    draft = e.text
    return { isFilled: true }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /플러그인 기본 레지스트리/ })).toBeDefined()
  // 기본 접힘 상태에서는 레지스트리 밖 스킬 버튼이 노출되지 않는다
  expect(await ui.find({ type: 'Button', key: 'extra-korean-humanizer' })).toBeUndefined()

  // 토글 버튼을 누르면 제외 목록과 SKILL.md가 있는 미등록 폴더만 보인다 (SKILL.md 없는 assets 폴더는 제외)
  await ui.press({ key: 'toggle-outside' })
  expect(await ui.find({ type: 'Text', text: /한국어 산문 다듬기/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /스킬 폴더는 있지만 레지스트리에 없음/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'extra-frontend-design' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'extra-assets' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'extra-notes.txt' })).toBeUndefined()

  // 이번 조합에만 넣기: 레지스트리 스킬 없이도 보낼 수 있다
  await ui.press({ key: 'extra-korean-humanizer' })
  expect(await ui.find({ type: 'Text', text: /이번에만: korean-humanizer/ })).toBeDefined()
  await ui.press({ key: 'pick-frontend-design' })
  await ui.press({ key: 'send' })
  expect(filled).toContain('고른 스킬: frontend-design (1_direction)')
  expect(filled.startsWith('/ui-skill-picker:ui-ux-router 직접 조합 모드')).toBe(true)
  expect(filled).toContain('이번에만 같이 쓸 스킬(레지스트리 밖): korean-humanizer')
  expect(filled).toContain('요청: 빵집 대시보드 만들어줘')

  // 폴더만 있는 스킬의 등록 요청: 경로가 출처로, 적어 둔 요청은 메모로 남는다
  await ui.press({ key: 'reg-new-motion' })
  expect(filled.startsWith('/ui-skill-picker:ui-ux-router 새 스킬 등록')).toBe(true)
  expect(filled).toContain('출처: .claude/skills/new-motion/SKILL.md')
  expect(filled).toContain('메모: 빵집 대시보드 만들어줘')

  // 입력칸: 빈 값은 막고, 주소를 적으면 등록 요청이 된다
  draft = ''
  await ui.input({ key: 'add-source', text: '   ' })
  expect(await ui.find({ type: 'Text', text: /깃허브 주소, SKILL.md 경로, 또는 설치된 스킬 이름을 적어/ })).toBeDefined()
  await ui.input({ key: 'add-source', text: 'https://github.com/example/motion-skill priority 70' })
  expect(filled).toBe('/ui-skill-picker:ui-ux-router 새 스킬 등록\n출처: https://github.com/example/motion-skill priority 70')
  expect(await ui.find({ type: 'Text', text: /등록 요청을 입력창에 넣었어요/ })).toBeDefined()

  // 선택 지우기는 이번에만 넣은 스킬도 지운다
  await ui.press({ key: 'clear' })
  expect(await ui.find({ type: 'Text', text: /아직 고른 스킬이 없어요/ })).toBeDefined()
  await ui.unmount()
})

test('레지스트리 JSON 문법이 깨지면 파일 없음과 구분해 안내한다', async ($, on) => {
  on('command.register', () => ({ value: { command: 'skill-picker' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('fs.read', () => ({ value: '{ invalid json' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /레지스트리 JSON 형식이 잘못됐어요/ })).toBeDefined()
  await ui.unmount()
})
