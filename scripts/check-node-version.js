const { engines } = require('../package.json')
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

// 检测环境
const isCI = process.env.CI === 'true' || process.env.CONTINUOUS_INTEGRATION === 'true'
const packageManager = process.env.npm_config_user_agent?.split('/')[0] || 'npm'

// 读取推荐版本
const nvmrcPath = path.join(__dirname, '../.nvmrc')
const recommendedVersion = fs.existsSync(nvmrcPath)
  ? fs.readFileSync(nvmrcPath, 'utf-8').trim()
  : '20.11.0'

// 解析版本号
function parseVersion(versionString) {
  const cleaned = versionString.replace(/^[v>=]+/, '').trim()
  return cleaned.split('.').map(Number)
}

// 比较版本号
function isVersionSatisfied(current, required) {
  const [cMajor, cMinor = 0, cPatch = 0] = parseVersion(current)
  const [rMajor, rMinor = 0, rPatch = 0] = parseVersion(required)

  if (cMajor > rMajor) return true
  if (cMajor < rMajor) return false
  if (cMinor > rMinor) return true
  if (cMinor < rMinor) return false
  return cPatch >= rPatch
}

// 检查Node版本
const currentNodeVersion = process.version
if (!isVersionSatisfied(currentNodeVersion, engines.node)) {
  if (isCI) {
    console.error(`ERROR: Node ${currentNodeVersion} does not satisfy ${engines.node}`)
  } else {
    console.error('\n❌ Node版本不兼容\n')
    console.error(`   当前版本: ${currentNodeVersion}`)
    console.error(`   要求版本: ${engines.node}`)
    console.error('\n📋 解决方案:\n')
    console.error('   1. 使用nvm (推荐):')
    console.error(`      nvm install ${recommendedVersion}`)
    console.error(`      nvm use ${recommendedVersion}`)
    console.error(`      nvm alias default ${recommendedVersion}`)
    console.error('\n   2. 如果没有nvm,请访问: https://nodejs.org/\n')
  }
  process.exit(1)
}

console.log(`✅ Node版本 ${currentNodeVersion} 兼容 (要求: ${engines.node})`)

// 检查NPM版本
if (engines.npm) {
  try {
    const npmVersion = execSync('npm --version', { encoding: 'utf-8' }).trim()
    if (!isVersionSatisfied(npmVersion, engines.npm)) {
      if (isCI) {
        console.error(`ERROR: NPM v${npmVersion} does not satisfy ${engines.npm}`)
      } else {
        console.error('\n❌ NPM版本不兼容\n')
        console.error(`   当前版本: v${npmVersion}`)
        console.error(`   要求版本: ${engines.npm}`)
        console.error('\n📋 解决方案:')
        console.error('      npm install -g npm@latest\n')
      }
      process.exit(1)
    }
    console.log(`✅ NPM版本 v${npmVersion} 兼容 (要求: ${engines.npm})`)
  } catch (error) {
    if (!isCI) {
      console.warn(`⚠️  无法检测NPM版本: ${error.message}`)
    }
  }
}

// 调试信息
if (process.env.DEBUG) {
  console.log('\n🔍 环境信息:')
  console.log(`   Node: ${currentNodeVersion}`)
  console.log(`   包管理器: ${packageManager}`)
  console.log(`   平台: ${process.platform} ${process.arch}`)
}
