import { atom, read, update } from 'claude-code'
import type { Engine, Register } from 'claude-code'

import type { Outside, Skill } from '../types'

const PANE = 'ui-skill-picker'
const TITLE = 'UI/UX 스킬 조합'
// 경로는 Claude를 연 프로젝트 폴더 기준이다. 프로젝트에 레지스트리가 없으면 플러그인에 든 기본 레지스트리를 읽는다.
const SKILLS_DIR = '.claude/skills'
const REGISTRY = `${SKILLS_DIR}/ui-ux-router/skills_registry.json`
const BUNDLED = 'skills/ui-ux-router/skills_registry.json'
const MAX_RECOMMENDED = 3
const PHASES: [string, string][] = [
  ['1_direction', '미학·컨셉'],
  ['2_tokens', '컬러·폰트·간격'],
  ['3_layout', '컴포넌트·반응형'],
  ['4_audit', '접근성·품질 검수'],
]
const PHASE_LABELS = new Map<string, string>(PHASES)

// shape 태그는 저장 형식이 바뀌면 올린다: 예전 값은 버리고 새로 시작한다.
const skills = atom({ plugin: 'ui-skill-picker', key: 'skills' } as const, [], { shape: 'skills-1' })
const picked = atom({ plugin: 'ui-skill-picker', key: 'picked' } as const, [], { shape: 'picked-1' })
const status = atom({ plugin: 'ui-skill-picker', key: 'status' } as const, '', { shape: 'status-1' })
const outside = atom({ plugin: 'ui-skill-picker', key: 'outside' } as const, [], { shape: 'outside-1' })
const extras = atom({ plugin: 'ui-skill-picker', key: 'extras' } as const, [], { shape: 'extras-1' })
const showOutside = atom({ plugin: 'ui-skill-picker', key: 'showOutside' } as const, false, { shape: 'show-outside-1' })

type Check = {
  conflicts: [string, string][]
  sameCluster: [string, string, string][]
  fills: { phase: string; skill?: Skill }[]
}

const strings = (v: unknown, fallback: string[] = []): string[] =>
  Array.isArray(v) ? v.map(String) : fallback

const phaseLabel = (phase: string): string => PHASE_LABELS.get(phase) ?? phase

const stackNote = (s: Skill): string =>
  s.stack.includes('any') ? '' : `${s.stack.join('·')} 전용`

const byPriority = (a: Skill, b: Skill): number => b.priority - a.priority

const byFillOrder = (a: Skill, b: Skill): number => {
  const aAny = a.stack.includes('any') ? 1 : 0
  const bAny = b.stack.includes('any') ? 1 : 0
  if (aAny !== bAny) return bAny - aAny
  return b.priority - a.priority
}

const clash = (a: Skill, b: Skill): boolean =>
  a.conflicts_with.includes(b.id) || b.conflicts_with.includes(a.id)

const signatureOf = (list: Skill[], away: Outside[]): string =>
  JSON.stringify([
    list.map(s => [s.id, s.phase, s.cluster, s.priority, s.conflicts_with]),
    away.map(x => [x.id, x.from, x.reason]),
  ])

function analyse(list: Skill[], ids: string[]): Check {
  const chosen = list.filter(s => ids.includes(s.id))
  const conflicts: [string, string][] = []
  const sameCluster: [string, string, string][] = []
  for (let i = 0; i < chosen.length; i++) {
    for (let j = i + 1; j < chosen.length; j++) {
      const a = chosen[i]
      const b = chosen[j]
      if (clash(a, b)) conflicts.push([a.id, b.id])
      if (a.cluster === b.cluster) sameCluster.push([a.id, b.id, a.cluster])
    }
  }
  // 고르지 않은 단계: 충돌·같은 클러스터를 제외하고 범용(any) 스킬을 우선한 뒤 priority 최상위 선택
  const fills = PHASES.filter(([p]) => !chosen.some(s => s.phase === p)).map(([p]) => ({
    phase: p,
    skill: list
      .filter(s => s.phase === p && !chosen.some(c => c.cluster === s.cluster || clash(c, s)))
      .sort(byFillOrder)[0],
  }))

  return { conflicts, sameCluster, fills }
}

