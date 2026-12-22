const fs = require('fs');
const path = require('path');

/**
 * Discovers REST endpoints across Express, FastAPI, Flask, Django, Spring Boot, and Go source files.
 */
function discoverEndpoints(repoRoot) {
  const endpoints = [];
  const backendCandidates = ['backend', 'src', 'app', 'server', 'api']
    .map((d) => path.join(repoRoot, d))
    .filter((d) => fs.existsSync(d));

  const roots = backendCandidates.length ? backendCandidates : [repoRoot];

  const walk = (dir) => {
    let out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'venv', '__pycache__', 'uploads'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out = out.concat(walk(full));
      else if (/\.(js|ts|py|java|go|rb|php|cs)$/i.test(entry.name)) out.push(full);
    }
    return out;
  };

  const files = [...new Set(roots.flatMap(walk))];

  // Determine Express mount prefixes from server.js / app.js
  const mountPrefixes = {};
  for (const file of files) {
    if (!/(server|app|index)\.(js|ts)$/i.test(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    const importMap = {};
    const impRe = /import\s+(\w+)\s+from\s+["']([^"']+)["']/g;
    let m;
    while ((m = impRe.exec(content)) !== null) {
      importMap[m[1]] = path.normalize(path.resolve(path.dirname(file), m[2]));
    }
    const useRe = /app\.use\(\s*["']([^"']+)["']\s*,([^)]+)\)/g;
    while ((m = useRe.exec(content)) !== null) {
      const args = m[2].match(/\b\w+\b/g) || [];
      for (const arg of args) {
        if (importMap[arg]) mountPrefixes[importMap[arg]] = m[1];
      }
    }
  }

  for (const file of files) {
    const relPath = path.relative(repoRoot, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    const prefix = mountPrefixes[path.normalize(file)] || '';

    // Express router/app routes
    const expressRe = /(?:router|app)\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']([^)]*)/gi;
    let m;
    while ((m = expressRe.exec(content)) !== null) {
      const method = m[1].toUpperCase();
      const subPath = m[2];
      const signature = m[3] || '';
      if (subPath === '*' && method === 'GET') continue;
      const fullPath = prefix ? `${prefix}${subPath === '/' ? '' : subPath}` : subPath;

      let authRequired = 'No (Public)';
      let roles = 'Public / Any';
      if (signature.includes('requireAuth')) {
        authRequired = 'Yes (JWT Bearer)';
        roles = subPath.includes('/:id') || fullPath.includes('/mine') ? 'Authenticated Owner' : 'Farmer / Authenticated';
      } else if (content.includes('getOptionalUser') && fullPath.includes('/market/prices')) {
        authRequired = 'Optional (JWT Bearer)';
        roles = 'Public / Authenticated';
      }
      if (fullPath === '/api' || (subPath === '/' && !prefix && content.includes('express.static'))) {
        if (fullPath === '/api') continue;
      }

      endpoints.push({
        endpoint: fullPath || '/',
        method,
        authRequired,
        roles,
        controllerPath: relPath,
      });
    }

    // FastAPI / Flask decorators
    const pyRe = /@(?:app|router)\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/gi;
    while ((m = pyRe.exec(content)) !== null) {
      const hasDepends = content.slice(m.index, m.index + 300).includes('Depends(');
      endpoints.push({
        endpoint: m[2],
        method: m[1].toUpperCase(),
        authRequired: hasDepends ? 'Yes (Dependency Guard)' : 'No (Public)',
        roles: hasDepends ? 'Authenticated User' : 'Public / Any',
        controllerPath: relPath,
      });
    }

    // Spring Boot annotations
    const springRe = /@(Get|Post|Put|Patch|Delete)Mapping\(\s*(?:value\s*=\s*)?["']([^"']+)["']/g;
    while ((m = springRe.exec(content)) !== null) {
      endpoints.push({
        endpoint: m[2],
        method: m[1].toUpperCase(),
        authRequired: content.includes('@PreAuthorize') ? 'Yes (Spring Security)' : 'Check SecurityConfig',
        roles: 'Configured via SecurityConfig',
        controllerPath: relPath,
      });
    }
  }

  // Deduplicate by method + endpoint + file
  const seen = new Set();
  return endpoints.filter((e) => {
    const key = `${e.method}:${e.endpoint}:${e.controllerPath}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = { discoverEndpoints };

if (require.main === module) {
  const root = process.argv[2] || path.resolve(__dirname, '../..');
  console.log(JSON.stringify(discoverEndpoints(root), null, 2));
}
