"""skills_registry.json 검증: 필드, 값 범위, 충돌 대칭, 로딩 경로.

사용: python scripts/validate_registry.py [레지스트리 경로]
오류가 있으면 종료 코드 1.
"""
import json
import sys
from pathlib import Path

PHASES = {"1_direction", "2_tokens", "3_layout", "4_audit"}
REQUIRED = ["id", "load", "phase", "cluster", "strengths", "triggers",
            "stack", "conflicts_with", "priority"]

here = Path(__file__).resolve().parent.parent
reg_path = Path(sys.argv[1]) if len(sys.argv) > 1 else here / "skills_registry.json"
reg = json.loads(reg_path.read_text(encoding="utf-8"))

# path_base는 절대 경로이거나, 프로젝트 폴더 기준 상대 경로(".claude/skills")다.
# 레지스트리가 <프로젝트>/.claude/skills/ui-ux-router/ 안에 있으면 그 프로젝트를, 아니면 지금 폴더를 기준으로 삼는다.
reg_dir = reg_path.resolve().parent
project = reg_dir.parents[2] if reg_dir.parent.name == "skills" and reg_dir.parents[1].name == ".claude" else Path.cwd()
base = Path(reg.get("path_base", ".claude/skills"))
if not base.is_absolute():
    base = project / base
if not base.is_dir():
    base = reg_dir.parent

errors, warnings = [], []
skills = reg.get("skills", [])
ids = [s.get("id") for s in skills]
by_id = {s.get("id"): s for s in skills}

for dup in {i for i in ids if ids.count(i) > 1}:
    errors.append(f"id 중복: {dup}")

for s in skills:
    sid = s.get("id", "?")
    for key in REQUIRED:
        if key not in s:
            errors.append(f"{sid}: '{key}' 없음")
    if s.get("phase") not in PHASES:
        errors.append(f"{sid}: phase '{s.get('phase')}'는 {sorted(PHASES)} 중 하나여야 함")
    p = s.get("priority")
    if not isinstance(p, int) or isinstance(p, bool) or not 1 <= p <= 100:
        errors.append(f"{sid}: priority는 1~100 정수여야 함 (지금 {p!r})")
    if len(s.get("strengths", [])) != 3:
        warnings.append(f"{sid}: strengths가 3개가 아님 ({len(s.get('strengths', []))}개)")
    if not s.get("triggers"):
        errors.append(f"{sid}: triggers가 비어 있음")
    for other in s.get("conflicts_with", []):
        if other == sid:
            errors.append(f"{sid}: 자기 자신과 충돌로 표시됨")
        elif other not in by_id:
            errors.append(f"{sid}: conflicts_with의 '{other}'가 레지스트리에 없음")
        elif sid not in by_id[other].get("conflicts_with", []):
            errors.append(f"{sid} ↔ {other}: 충돌이 한쪽에만 적혀 있음")
    load = s.get("load", {})
    if load.get("type") == "file":
        f = base / load.get("path", "")
        if not f.is_file():
            errors.append(f"{sid}: 파일 없음 {f}")
    elif load.get("type") != "skill":
        errors.append(f"{sid}: load.type은 'file' 또는 'skill'")

clusters = {}
for s in skills:
    clusters.setdefault(s.get("cluster"), []).append(s)
for name, members in clusters.items():
    pr = [m.get("priority") for m in members]
    if len(pr) != len(set(pr)):
        warnings.append(f"클러스터 '{name}'에 같은 priority가 있어 대표를 못 고름: {pr}")

print(f"스킬 {len(skills)}개, 클러스터 {len(clusters)}개")
for name, members in sorted(clusters.items()):
    top = max(members, key=lambda m: m.get("priority", 0))
    rest = [m["id"] for m in members if m is not top]
    print(f"  {name}: 대표 {top['id']} ({top['priority']})" + (f", 후순위 {rest}" if rest else ""))
for w in warnings:
    print("경고:", w)
for e in errors:
    print("오류:", e)
print("통과" if not errors else f"실패 (오류 {len(errors)}개)")
sys.exit(1 if errors else 0)