// quiet: 턴이 끝날 때마다 다시 읽을 때. 내용 변화가 없으면 안내 문구를 덮지 않는다.
async function load($: Engine, quiet = false): Promise<void> {
  const before = quiet ? signatureOf(await read($, skills), await read($, outside)) : ''
  let text: string
  let where = ''
  try {
    text = String(await $.fs.read(REGISTRY))
  } catch {
    try {
      text = String(await $.fs.read(`${$.plugin.root}/${BUNDLED}`))
      where = ' (플러그인 기본 레지스트리)'
    } catch {
      if (!quiet) {
        await update($, status, () => `레지스트리를 찾지 못했어요. 프로젝트의 ${REGISTRY}나 플러그인의 기본 레지스트리가 필요해요.`)
      }
      return
    }
  }

  let reg: Record<string, unknown>
  try {
    reg = JSON.parse(text) as Record<string, unknown>
  } catch {
    if (!quiet) {
      await update($, status, () => '레지스트리 JSON 형식이 잘못됐어요. validate_registry.py로 문법을 확인해 주세요.')
    }
    return
  }

  const rawSkills = Array.isArray(reg.skills) ? reg.skills : []
  const list: Skill[] = rawSkills
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof (s as Record<string, unknown>).id === 'string'))
    .map(s => ({
      id: String(s.id),
      phase: String(s.phase ?? ''),
      cluster: String(s.cluster ?? ''),
      strengths: strings(s.strengths),
      stack: strings(s.stack, ['any']),
      conflicts_with: strings(s.conflicts_with),
      priority: Number(s.priority) || 0,
    }))

  // 레지스트리 밖 스킬: 제외 목록 + SKILL.md가 있는 미등록 스킬 폴더
  const rawExcluded = Array.isArray(reg.excluded) ? reg.excluded : []
  const away: Outside[] = rawExcluded
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && typeof (x as Record<string, unknown>).id === 'string'))
    .map(x => ({
      id: String(x.id),
      reason: String(x.reason ?? ''),
      from: 'excluded' as const,
    }))
  try {
    const known = new Set(['ui-ux-router', ...list.map(s => s.id), ...away.map(x => x.id)])
    for (const entry of await $.fs.list(SKILLS_DIR)) {
      if (entry.kind !== 'dir' || known.has(entry.name) || entry.name.startsWith('.')) continue
      try {
        await $.fs.read(`${SKILLS_DIR}/${entry.name}/SKILL.md`)
        away.push({ id: entry.name, reason: '스킬 폴더는 있지만 레지스트리에 없음', from: 'folder' })
      } catch {
        // SKILL.md가 없는 일반 디렉터리는 스킬 후보에서 제외한다
      }
    }
  } catch {
    // 폴더를 못 읽어도 제외 목록은 보여 준다
  }

  await update($, skills, () => list)
  await update($, outside, () => away)
  await update($, picked, ids => ids.filter(id => list.some(s => s.id === id)))
  await update($, extras, ids => ids.filter(id => away.some(x => x.id === id)))
  if (!quiet || before !== signatureOf(list, away)) {
    await update($, status, () => `스킬 ${list.length}개를 읽었어요${where}. 레지스트리 밖 스킬 ${away.length}개.`)
  }
}

// 라우터 스킬의 명령 이름: 프로젝트 스킬이면 ui-ux-router, 플러그인으로 설치했으면 <플러그인>:ui-ux-router
async function routerCommand($: Engine): Promise<string> {
  try {
    const names = (await $.command.list()).map(c => c.name)
    return names.find(n => n === 'ui-ux-router') ?? names.find(n => n.endsWith(':ui-ux-router')) ?? 'ui-ux-router'
  } catch {
    return 'ui-ux-router'
  }
}

const ROUTER_LINE = /^\/\S*ui-ux-router/
const DRAFT_MARKER = /^(?:요청|메모):[ \t]*/m

// 입력창의 글: 라우터 줄로 시작하면 사용자가 적은 '요청:' 또는 '메모:' 이후만 남긴다.
async function draftOf($: Engine): Promise<string> {
  const { text } = await $.prompt.read()
  if (!ROUTER_LINE.test(text)) return text.trim()
  const match = DRAFT_MARKER.exec(text)
  if (!match || match.index === undefined) return ''
  return text.slice(match.index + match[0].length).trim()
}

async function fill($: Engine, text: string, done: string): Promise<void> {
  const filled = await $.prompt.fill({ text, mode: 'replace' })
  await update($, status, () =>
    filled.isFilled ? done : '입력창에 넣지 못했어요. 대화 입력창이 열려 있는지 확인해 주세요.',
  )
}

// 새 스킬 등록 요청: 깃허브 주소, SKILL.md 경로, 설치된 스킬 이름, 제외 목록의 스킬
async function requestRegister($: Engine, source: string): Promise<void> {
  const src = source.trim()
  if (src === '') {
    await update($, status, () => '깃허브 주소, SKILL.md 경로, 또는 설치된 스킬 이름을 적어 주세요.')
    return
  }
  const memo = await draftOf($)
  const lines = [`/${await routerCommand($)} 새 스킬 등록`, `출처: ${src}`]
  if (memo !== '') lines.push(`메모: ${memo}`)
  await fill($, lines.join('\n'), '등록 요청을 입력창에 넣었어요. 원하는 phase나 priority가 있으면 메모에 적고 보내세요.')
}

