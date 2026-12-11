# ui-ux-router

UI/UX 작업을 할 때 모아 둔 스킬을 한꺼번에 불러오지 않고, 요청에 맞는 스킬만 골라 조합하는 Claude Code 플러그인입니다. 두 가지가 들어 있습니다.

- **ui-ux-router 스킬:** 스킬마다 단계(phase), 역할 묶음(cluster), 강점, 충돌, 우선순위를 적어 둔 레지스트리(`skills_registry.json`)를 먼저 보고, 요청에 맞는 스킬을 최대 3개까지 고릅니다. 시안 2~3개와 질문을 먼저 보여 주는 자동 추천 모드와, 사용자가 스킬을 직접 고르는 직접 조합 모드가 있습니다.
- **ui-skill-picker 패널:** Claude Code 채팅 옆에 뜨는 패널입니다. 레지스트리의 스킬을 단계별로 체크하면 충돌과 같은 역할 묶음을 바로 경고하고, 비어 있는 단계에 넣을 후보를 우선순위 순으로 보여 준 뒤, 고른 조합을 입력창에 넣어 줍니다.

<img src="docs/panel.png" alt="채팅 옆에 뜬 UI/UX 스킬 조합 패널" width="360">

## 설치

터미널에서 Claude Code를 열고 입력합니다.

```
/plugin install ui-skill-picker --marketplace rkdxodb/ui-ux-router
```

마켓플레이스를 추가할지 물으면 `y`를 누르고, 설치 범위는 Enter로 고릅니다(맨 위가 사용자 범위).

셸에서 설치할 때:

```
claude plugin install ui-skill-picker --marketplace rkdxodb/ui-ux-router
```

데스크톱 앱에서는 `/plugin`이 동작하지 않습니다. 입력창 옆 + → Plugins → Add marketplace에 `rkdxodb/ui-ux-router`를 넣은 뒤 Add plugin으로 설치합니다.

## 함께 쓰는 스킬

레지스트리에 등록된 스킬 다섯 개는 이 저장소에 들어 있지 않습니다. 쓰려는 스킬을 만든 곳에서 받아 프로젝트의 `.claude/skills/<폴더 이름>/`에 두세요. 없는 스킬은 라우터가 조합에서 빼고, 받을 곳을 알려 줍니다.

| 스킬 | 단계 | 폴더 이름 | 받을 곳 |
| --- | --- | --- | --- |
| frontend-design | 1_direction (미학·컨셉) | frontend-design | [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) |
| dataviz | 2_tokens (컬러·폰트·간격) | 받을 필요 없음 | Claude Code 기본 제공 스킬 |
| vercel-react-best-practices | 3_layout (컴포넌트·반응형) | vercel-react-best-practices | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) |
| web-design-guidelines | 4_audit (접근성·품질 검수) | web-design-guidelines | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) |
| webapp-testing | 4_audit (접근성·품질 검수) | webapp-testing | [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/webapp-testing) |

## 사용법

- **패널:** 세션을 시작하면 채팅 옆에 열립니다. 닫았으면 `/skill-picker`로 다시 엽니다. 스킬을 체크하고 **입력창에 넣기**를 누르면 직접 조합 모드 요청이 입력창에 들어가고, 먼저 적어 둔 요청은 맨 끝 `요청:` 줄에 남습니다. 확인하고 보내면 됩니다.
- **스킬만 쓸 때:** 화면·대시보드·UI 리뷰 같은 요청을 하면 Claude가 이 스킬을 먼저 씁니다. 직접 부르려면 `/ui-skill-picker:ui-ux-router`를 입력합니다.

## 레지스트리와 새 스킬 등록

플러그인에는 기본 레지스트리(`skills/ui-ux-router/skills_registry.json`)가 들어 있습니다. 라우터는 처음 쓸 때 이 파일을 프로젝트의 `.claude/skills/ui-ux-router/skills_registry.json`으로 복사하고, 그 뒤로는 복사본을 읽고 고칩니다. 그래서 플러그인을 업데이트해도 등록한 스킬은 그대로 남습니다. 패널은 프로젝트 쪽 파일이 있으면 그것을, 없으면 기본 레지스트리를 읽습니다.

새 스킬은 패널 맨 아래 **새 스킬 등록** 칸이나 채팅으로 추가합니다. 깃허브 저장소 주소, `SKILL.md` 경로, 설치된 스킬 이름 중 하나를 주면 라우터가 본문을 읽고 단계, 역할 묶음, 충돌, 우선순위를 정해 레지스트리에 적은 뒤 `scripts/validate_registry.py`로 검사합니다. 등록하지 않고 이번 작업에만 같이 쓸 수도 있습니다.

## 폴더 구성

```
.claude-plugin/        플러그인·마켓플레이스 설정
hooks/register.tsx     사이드 패널 (Claude Code 플러그인 API, TypeScript·JSX)
skills/ui-ux-router/   라우터 스킬, 기본 레지스트리, 레지스트리 검사 스크립트(Python)
tests/                 패널 테스트 (claude plugin test .)
docs/panel.png         패널 화면
```
