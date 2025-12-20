@echo off
REM Vercel 部署脚本 (Windows)
REM 使用方法: deploy.bat

echo 🚀 开始部署到 Vercel...

REM 检查是否已登录
vercel whoami >nul 2>&1
if errorlevel 1 (
    echo ⚠️  未登录 Vercel，请先运行: vercel login
    echo    然后重新运行此脚本
    pause
    exit /b 1
)

REM 部署到生产环境
echo 📦 正在部署...
vercel --prod --yes

echo ✅ 部署完成！
echo 🌐 访问你的网站查看部署状态
pause


