# ui-ux-router

UI/UX 작업을 할 때 모아 둔 스킬을 한꺼번에 불러오지 않고, 요청에 맞는 스킬만 골라 조합하는 Claude Code 플러그인입니다.

## 만든 이유

UI/UX 스킬을 여러 개 설치해 두면 작업과 관계없는 스킬 지침까지 매번 읽혀서 정작 중요한 지시가 묻힙니다. 디자인 방향, 차트 규칙, 성능 최적화 지침이 한꺼번에 끼어들면 서로 부딪히는 결과가 나오기도 합니다.

그래서 스킬 본문을 바로 읽지 않고, 스킬마다 단계(`phase`), 역할 묶음(`cluster`), 충돌(`conflicts_with`), 전용 스택(`stack`), 우선순위(`priority`)를 적어 둔 레지스트리(`skills_registry.json`)를 먼저 보게 했습니다. 여기서 고른 스킬의 `SKILL.md`만 순서대로 읽습니다.

```mermaid
flowchart LR
  U["요청 또는 패널에서 고른 조합"] --> R["skills_registry.json 먼저 보기"]
  R --> F["충돌·같은 역할·스택 걸러내기<br/>(검수 스킬 빼고 최대 3개)"]
  F --> M1["직접 조합 모드<br/>(사이드 패널)"]
  F --> M2["자동 추천 모드<br/>(A/B/C 시안 + 질문)"]
  M1 --> L["고른 SKILL.md만 순서대로 읽기<br/>1_direction → 2_tokens → 3_layout"]
  M2 --> L
  L --> C["구현한 뒤 4_audit 스킬로 검수"]
```

## 들어 있는 것

- **ui-ux-router 스킬:** 레지스트리를 보고 요청에 맞는 스킬을 최대 3개까지 고릅니다. 시안 2~3개와 질문을 먼저 보여 주는 자동 추천 모드와, 사용자가 스킬을 직접 고르는 직접 조합 모드가 있습니다.
- **ui-skill-picker 패널:** Claude Code 채팅 옆에 뜨는 패널입니다. 스킬을 단계별로 체크하면 충돌, 같은 역할 묶음, 권장 개수(검수 빼고 3개)를 넘었는지 바로 알려 주고, 비어 있는 단계에 넣을 후보를 보여 준 뒤 고른 조합을 입력창에 넣어 줍니다.

## 화면

### 시안 비교 (예시 데모)

자동 추천 모드가 시안을 어떤 식으로 보여 주는지 설명하려고 따로 만든 예시 화면입니다. 라우터를 실행해서 나온 결과가 아니고, 가게 이름과 숫자도 지어낸 것입니다. 같은 요청에 스킬 조합을 달리한 세 방향(종이 장부형, 카운터 POS형, 고대비 현장형)을 놓고, 오른쪽에서 적용한 스킬과 컬러 토큰, 고를 때 보낼 문구를 확인합니다.

<img src="docs/demo-single.png" alt="예시 데모: A안 종이 장부형과 오른쪽 스킬·컬러 정보" width="100%">

<details>
  <summary>세 시안을 나란히 놓은 화면</summary>
  <img src="docs/demo-compare.png" alt="예시 데모: A안, B안, C안을 나란히 놓은 화면" width="100%">
</details>

[docs/demo-options-preview.html](docs/demo-options-preview.html)을 내려받아 브라우저로 열면 A/B/C 탭 전환, 세 개 나란히 보기, 문구 복사를 직접 해 볼 수 있습니다.

### 사이드 패널

<img src="docs/panel.png" alt="채팅 옆에 뜬 UI/UX 스킬 조합 패널" width="340">

이 캡처는 아래 변경 전 화면이라 '레지스트리 밖 스킬'이 펼쳐진 채 위쪽에 있습니다. 지금 패널은 이렇게 바뀌었습니다.

- '조합 확인'과 **입력창에 넣기**를 '레지스트리 밖 스킬'보다 위로 올려, 스크롤하지 않고 바로 누를 수 있습니다.
- '레지스트리 밖 스킬'은 처음에 접혀 있고, `SKILL.md`가 없는 폴더는 목록에 나오지 않습니다.
- 빈 단계는 `4_audit` 대신 '접근성·품질 검수'처럼 한글 단계 이름으로 보여 줍니다.
- 레지스트리 JSON이 깨졌을 때는 파일이 없을 때와 다른 안내를 보여 줍니다.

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

- **패널:** 세션을 시작하면 채팅 옆에 열립니다. 닫았으면 `/skill-picker`로 다시 엽니다. 스킬을 체크하고 **입력창에 넣기**를 누르면 직접 조합 모드 요청이 입력창에 들어가고, 먼저 적어 둔 요청은 맨 끝 `요청:` 줄에 남습니다. 스킬을 고르지 않고 요청만 보내면 자동 추천 모드로 진행됩니다.
- **스킬만 쓸 때:** 화면·대시보드·UI 리뷰 같은 요청을 하면 Claude가 이 스킬을 먼저 씁니다. 직접 부르려면 `/ui-skill-picker:ui-ux-router`를 입력합니다.

## 레지스트리와 새 스킬 등록

플러그인에는 기본 레지스트리(`skills/ui-ux-router/skills_registry.json`)가 들어 있습니다. 라우터는 처음 쓸 때 이 파일을 프로젝트의 `.claude/skills/ui-ux-router/skills_registry.json`으로 복사하고, 그 뒤로는 복사본을 읽고 고칩니다. 그래서 플러그인을 업데이트해도 등록한 스킬은 그대로 남습니다. 패널은 프로젝트 쪽 파일이 있으면 그것을, 없으면 기본 레지스트리를 읽습니다.

새 스킬은 패널 맨 아래 **새 스킬 등록 및 관리** 칸이나 채팅으로 추가합니다. 깃허브 저장소 주소, `SKILL.md` 경로, 설치된 스킬 이름 중 하나를 주면 라우터가 본문을 읽고 단계, 역할 묶음, 충돌, 우선순위를 정해 레지스트리에 적은 뒤 검사합니다. 등록하지 않고 이번 작업에만 같이 쓸 수도 있습니다.

## 테스트

```
# 패널 테스트 3개 (Claude Code 필요)
claude plugin test .

# 레지스트리 검사: 필수 항목, 값 범위, 충돌이 양쪽에 적혔는지, 스킬 파일이 있는지 (Python 3)
python skills/ui-ux-router/scripts/validate_registry.py .claude/skills/ui-ux-router/skills_registry.json
```

## 폴더 구성

```
.claude-plugin/                 플러그인·마켓플레이스 설정
hooks/register.tsx              사이드 패널 (Claude Code 플러그인 API, TypeScript·JSX)
skills/ui-ux-router/            라우터 스킬, 기본 레지스트리, 레지스트리 검사 스크립트(Python)
tests/picker.test.tsx           패널 테스트
docs/panel.png                  사이드 패널 화면
docs/demo-options-preview.html  시안 비교 예시 데모
docs/demo-single.png            예시 데모: 하나씩 보기
docs/demo-compare.png           예시 데모: 세 개 나란히 보기
```

## 라이선스

[MIT](LICENSE)
