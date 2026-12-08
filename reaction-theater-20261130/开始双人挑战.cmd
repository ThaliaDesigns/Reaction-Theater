@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 20 或更新版本，再运行本文件。
  pause
  exit /b 1
)
if not exist "node_modules\ws\package.json" (
  echo 正在安装首次运行所需的联机依赖...
  call npm install --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (
    echo 依赖安装失败，请检查网络后重试。
    pause
    exit /b 1
  )
)
echo.
echo 服务启动后，在两个浏览器页面打开 http://127.0.0.1:4182/
echo 进入「双人挑战」，创建房间并把房间码填入另一页面。
echo 保持此窗口打开，关闭窗口会停止联机服务。
echo.
node server\index.cjs
pause
