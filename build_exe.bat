@echo off
echo Packaging Auto Subtitle Pro into a standalone Windows Desktop Application...
echo This will take several minutes because it needs to bundle the entire AI Engine (PyTorch) into the app folder.
echo.
call venv\Scripts\activate
pyinstaller --noconfirm --onedir --windowed --name "Auto Subtitle Pro" ^
--add-data "frontend;frontend" ^
--add-data "backend;backend" ^
--hidden-import "uvicorn.logging" ^
--hidden-import "uvicorn.loops" ^
--hidden-import "uvicorn.loops.auto" ^
--hidden-import "uvicorn.protocols" ^
--hidden-import "uvicorn.protocols.http" ^
--hidden-import "uvicorn.protocols.http.auto" ^
--hidden-import "uvicorn.protocols.websockets" ^
--hidden-import "uvicorn.protocols.websockets.auto" ^
--hidden-import "uvicorn.lifespan" ^
--hidden-import "uvicorn.lifespan.on" ^
--hidden-import "multipart" ^
--hidden-import "imageio_ffmpeg" ^
--hidden-import "fontTools" ^
desktop.py

echo.
echo Packaging Complete!
echo The standalone application is located in the "dist\Auto Subtitle Pro" folder.
echo You can zip that folder and send it to your editors.
pause