function buildPrompt(cmd: string, list: Skill[], ids: string[], more: string[], check: Check, request: string): string {
  const name = (id: string) => {
    const s = list.find(x => x.id === id)
    return s ? `${s.id} (${s.phase})` : id
  }
  const lines = [`/${cmd} 직접 조합 모드`, `고른 스킬: ${ids.length ? ids.map(name).join(', ') : '없음'}`]
  if (more.length) lines.push(`이번에만 같이 쓸 스킬(레지스트리 밖): ${more.join(', ')}`)
  const issues = [
    ...check.conflicts.map(([a, b]) => `${a}와 ${b}는 conflicts_with`),
    ...check.sameCluster.map(([a, b, c]) => `${a}와 ${b}는 같은 클러스터(${c})`),
  ]
  lines.push(`충돌: ${issues.length ? issues.join(', ') : '없음'}`)
  const fills = check.fills
    .filter(f => f.skill)
    .map(f => {
      const s = f.skill as Skill
      const note = stackNote(s)
      return `${f.phase} → ${s.id}${note ? ` (${note})` : ''}`
    })
  lines.push(`빈 단계 후보: ${fills.length ? fills.join(', ') : '없음'}`)
  lines.push(`요청: ${request}`)

  return lines.join('\n')
}

async function send($: Engine): Promise<void> {
  const list = await read($, skills)
  const ids = await read($, picked)
  const more = await read($, extras)
  if (ids.length === 0 && more.length === 0) {
    await update($, status, () => '스킬을 하나 이상 고르세요. 스킬 없이 요청만 보내면 자동 추천 모드로 진행돼요.')
    return
  }
  // 입력창에 적어 둔 요청은 살린다. 전에 넣은 조합 줄이 있으면 '요청:' 뒤만 남긴다.
  const request = await draftOf($)
  const cmd = await routerCommand($)
  await fill($, buildPrompt(cmd, list, ids, more, analyse(list, ids), request), '입력창에 넣었어요. 요청을 적고 보내세요.')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'skill-picker',
      description: 'UI/UX 스킬 조합 패널을 연다',
    })
    await load($)
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'skill-picker' }, async $ => {
    await load($)
    await $.ui.open({ id: PANE, title: TITLE })

    return { text: 'UI/UX 스킬 조합 패널을 열었어요.' }
  })

  // 라우터가 새 스킬을 등록하면 그 턴이 끝날 때 패널에 바로 나오게 한다.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await load($, true)

    return result
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const list = await read($, skills)
    const ids = await read($, picked)
    const away = await read($, outside)
    const more = await read($, extras)
    const note = await read($, status)
    const isOutsideOpen = await read($, showOutside)
    const check = analyse(list, ids)
    const totalPicked = ids.length + more.length
    const nonAuditCount = ids.filter(id => list.find(s => s.id === id)?.phase !== '4_audit').length + more.length

    const toggle = (id: string) =>
      update($, picked, cur => (cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]))
    const toggleExtra = (id: string) =>
      update($, extras, cur => (cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]))
    const sourceOf = (x: Outside) => (x.from === 'folder' ? `${SKILLS_DIR}/${x.id}/SKILL.md` : `제외 목록의 ${x.id}`)

    return (
      <Box flexDirection="column" gap="md">
        <Text dimColor size="footnote">
          원하는 스킬을 골라 직접 조합 모드를 시작해요. 비워 둔 단계는 아래 후보로 채워요.
        </Text>

        {PHASES.map(([phase, label], i) => {
          const rows = list.filter(s => s.phase === phase).sort(byPriority)
          return (
            <Box key={`phase-${phase}`} flexDirection="column" gap="xs">
              <Text weight="semibold">
                {i + 1}. {label}
              </Text>
              {rows.length === 0 && (
                <Text key={`empty-${phase}`} dimColor size="footnote">
                  등록된 스킬 없음
                </Text>
              )}
              {rows.map(s => {
                const stack = stackNote(s)
                return (
                  <Box key={`skill-${s.id}`} flexDirection="column">
                    <Button key={`pick-${s.id}`} plain onPress={() => toggle(s.id)}>
                      {`${ids.includes(s.id) ? '☑' : '☐'} ${s.id}${stack ? ` · ${stack}` : ''}`}
                    </Button>
                    <Text dimColor size="footnote">
                      {s.strengths[0] ?? ''}
                    </Text>
                  </Box>
                )
              })}
            </Box>
          )
        })}

        <Box flexDirection="column" gap="xs">
          <Text weight="semibold">
            {totalPicked > 0 ? `조합 확인 (${totalPicked}개 선택)` : '조합 확인'}
          </Text>
          {totalPicked === 0 && (
            <Text dimColor size="footnote">
              아직 고른 스킬이 없어요. 스킬 없이 보내면 자동 추천 모드로 시안을 먼저 보여 줘요.
            </Text>
          )}
          {ids.length > 0 && (
            <Text dimColor size="footnote">
              {`선택: ${ids.join(', ')}`}
            </Text>
          )}
          {more.length > 0 && (
            <Text dimColor size="footnote">
              {`이번에만: ${more.join(', ')}. 레지스트리 밖이라 충돌은 라우터가 SKILL.md를 읽고 확인해요.`}
            </Text>
          )}
          {nonAuditCount > MAX_RECOMMENDED && (
            <Text color="warning" size="footnote">
              {`권장 ${MAX_RECOMMENDED}개(검수 제외)를 넘겼어요. 직접 고른 스킬은 그대로 적용되지만 지침이 길어질 수 있어요.`}
            </Text>
          )}
          {check.conflicts.map(([a, b]) => (
            <Text key={`conflict-${a}-${b}`} color="warning" size="footnote">
              {`⚠ ${a}와 ${b}는 지침이 상충해요. 보내면 라우터가 어느 쪽을 메인으로 둘지 물어요.`}
            </Text>
          ))}
          {check.sameCluster.map(([a, b, c]) => (
            <Text key={`cluster-${a}-${b}`} color="warning" size="footnote">
              {`⚠ ${a}와 ${b}는 같은 역할(${c})이에요. 보내면 라우터가 하나를 메인으로 고르게 해요.`}
            </Text>
          ))}
          {ids.length > 0 && check.conflicts.length === 0 && check.sameCluster.length === 0 && (
            <Text color="success" size="footnote">
              충돌 없음
            </Text>
          )}
          {ids.length > 0 &&
            check.fills.map(f => (
              <Text key={`fill-${f.phase}`} dimColor size="footnote">
                {f.skill
                  ? `빈 단계(${phaseLabel(f.phase)}): ${f.skill.id} 후보${stackNote(f.skill) ? ` (${stackNote(f.skill)})` : ''}`
                  : `빈 단계(${phaseLabel(f.phase)}): 맞는 스킬 없음`}
              </Text>
            ))}
        </Box>

        <Box flexDirection="column" gap="xs">
          <Box flexDirection="row" gap="sm" flexWrap="wrap">
            <Button key="send" variant={totalPicked > 0 ? 'primary' : undefined} onPress={() => send($)}>
              입력창에 넣기
            </Button>
            <Button
              key="clear"
              onPress={async () => {
                await update($, picked, () => [])
                await update($, extras, () => [])
              }}
            >
              선택 지우기
            </Button>
          </Box>
          {note !== '' && (
            <Text dimColor size="footnote">
              {note}
            </Text>
          )}
        </Box>

        <Box flexDirection="column" gap="xs">
          <Button
            key="toggle-outside"
            plain
            onPress={() => update($, showOutside, cur => !cur)}
          >
            {`${isOutsideOpen ? '▾' : '▸'} 레지스트리 밖 스킬 (${away.length}개)${more.length > 0 ? ` · ${more.length}개 선택` : ''}`}
          </Button>
          {isOutsideOpen && (
            <Box flexDirection="column" gap="xs">
              <Text dimColor size="footnote">
                체크하면 등록하지 않고 이번 조합에만 넣어요. 계속 쓰려면 [등록 요청]을 누르세요.
              </Text>
              {away.length === 0 && (
                <Text dimColor size="footnote">
                  레지스트리 밖 스킬 없음
                </Text>
              )}
              {away.map(x => (
                <Box key={`outside-${x.id}`} flexDirection="column">
                  <Box flexDirection="row" gap="sm" flexWrap="wrap">
                    <Button key={`extra-${x.id}`} plain onPress={() => toggleExtra(x.id)}>
                      {`${more.includes(x.id) ? '☑' : '☐'} ${x.id}`}
                    </Button>
                    <Button key={`reg-${x.id}`} onPress={() => requestRegister($, sourceOf(x))}>
                      등록 요청
                    </Button>
                  </Box>
                  <Text dimColor size="footnote">
                    {x.reason}
                  </Text>
                </Box>
              ))}
            </Box>
          )}
        </Box>

        <Box flexDirection="column" gap="xs">
          <Text weight="semibold">새 스킬 등록 및 관리</Text>
          <Text dimColor size="footnote">
            깃허브 주소, SKILL.md 경로, 설치된 스킬 이름 중 하나를 적고 Enter를 누르면 등록 요청이 입력창에 들어가요.
          </Text>
          <Input
            key="add-source"
            label="출처"
            placeholder="https://github.com/… 또는 경로·스킬 이름"
            submitLabel="등록 요청"
            onSubmit={value => requestRegister($, value)}
          />
          <Box flexDirection="row" gap="sm">
            <Button key="reload" onPress={() => load($)}>
              레지스트리 다시 읽기
            </Button>
          </Box>
        </Box>
      </Box>
    )
  })
}
