const fs = require('fs');
const path = require('path');

/**
 * Automatically detects backend language, framework, ORM/database, auth,
 * upload middleware, and third-party integrations across common stacks.
 */
function detectBackendStack(repoRoot) {
  const findings = {
    stacks: [],
    primaryStack: null,
    databases: new Set(),
    authMechanisms: new Set(),
    uploadHandlers: new Set(),
    integrations: new Set(),
    apiDocs: [],
  };

  const walk = (dir, depth = 0) => {
    if (depth > 4) return [];
    let out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build', 'venv', '.venv', '__pycache__', 'Vulnerability Test Results', 'agroguard-ai', 'android', 'ios', 'selenium-tests', 'appium-tests', 'load-tests', 'scripts'].includes(entry.name)) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out = out.concat(walk(full, depth + 1));
      else out.push(full);
    }
    return out;
  };

  const files = walk(repoRoot);
  const rel = (p) => path.relative(repoRoot, p).replace(/\\/g, '/');

  for (const file of files) {
    const name = path.basename(file).toLowerCase();
    const relPath = rel(file);

    if (name === 'package.json' && !relPath.includes('frontend') && !relPath.includes('selenium-tests') && !relPath.includes('appium-tests') && !relPath.includes('load-tests') && !relPath.includes('scripts/security')) {
      try {
        const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
        const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
        let framework = 'Node.js';
        if (deps['@nestjs/core']) framework = 'NestJS';
        else if (deps.express) framework = `Express (${deps.express})`;
        else if (deps.fastify) framework = 'Fastify';

        findings.stacks.push({
          language: 'JavaScript / Node.js',
          framework,
          manifest: relPath,
          moduleType: pkg.type || 'commonjs',
        });

        if (deps['sql.js'] || deps.sqlite3 || deps['better-sqlite3']) findings.databases.add('SQLite (sql.js WebAssembly)');
        if (deps.pg) findings.databases.add('PostgreSQL');
        if (deps.mysql || deps.mysql2) findings.databases.add('MySQL');
        if (deps.mongoose || deps.mongodb) findings.databases.add('MongoDB');
        if (deps.prisma || deps.sequelize || deps.typeorm) findings.databases.add('ORM (Prisma/Sequelize/TypeORM)');
        if (deps.jsonwebtoken) findings.authMechanisms.add(`JWT (${deps.jsonwebtoken})`);
        if (deps.multer) findings.uploadHandlers.add(`Multer (${deps.multer})`);
        if (deps['@google/generative-ai']) findings.integrations.add('Google Gemini Generative AI');
        if (deps.nodemailer) findings.integrations.add('Nodemailer (SMTP Email OTP)');
        if (deps.twilio) findings.integrations.add('Twilio (SMS OTP)');
      } catch {
        // ignore invalid package.json
      }
    }

    if (name === 'requirements.txt' || name === 'pyproject.toml') {
      const txt = fs.readFileSync(file, 'utf8').toLowerCase();
      let framework = 'Python';
      if (txt.includes('fastapi')) framework = 'FastAPI';
      else if (txt.includes('django')) framework = 'Django';
      else if (txt.includes('flask')) framework = 'Flask';
      findings.stacks.push({ language: 'Python', framework, manifest: relPath });
      if (txt.includes('sqlalchemy')) findings.databases.add('SQLAlchemy ORM');
      if (txt.includes('pymysql')) findings.databases.add('MySQL (PyMySQL)');
      if (txt.includes('python-jose')) findings.authMechanisms.add('python-jose JWT');
      if (txt.includes('passlib')) findings.authMechanisms.add('passlib[bcrypt]');
      if (txt.includes('tensorflow') || txt.includes('scikit-learn')) findings.integrations.add('Scikit-learn / TensorFlow ML');
    }

    if (name === 'pom.xml' || name === 'build.gradle') {
      findings.stacks.push({ language: 'Java / Kotlin', framework: 'Spring Boot', manifest: relPath });
    }
    if (name === 'go.mod') {
      findings.stacks.push({ language: 'Go', framework: 'Go HTTP / Gin', manifest: relPath });
    }
    if (name === 'gemfile') {
      findings.stacks.push({ language: 'Ruby', framework: 'Ruby on Rails', manifest: relPath });
    }
    if (name === 'composer.json') {
      findings.stacks.push({ language: 'PHP', framework: 'Laravel / Symfony', manifest: relPath });
    }
    if (name.endsWith('.csproj')) {
      findings.stacks.push({ language: 'C#', framework: 'ASP.NET Core', manifest: relPath });
    }
    if (['openapi.json', 'openapi.yaml', 'swagger.json', 'swagger.yaml'].includes(name)) {
      findings.apiDocs.push(relPath);
    }
  }

  findings.stacks.sort((a, b) => {
    const score = (s) => (s.manifest.startsWith('backend/') ? 2 : 0) + (s.framework !== 'Node.js' && s.framework !== 'Python' ? 1 : 0);
    return score(b) - score(a);
  });
  findings.primaryStack = findings.stacks[0] || { language: 'Unknown', framework: 'Unknown' };
  return {
    ...findings,
    databases: [...findings.databases],
    authMechanisms: [...findings.authMechanisms],
    uploadHandlers: [...findings.uploadHandlers],
    integrations: [...findings.integrations],
  };
}

module.exports = { detectBackendStack };

if (require.main === module) {
  const root = process.argv[2] || path.resolve(__dirname, '../..');
  console.log(JSON.stringify(detectBackendStack(root), null, 2));
}
