# oss-week8-packages

AI 오픈소스 소프트웨어 Week 8 과제: **GitHub Packages로 의존성 관리하기**

| TASK | 내용 | 관련 파일 |
| --- | --- | --- |
| 01 | npm 패키지를 GitHub Packages에 배포하고 버전 올리기 (1.0.0 → 1.0.1) | `package.json`, `.npmrc`, `.github/workflows/publish-npm.yml` |
| 02 | Docker 이미지 자동 빌드/푸시(ghcr.io) 후 로컬에서 실행 확인 | `Dockerfile`, `docker-compose.yml`, `.github/workflows/docker-publish.yml` |
| 03 | Dependabot 정책(스케줄/그룹/무시 조건)과 minor/patch 자동 머지 | `.github/dependabot.yml`, `.github/workflows/dependabot-auto-merge.yml` |
| 04 | npm audit / Snyk / CodeQL 보안 스캔 결과를 리포트와 Issue로 자동화 | `.github/workflows/security-scan.yml`, `scripts/security-report.js` |

---

## TASK 01. npm 패키지 배포 (GitHub Packages)

- `package.json`
  - `"name": "@lee12sen/oss-week8-packages"`: GitHub 계정명을 `@scope`로 사용
  - `"publishConfig": { "registry": "https://npm.pkg.github.com" }`
- `.npmrc`: `@lee12sen:registry=https://npm.pkg.github.com`. 토큰은 저장소에 커밋하지 않음

### 로컬 배포 (1.0.0)
```bash
npm login --registry=https://npm.pkg.github.com   # Password 칸에 PAT(write:packages) 입력
npm run build
npm publish                                       # + @lee12sen/oss-week8-packages@1.0.0
```

### 버전을 올리고 CI로 배포 (1.0.1)
```bash
npm version patch          # 1.0.0 -> 1.0.1, 커밋과 v1.0.1 태그 생성
git push --follow-tags
gh release create v1.0.1 --generate-notes   # Release가 만들어지면 publish-npm.yml 실행
```

### 설치해서 써보기
```bash
echo "@lee12sen:registry=https://npm.pkg.github.com" >> .npmrc
npm install @lee12sen/oss-week8-packages
node -e "require('@lee12sen/oss-week8-packages').awesomeFunction()"
```

## TASK 02. Docker 이미지 빌드/푸시

- `main`에 push하면 `docker-publish.yml`이 `ghcr.io/lee12sen/oss-week8-packages:latest`(와 커밋 SHA 태그)를 빌드해서 푸시함
- 워크플로우 마지막 단계에서 푸시된 이미지를 실행하고 `/health`를 호출해 정상 동작을 확인함

### 로컬 실행 확인
```bash
echo $PAT | docker login ghcr.io -u lee12sen --password-stdin   # 패키지가 Private일 때만 필요
docker run -d -p 3000:3000 ghcr.io/lee12sen/oss-week8-packages:latest
curl http://localhost:3000/          # {"message":"Hello, World!","version":"1.0.1",...}
# 또는
docker compose up -d
```

## TASK 03. Dependabot 정책

| 항목 | 설정 |
| --- | --- |
| 스케줄 | npm은 매주 월요일 09:00 (Asia/Seoul), docker와 github-actions는 매주 |
| PR 개수 제한 | `open-pull-requests-limit: 5` |
| 그룹 | 개발 의존성과 운영 의존성 각각의 minor/patch 업데이트를 하나의 PR로 묶음 |
| 무시 조건 | `express 5.x`와 모든 major 업데이트는 PR을 만들지 않음 (Breaking Change라서 사람이 직접 검토) |
| 버전 전략 | `versioning-strategy: increase` |
| 자동 머지 조건 | ① 작성자가 `dependabot[bot]`이고 ② `semver-minor` 또는 `semver-patch` 업데이트이고 ③ 필수 체크 `test`(CI)가 통과한 경우 (`gh pr merge --auto --squash`) |

> PDF 20p에 나오는 `auto-merge:` 키는 dependabot.yml에서 지원하지 않는 옵션이라 설정 오류가 납니다.
> 그래서 자동 머지는 PDF 21p 방식대로 워크플로우에서 처리했습니다.

## TASK 04. 보안 스캔 자동화

`security-scan.yml`은 push, PR, 매주 월요일 스케줄, 수동 실행 때 돌아갑니다.

1. `npm audit --audit-level=moderate`로 기본 검사를 하고, `npm audit --json > audit-report.json`으로 결과를 남김
2. Snyk(`SNYK_TOKEN` 시크릿이 있을 때만): `--severity-threshold=high`로 검사한 뒤 SARIF 파일을 **Security 탭**에 업로드
3. CodeQL로 소스 코드를 정적 분석하고 결과를 **Security 탭**에 올림
4. `scripts/security-report.js`가 Markdown 리포트를 만들고, Actions Summary와 Artifact로 남김
5. 취약점이 있으면 `security-scan` 라벨이 붙은 **Issue를 자동으로 만들거나 갱신**하고, 0건이 되면 이슈에 댓글을 남긴 뒤 자동으로 닫음

### 시연 시나리오
`express@4.18.2`를 일부러 고정해 두었습니다 (취약점 7건).
1. 스캔이 이슈 "🔒 [Security] 의존성 취약점 N건 발견"을 자동으로 만듦
2. Dependabot이 express를 4.x 최신 버전으로 올리는 minor PR을 만들고, CI가 통과하면 자동 머지됨
3. 개발 의존성 `nodemon`에서 쓰는 `minimatch`의 moderate 취약점 2건이 남음. nodemon 최신 버전도 `^10`을 요구하는데 패치 버전은 11.x에만 있어서 Dependabot 보안 업데이트가 실패함
   → `package.json`의 `"overrides": { "minimatch": "^11.0.9" }`로 강제로 올린 뒤 nodemon이 정상 동작하는지 확인함
4. main에서 다시 스캔하면 취약점이 0건이 되어 이슈가 자동으로 닫힘 (#2: 7건 → 2건 → 0건, 자동 종료)
