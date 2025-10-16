#!/bin/bash
###############################################################################
# 人员系统回滚脚本
# 用于在出现问题时快速回滚到稳定状态
#
# 使用方法:
#   ./scripts/rollback-personnel-system.sh [选项]
#
# 选项:
#   --database-only     仅回滚数据库
#   --code-only         仅回滚代码
#   --full              完全回滚(数据库+代码)
#   --dry-run           模拟运行,不实际执行
###############################################################################

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 配置
BACKUP_DIR="./backups/personnel-system"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DRY_RUN=false
ROLLBACK_TYPE="full"

###############################################################################
# 函数定义
###############################################################################

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

confirm() {
    read -p "$(echo -e ${YELLOW}$1${NC}) (y/N): " -n 1 -r
    echo
    [[ $REPLY =~ ^[Yy]$ ]]
}

check_prerequisites() {
    log_info "检查前置条件..."

    # 检查是否在项目根目录
    if [ ! -f "package.json" ]; then
        log_error "请在项目根目录运行此脚本"
        exit 1
    fi

    # 检查环境变量
    if [ ! -f ".env.local" ]; then
        log_error "未找到 .env.local 文件"
        exit 1
    fi

    # 检查 git 状态
    if [ -n "$(git status --porcelain)" ]; then
        log_warn "工作目录有未提交的更改"
        if ! confirm "是否继续?"; then
            exit 1
        fi
    fi

    log_info "前置条件检查完成"
}

backup_current_state() {
    log_info "备份当前状态..."

    mkdir -p "$BACKUP_DIR"

    # 备份代码 (Git commit hash)
    CURRENT_COMMIT=$(git rev-parse HEAD)
    echo "$CURRENT_COMMIT" > "$BACKUP_DIR/commit_${TIMESTAMP}.txt"
    log_info "当前 commit: $CURRENT_COMMIT"

    # 备份配置文件
    if [ -f ".env.local" ]; then
        cp .env.local "$BACKUP_DIR/env_${TIMESTAMP}.local"
        log_info "已备份 .env.local"
    fi

    # 备份数据库 (通过 Supabase CLI)
    # 注意: 需要 Supabase CLI 和适当权限
    # log_info "备份数据库..."
    # supabase db dump > "$BACKUP_DIR/db_${TIMESTAMP}.sql"

    log_info "备份完成: $BACKUP_DIR"
}

rollback_database() {
    log_info "开始回滚数据库..."

    if [ "$DRY_RUN" = true ]; then
        log_warn "[DRY RUN] 将执行以下数据库回滚操作:"
        echo "  - 禁用 users 和 project_members 表的 RLS"
        echo "  - 清空 project_members 表"
        echo "  - 标记 users 表为只读"
        return
    fi

    # 创建回滚 SQL 脚本
    cat > /tmp/rollback_${TIMESTAMP}.sql << 'EOF'
-- 人员系统数据库回滚脚本

BEGIN;

-- 1. 临时禁用 RLS (仅开发环境)
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE project_members DISABLE ROW LEVEL SECURITY;

-- 2. 清空项目成员表 (保留用户数据)
DELETE FROM project_members;

-- 3. 标记所有用户为非活跃 (保留数据但停止使用)
-- UPDATE users SET status = 'inactive' WHERE status = 'active';

-- 4. 记录回滚日志
INSERT INTO audit_logs (action, severity, message, metadata)
VALUES (
    'PERSONNEL_SYSTEM_ROLLBACK',
    'CRITICAL',
    'Personnel system rolled back due to issues',
    jsonb_build_object(
        'timestamp', NOW(),
        'reason', 'Emergency rollback'
    )
);

COMMIT;

-- 报告
SELECT
    'Rollback completed' AS status,
    NOW() AS timestamp,
    (SELECT COUNT(*) FROM users) AS users_count,
    (SELECT COUNT(*) FROM project_members) AS members_count;
EOF

    log_info "执行回滚 SQL..."
    # psql "$DATABASE_URL" -f /tmp/rollback_${TIMESTAMP}.sql

    log_warn "⚠️  数据库回滚脚本已生成,但未执行"
    log_warn "请手动审查并在 Supabase 控制台执行:"
    log_warn "  /tmp/rollback_${TIMESTAMP}.sql"
}

rollback_code() {
    log_info "开始回滚代码..."

    if [ "$DRY_RUN" = true ]; then
        log_warn "[DRY RUN] 将执行以下代码回滚操作:"
        echo "  - git reset --hard <稳定版本>"
        echo "  - npm ci"
        echo "  - npm run build"
        return
    fi

    # 查找最后一个稳定版本 (假设是 main 分支)
    STABLE_COMMIT=$(git rev-parse origin/main 2>/dev/null || git rev-parse HEAD~1)

    log_info "回滚到 commit: $STABLE_COMMIT"

    if confirm "确认要回滚代码吗?"; then
        git reset --hard "$STABLE_COMMIT"
        log_info "代码已回滚"

        # 重新安装依赖
        log_info "重新安装依赖..."
        npm ci

        # 重新构建
        log_info "重新构建..."
        npm run build

        log_info "代码回滚完成"
    else
        log_warn "取消代码回滚"
    fi
}

clear_cache() {
    log_info "清除缓存..."

    if [ "$DRY_RUN" = true ]; then
        log_warn "[DRY RUN] 将清除以下缓存:"
        echo "  - .next/"
        echo "  - node_modules/.cache/"
        return
    fi

    # 清除 Next.js 缓存
    rm -rf .next/

    # 清除 node_modules 缓存
    rm -rf node_modules/.cache/

    log_info "缓存已清除"
}

verify_rollback() {
    log_info "验证回滚结果..."

    # 检查代码版本
    CURRENT_COMMIT=$(git rev-parse HEAD)
    log_info "当前 commit: $CURRENT_COMMIT"

    # 检查构建
    if [ -d ".next" ]; then
        log_info "✅ 构建目录存在"
    else
        log_error "❌ 构建目录不存在"
    fi

    # 运行基础检查
    log_info "运行基础检查..."
    npm run lint || log_warn "Lint 检查有警告"

    log_info "验证完成"
}

###############################################################################
# 主流程
###############################################################################

main() {
    echo "==============================================="
    echo "  人员系统回滚工具"
    echo "  时间: $(date)"
    echo "==============================================="
    echo

    # 解析参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            --database-only)
                ROLLBACK_TYPE="database"
                shift
                ;;
            --code-only)
                ROLLBACK_TYPE="code"
                shift
                ;;
            --full)
                ROLLBACK_TYPE="full"
                shift
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            *)
                log_error "未知选项: $1"
                echo "使用方法: $0 [--database-only|--code-only|--full] [--dry-run]"
                exit 1
                ;;
        esac
    done

    if [ "$DRY_RUN" = true ]; then
        log_warn "*** DRY RUN 模式 - 不会实际执行操作 ***"
    fi

    # 执行回滚
    check_prerequisites
    backup_current_state

    case $ROLLBACK_TYPE in
        database)
            rollback_database
            ;;
        code)
            rollback_code
            clear_cache
            ;;
        full)
            rollback_database
            rollback_code
            clear_cache
            ;;
    esac

    if [ "$DRY_RUN" = false ]; then
        verify_rollback
    fi

    echo
    echo "==============================================="
    echo "  回滚完成"
    echo "  备份位置: $BACKUP_DIR"
    echo "==============================================="
}

# 执行主流程
main "$@"
