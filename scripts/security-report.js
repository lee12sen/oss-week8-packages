#!/usr/bin/env node
'use strict';

/**
 * npm audit / Snyk JSON 결과를 Markdown 리포트로 변환한다.
 *   node scripts/security-report.js <audit-report.json> [snyk-report.json] > security-report.md
 * GitHub Actions 에서 실행되면 GITHUB_OUTPUT 에 total(취약점 수)을 기록한다.
 */

const fs = require('fs');

const SEVERITIES = ['critical', 'high', 'moderate', 'medium', 'low', 'info'];
const ICON = { critical: '🟥', high: '🟧', moderate: '🟨', medium: '🟨', low: '🟦', info: '⬜' };

function readJson(path) {
  if (!path || !fs.existsSync(path)) return null;
  try {
    const text = fs.readFileSync(path, 'utf8').trim();
    return text ? JSON.parse(text) : null;
  } catch (err) {
    console.error(`[security-report] ${path} 파싱 실패: ${err.message}`);
    return null;
  }
}

function auditSection(audit) {
  if (!audit) return { total: 0, md: '## npm audit\n\n결과 파일이 없습니다.\n' };

  const counts = (audit.metadata && audit.metadata.vulnerabilities) || {};
  const total = counts.total || 0;
  const lines = ['## npm audit', ''];
  lines.push('| Severity | Count |', '| --- | ---: |');
  for (const s of ['critical', 'high', 'moderate', 'low', 'info']) {
    lines.push(`| ${ICON[s]} ${s} | ${counts[s] || 0} |`);
  }
  lines.push(`| **total** | **${total}** |`, '');

  const vulns = Object.values(audit.vulnerabilities || {});
  if (vulns.length) {
    vulns.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
    lines.push('| Package | Severity | Vulnerable range | Advisory | Fix available |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const v of vulns) {
      const advisories = (v.via || [])
        .filter((x) => typeof x === 'object')
        .map((x) => `[${x.title}](${x.url})`);
      const via = advisories.length ? advisories.join('<br>') : `via ${(v.via || []).join(', ')}`;
      const fix = v.fixAvailable
        ? typeof v.fixAvailable === 'object'
          ? `✅ ${v.fixAvailable.name}@${v.fixAvailable.version}${v.fixAvailable.isSemVerMajor ? ' (major)' : ''}`
          : '✅ `npm audit fix`'
        : '❌';
      lines.push(`| \`${v.name}\` | ${ICON[v.severity] || ''} ${v.severity} | \`${v.range}\` | ${via} | ${fix} |`);
    }
    lines.push('');
  }
  return { total, md: lines.join('\n') };
}

function snykSection(snyk) {
  if (!snyk) return { total: 0, md: '## Snyk\n\nSNYK_TOKEN 이 설정되지 않았거나 결과가 없습니다.\n' };

  const results = Array.isArray(snyk) ? snyk : [snyk];
  const vulns = results.flatMap((r) => r.vulnerabilities || []);
  const unique = new Map(vulns.map((v) => [v.id, v]));
  const lines = ['## Snyk', '', `고유 취약점 수: **${unique.size}**`, ''];
  if (unique.size) {
    lines.push('| Package | Severity | Title | Snyk ID |', '| --- | --- | --- | --- |');
    for (const v of unique.values()) {
      lines.push(
        `| \`${v.packageName}@${v.version}\` | ${ICON[v.severity] || ''} ${v.severity} | ${v.title} | [${v.id}](https://security.snyk.io/vuln/${v.id}) |`
      );
    }
    lines.push('');
  }
  return { total: unique.size, md: lines.join('\n') };
}

const audit = auditSection(readJson(process.argv[2]));
const snyk = snykSection(readJson(process.argv[3]));
const total = audit.total + snyk.total;

const runUrl = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : null;

const header = [
  '# 🔒 Security Scan Report',
  '',
  `- 생성 시각: ${new Date().toISOString()}`,
  process.env.GITHUB_SHA ? `- 커밋: \`${process.env.GITHUB_SHA.slice(0, 7)}\`` : null,
  runUrl ? `- 워크플로우 실행: ${runUrl}` : null,
  `- 발견된 취약점: **${total}** (npm audit ${audit.total} / Snyk ${snyk.total})`,
  '',
  '> 해결 방법: `npm audit fix` 또는 Dependabot 보안 업데이트 PR 을 머지하세요.',
  '',
]
  .filter((l) => l !== null)
  .join('\n');

process.stdout.write(`${header}\n${audit.md}\n${snyk.md}`);

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `total=${total}\n`);
}
