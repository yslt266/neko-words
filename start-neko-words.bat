@echo off
chcp 65001 >nul
title Neko Words - 星语猫旅 一键启动
cd /d "%~dp0"

echo ==================================================
echo   Neko Words · 星语猫旅 (与 Gemini 猫娘共读学英语)
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js (https://nodejs.org/) 后再运行。
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [提示] 首次运行，正在自动安装前端依赖...
    call npm install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请检查网络后重试。
        pause
        exit /b 1
    )
)

echo [启动] 正在启动本地游戏服务器 (http://localhost:5173) ...
echo [提示] 关闭本窗口即可停止游戏服务。
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5173"
call npm run dev -- --port 5173

pause
