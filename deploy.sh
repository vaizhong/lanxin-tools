#!/bin/bash

# Vercel 部署脚本
# 使用方法: bash deploy.sh

echo "🚀 开始部署到 Vercel..."

# 检查是否已登录
if ! vercel whoami &> /dev/null; then
    echo "⚠️  未登录 Vercel，请先运行: vercel login"
    echo "   然后重新运行此脚本"
    exit 1
fi

# 部署到生产环境
echo "📦 正在部署..."
vercel --prod --yes

echo "✅ 部署完成！"
echo "🌐 访问你的网站查看部署状态"


