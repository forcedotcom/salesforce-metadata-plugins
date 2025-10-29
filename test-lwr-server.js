/**
 * Test script to manually start LWR server and see what happens
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('=== LWR Server Test ===\n');

// Paths
const pluginsRoot = __dirname;
const lwrTemplatePath = path.join(pluginsRoot, 'src/plugins/lwc/lwr-template');
const lwrCliPath = path.join(pluginsRoot, 'node_modules/lwr/build/es/cli/cli.js');
const testWorkDir = path.join(pluginsRoot, 'test-lwr-output');

console.log('1. Checking paths...');
console.log(`   Plugins root: ${pluginsRoot}`);
console.log(`   LWR template: ${lwrTemplatePath}`);
console.log(`   LWR CLI: ${lwrCliPath}`);
console.log(`   Test work dir: ${testWorkDir}`);

// Check if paths exist
if (!fs.existsSync(lwrTemplatePath)) {
  console.error('❌ LWR template not found!');
  process.exit(1);
}
console.log('   ✓ Template exists');

if (!fs.existsSync(lwrCliPath)) {
  console.error('❌ LWR CLI not found!');
  process.exit(1);
}
console.log('   ✓ LWR CLI exists');

// Create test work directory
console.log('\n2. Setting up test workspace...');
if (fs.existsSync(testWorkDir)) {
  fs.rmSync(testWorkDir, { recursive: true, force: true });
}

// Copy template
function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === 'node_modules') continue;

    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDirectory(lwrTemplatePath, testWorkDir);
console.log('   ✓ Template copied');

// Create symlink to node_modules
const nodeModulesLink = path.join(testWorkDir, 'node_modules');
const nodeModulesTarget = path.join(pluginsRoot, 'node_modules');
fs.symlinkSync(nodeModulesTarget, nodeModulesLink, 'junction');
console.log('   ✓ node_modules linked');

// Check if lwr.config.json exists
const lwrConfigPath = path.join(testWorkDir, 'lwr.config.json');
if (!fs.existsSync(lwrConfigPath)) {
  console.error('❌ lwr.config.json not found in test directory!');
  process.exit(1);
}
console.log('   ✓ lwr.config.json exists');

// Start LWR server
console.log('\n3. Starting LWR server...');
console.log(`   Command: node ${lwrCliPath} dev --port 3334`);
console.log(`   Working directory: ${testWorkDir}\n`);

const lwrProcess = spawn(process.execPath, [lwrCliPath, 'dev', '--port', '3334'], {
  cwd: testWorkDir,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    NODE_OPTIONS: '--no-warnings',
    NODE_PATH: path.join(pluginsRoot, 'node_modules'),
  },
});

lwrProcess.stdout.on('data', (data) => {
  const output = data.toString();
  console.log('[STDOUT]', output.trim());

  if (output.includes('Application is available')) {
    console.log('\n✅ SUCCESS! LWR server started successfully!');
    console.log('You can test it by opening: http://localhost:3334');
    console.log('\nPress Ctrl+C to stop the server.');
  }
});

lwrProcess.stderr.on('data', (data) => {
  const message = data.toString();
  console.error('[STDERR]', message.trim());
});

lwrProcess.on('error', (error) => {
  console.error('\n❌ Process error:', error);
  process.exit(1);
});

lwrProcess.on('exit', (code) => {
  console.log(`\n[EXIT] LWR process exited with code ${code}`);

  // Cleanup
  console.log('\nCleaning up test directory...');
  if (fs.existsSync(testWorkDir)) {
    fs.rmSync(testWorkDir, { recursive: true, force: true });
  }

  process.exit(code);
});

// Timeout
setTimeout(() => {
  console.log('\n⏱️  Timeout after 30 seconds - server did not start');
  lwrProcess.kill();
}, 30000);

// Handle Ctrl+C
process.on('SIGINT', () => {
  console.log('\n\nStopping server...');
  lwrProcess.kill();
});
